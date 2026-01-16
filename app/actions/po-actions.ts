"use server";

import { createClient } from "@/lib/supabase/server";
import { ServerActionResponse } from "@/types/supabase";
import { PurchaseOrder, PurchaseOrderItem } from "@/types/supabase";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { generatePONumber } from "@/lib/po-number-generator";
export async function createPO(
  formData: FormData
): Promise<ServerActionResponse> {
  try {
    const supabase = await createClient();

    // 1. Get User & Store ID
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return { success: false, error: "Not authenticated" };
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role, store_id")
      .eq("id", user.id)
      .single();

    if (profileError || !profile) {
      return { success: false, error: "No profile found for user" };
    }

    // 2. Extract Data
    const notes = formData.get("notes") as string;

    // Extract items from form data
    const items: Array<{
      product_id: string;
      requested_quantity: number;
    }> = [];

    let index = 0;
    while (true) {
      const productId = formData.get(`items[${index}][product_id]`) as string;
      if (!productId) break;

      const requestedQuantity = formData.get(
        `items[${index}][requested_quantity]`
      ) as string;

      items.push({
        product_id: productId,
        requested_quantity: parseInt(requestedQuantity) || 0,
      });

      index++;
    }

    // 3. Validate Data
    if (items.length === 0) {
      return { success: false, error: "At least one item is required" };
    }

    // 4. Generate PO Number
    const poNumber = await generatePONumber();

    // 5. Insert Purchase Order
    const { data: newPO, error: poError } = await supabase
      .from("purchase_orders")
      .insert({
        store_id: profile.store_id,
        created_by: user.id,
        status: "pending",
        admin_note: notes || null,
        po_number: poNumber,
      })
      .select()
      .single();

    if (poError) {
      return {
        success: false,
        error: "Failed to create purchase order: " + poError.message,
      };
    }

    // 6. Insert Purchase Order Items
    const itemsToInsert = items.map((item) => ({
      po_id: newPO.id,
      product_id: item.product_id,
      product_name: "", // We'll fetch the product name for each item
      requested_qty: item.requested_quantity,
      approved_qty: item.requested_quantity, // Initially same as requested
    }));

    // For each item, fetch the product name to store in the PO item
    const itemsWithNames = await Promise.all(
      itemsToInsert.map(async (item) => {
        const { data: product, error: productError } = await supabase
          .from("products")
          .select("name")
          .eq("id", item.product_id)
          .single();

        if (productError || !product) {
          throw new Error(`Product not found: ${item.product_id}`);
        }

        return {
          ...item,
          product_name: product.name,
        };
      })
    );

    const { error: itemsError } = await supabase
      .from("purchase_order_items")
      .insert(itemsWithNames);

    if (itemsError) {
      // Rollback: Delete the PO if items insertion fails
      await supabase.from("purchase_orders").delete().eq("id", newPO.id);
      return {
        success: false,
        error: "Failed to create purchase order items: " + itemsError.message,
      };
    }

    return { success: true, message: "Purchase order created successfully" };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    };
  }
}

export async function updatePOStatus(
  formData: FormData
): Promise<ServerActionResponse> {
  try {
    const supabase = await createClient();

    // 1. Get User & Store ID
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return { success: false, error: "Not authenticated" };
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role, store_id")
      .eq("id", user.id)
      .single();

    if (profileError || !profile) {
      return { success: false, error: "No profile found for user" };
    }

    // 2. Extract Data
    const poId = formData.get("po_id") as string;
    const newStatus = formData.get("status") as
      | "pending"
      | "admin_reviewed"
      | "store_accepted"
      | "shipped"
      | "partial_received"
      | "completed";

    // 3. Check if user has permission to update this PO
    // Both store users and admins assigned to a store can only update POs from their store
    const { data: po, error: poError } = await supabase
      .from("purchase_orders")
      .select("store_id")
      .eq("id", poId)
      .single();

    if (poError || !po) {
      return { success: false, error: "Purchase order not found" };
    }

    const hasPermission = po.store_id === profile.store_id;

    if (!hasPermission) {
      return {
        success: false,
        error: "Not authorized to update this purchase order",
      };
    }

    // 4. Update PO Status
    const { error: updateError } = await supabase
      .from("purchase_orders")
      .update({
        status: newStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", poId);

    if (updateError) {
      return {
        success: false,
        error: "Failed to update purchase order status: " + updateError.message,
      };
    }

    return {
      success: true,
      message: "Purchase order status updated successfully",
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    };
  }
}

export async function approvePOItem(
  formData: FormData
): Promise<ServerActionResponse> {
  try {
    const supabase = await createClient();

    // 1. Get User & Store ID
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return { success: false, error: "Not authenticated" };
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role, store_id")
      .eq("id", user.id)
      .single();

    if (profileError || !profile) {
      return { success: false, error: "No profile found for user" };
    }

    // Only admins can approve PO items
    if (profile.role !== "admin") {
      return {
        success: false,
        error: "Only admins can approve purchase order items",
      };
    }

    // 2. Extract Data
    const itemId = formData.get("item_id") as string;
    const approvedQuantity =
      parseInt(formData.get("approved_quantity") as string) || 0;

    // 3. Get the item to verify it belongs to a PO from the admin's store
    const { data: item, error: itemError } = await supabase
      .from("purchase_order_items")
      .select(
        `
        id,
        po_id,
        purchase_orders!inner (
          store_id
        )
      `
      )
      .eq("id", itemId)
      .single();

    if (itemError || !item) {
      return { success: false, error: "Purchase order item not found" };
    }

    // ✅ FIX: Handle the array returned by Supabase join
    const parentPO = Array.isArray(item.purchase_orders)
      ? item.purchase_orders[0]
      : item.purchase_orders;

    // Verify admin has access to this PO
    // We check if parentPO exists AND if the store IDs match
    if (!parentPO || parentPO.store_id !== profile.store_id) {
      return {
        success: false,
        error: "Not authorized to approve this purchase order item",
      };
    }

    // 4. Update Approved Quantity
    const { error: updateError } = await supabase
      .from("purchase_order_items")
      .update({ approved_qty: approvedQuantity })
      .eq("id", itemId);

    if (updateError) {
      return {
        success: false,
        error: "Failed to update approved quantity: " + updateError.message,
      };
    }

    return {
      success: true,
      message: "Purchase order item approved successfully",
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    };
  }
}

export async function finalizePOReview(
  formData: FormData
): Promise<ServerActionResponse> {
  try {
    const supabase = await createClient();

    // 1. Get User & Store ID
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return { success: false, error: "Not authenticated" };
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role, store_id")
      .eq("id", user.id)
      .single();

    if (profileError || !profile) {
      return { success: false, error: "No profile found for user" };
    }

    // Only admins can finalize PO reviews
    if (profile.role !== "admin") {
      return {
        success: false,
        error: "Only admins can finalize purchase order reviews",
      };
    }

    // 2. Extract Data
    const poId = formData.get("po_id") as string;
    const adminNote = formData.get("admin_note") as string;

    // 3. Verify PO belongs to admin's store
    const { data: po, error: poError } = await supabase
      .from("purchase_orders")
      .select("store_id")
      .eq("id", poId)
      .single();

    if (poError || !po) {
      return { success: false, error: "Purchase order not found" };
    }

    if (po.store_id !== profile.store_id) {
      return {
        success: false,
        error: "Not authorized to review this purchase order",
      };
    }

    // 4. Update PO Status to admin_reviewed and add admin note
    const updates: any = {
      status: "admin_reviewed",
      updated_at: new Date().toISOString(),
    };

    if (adminNote) {
      updates.admin_note = adminNote;
    }

    const { error: updateError } = await supabase
      .from("purchase_orders")
      .update(updates)
      .eq("id", poId);

    if (updateError) {
      return {
        success: false,
        error: "Failed to update purchase order status: " + updateError.message,
      };
    }

    return {
      success: true,
      message: "Purchase order review completed successfully",
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    };
  }
}

export async function getPOsWithImageRefs(): Promise<
  ServerActionResponse & { purchaseOrders?: any[] }
> {
  try {
    const supabase = await createClient();

    // 1. Get User & Store ID
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return { success: false, error: "Not authenticated" };
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role, store_id")
      .eq("id", user.id)
      .single();

    if (profileError || !profile) {
      return { success: false, error: "No profile found for user" };
    }

    // 2. Query purchase orders with items and product images
    let query = supabase
      .from("purchase_orders")
      .select(
        `
        id,
        po_number,
        created_at,
        status,
        admin_note,
        store_id,
        created_by,
        purchase_order_items (
          id,
          product_id,
          product_name,
          requested_qty,
          approved_qty,
          received_qty
        ),
        profiles (
          full_name
        )
      `
      )
      .order("created_at", { ascending: false });

    // Both store users and admins assigned to a store can only see their own POs
    query = query.eq("store_id", profile.store_id);

    const { data, error } = await query;

    if (error) {
      return {
        success: false,
        error: "Database query failed: " + error.message,
      };
    }

    // 3. For each PO, get product images for the items
    const purchaseOrdersWithImages = await Promise.all(
      data.map(async (po: any) => {
        const itemsWithImages = await Promise.all(
          po.purchase_order_items.map(async (item: any) => {
            // Fetch product details with images
            const { data: product, error: productError } = await supabase
              .from("products")
              .select("image_url")
              .eq("id", item.product_id)
              .single();

            return {
              ...item,
              image_url: product?.image_url || null,
            };
          })
        );

        return {
          ...po,
          purchase_order_items: itemsWithImages,
        };
      })
    );

    return { success: true, purchaseOrders: purchaseOrdersWithImages };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    };
  }
}
// ... existing code ...

export async function updatePOReview(
  poId: string,
  items: { id: string; approved_qty: number }[],
  status: "pending" | "admin_reviewed" | "rejected",
  adminNote: string
): Promise<ServerActionResponse> {
  try {
    const supabase = await createClient();

    // 1. Get User
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return { success: false, error: "Not authenticated" };
    }

    // 2. Get Profile & Verify Admin
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role, store_id")
      .eq("id", user.id)
      .single();

    if (profileError || !profile) {
      return { success: false, error: "No profile found" };
    }

    if (profile.role !== "admin") {
      return { success: false, error: "Only admins can review POs" };
    }

    // 3. Verify PO exists and belongs to admin's store
    const { data: po, error: poError } = await supabase
      .from("purchase_orders")
      .select("store_id")
      .eq("id", poId)
      .single();

    if (poError || !po) {
      return { success: false, error: "Purchase order not found" };
    }

    // Verify PO belongs to admin's assigned store
    if (po.store_id !== profile.store_id) {
      return { success: false, error: "You can only review POs from your own store" };
    }

    // 4. Update Each Item's Quantity
    for (const item of items) {
      const { error: itemError } = await supabase
        .from("purchase_order_items")
        .update({ approved_qty: item.approved_qty })
        .eq("id", item.id);

      if (itemError) {
        throw new Error(`Failed to update item ${item.id}`);
      }
    }

    // 5. Update PO Status and Note
    const { error: updateError } = await supabase
      .from("purchase_orders")
      .update({
        status: status,
        admin_note: adminNote,
        updated_at: new Date().toISOString(),
      })
      .eq("id", poId);

    if (updateError) {
      return {
        success: false,
        error: "Failed to update status: " + updateError.message,
      };
    }

    // 6. Refresh Data Only (NO REDIRECT)
    // Only revalidate the main list page since that is where the modal lives
    revalidatePath("/admin-pos");

    // REMOVED: revalidatePath(`/admin-pos/review/${poId}`) -> You said this page doesn't exist.
    // REMOVED: redirect(...) -> Causes 404 or errors if you are just closing a modal.

    return { success: true, message: "Purchase order updated successfully" };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}
