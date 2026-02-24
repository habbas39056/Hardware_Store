"use server";

import { createClient } from "@/lib/supabase/server";
import { ServerActionResponse } from "@/types/supabase";
import { PurchaseOrder, PurchaseOrderItem } from "@/types/supabase";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { generatePONumber } from "@/lib/po-number-generator";
import { sendNotification } from "@/lib/notification-service";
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
    const vendorId = formData.get("vendor_id") as string;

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
    const insertData: any = {
      store_id: profile.store_id,
      created_by: user.id,
      status: "pending",
      admin_note: notes || null,
      po_number: poNumber,
    };

    // Add vendor information if provided
    if (vendorId) {
      // Get vendor details to include vendor name
      const { data: vendor, error: vendorError } = await supabase
        .from("vendors")
        .select("id, name")
        .eq("id", vendorId)
        .single();

      if (vendor && !vendorError) {
        insertData.vendor_id = vendor.id;
        insertData.vendor_name = vendor.name;
      }
    }

    const { data: newPO, error: poError } = await supabase
      .from("purchase_orders")
      .insert(insertData)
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

    // Send notification to admins about the new PO
    await notifyAdminsOfNewPO(newPO.id, profile.store_id);

    return { success: true, message: "Purchase order created successfully" };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    };
  }
}

async function notifyAdminsOfNewPO(poId: string, storeId: string) {
  try {
    const supabase = await createClient();

    // Get all admin users for this store
    const { data: adminProfiles, error: profileError } = await supabase
      .from("profiles")
      .select("id, full_name")
      .eq("store_id", storeId)
      .eq("role", "admin");

    if (profileError || !adminProfiles) {
      console.error("Error fetching admin profiles:", profileError);
      return;
    }

    // Send notification to each admin
    for (const admin of adminProfiles) {
      await sendNotification(
        admin.id,
        "new_po",
        "New Purchase Order Created",
        `A new purchase order (#${poId.substring(0, 8)}) has been created and requires your review.`,
        { po_id: poId, store_id: storeId }
      );
    }
  } catch (error) {
    console.error("Error sending notification to admins:", error);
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
    // Admins can update any PO, but store users can only update POs from their store
    const { data: po, error: poError } = await supabase
      .from("purchase_orders")
      .select("store_id")
      .eq("id", poId)
      .single();

    if (poError || !po) {
      return { success: false, error: "Purchase order not found" };
    }

    // Admins can update any PO, but store users can only update POs from their store
    if (profile.role !== "admin" && po.store_id !== profile.store_id) {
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
    // Admins can approve any PO, but store users can only approve POs from their store
    if (!parentPO) {
      return {
        success: false,
        error: "Not authorized to approve this purchase order item",
      };
    }

    // Only check store_id for non-admin users
    if (profile.role !== "admin" && parentPO.store_id !== profile.store_id) {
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

    // Admins can review any PO, but store users can only review POs from their store
    if (profile.role !== "admin" && po.store_id !== profile.store_id) {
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

    // Send notification to the store user who created the PO
    await notifyStoreUserOfPOApproval(poId);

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

async function notifyStoreUserOfPOApproval(poId: string) {
  try {
    const supabase = await createClient();

    // Get the PO details
    const { data: po, error: poError } = await supabase
      .from("purchase_orders")
      .select("created_by, store_id, po_number")
      .eq("id", poId)
      .single();

    if (poError || !po) {
      console.error("Error fetching PO for notification:", poError);
      return;
    }

    // Get the store user who created the PO
    const { data: storeUser, error: userError } = await supabase
      .from("profiles")
      .select("id, full_name")
      .eq("id", po.created_by)
      .single();

    if (userError || !storeUser) {
      console.error("Error fetching store user for notification:", userError);
      return;
    }

    // Send notification to the store user
    await sendNotification(
      storeUser.id,
      "po_approved",
      "Purchase Order Approved",
      `Your purchase order ${po.po_number || `#${poId.substring(0, 8)}`} has been approved by an admin.`,
      { po_id: poId, store_id: po.store_id }
    );
  } catch (error) {
    console.error("Error sending PO approval notification:", error);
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

    // 2. Query purchase orders with items, product images, and vendor information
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
        priority,
        vendor_id,
        vendor_name,
        vendor_price,
        payment_time,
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
  items: { id: string; approved_qty: number; vendor_price?: number | null }[],
  status: "pending" | "admin_reviewed" | "rejected",
  adminNote: string,
  vendorId?: string,
  vendorName?: string,
  vendorPrice?: number | null,
  paymentTime?: string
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

    // Admins can review any PO
    if (profile.role !== "admin" && po.store_id !== profile.store_id) {
      return { success: false, error: "You can only review POs from your own store" };
    }

    // 4. Update Each Item's Quantity and Vendor Price
    for (const item of items) {
      const itemUpdates: any = { approved_qty: item.approved_qty };
      
      // Only update vendor_price if it's provided in the item
      if ('vendor_price' in item) {
        itemUpdates.vendor_price = item.vendor_price;
      }
      
      const { error: itemError } = await supabase
        .from("purchase_order_items")
        .update(itemUpdates)
        .eq("id", item.id);

      if (itemError) {
        throw new Error(`Failed to update item ${item.id}: ${itemError.message}`);
      }
    }

    // 5. Update PO Status and Note and Vendor Info
    const updates: any = {
      status: status,
      admin_note: adminNote,
      updated_at: new Date().toISOString(),
    };

    // Add vendor fields if they are provided
    if (vendorId !== undefined) updates.vendor_id = vendorId;
    if (vendorName !== undefined) updates.vendor_name = vendorName;
    if (vendorPrice !== undefined) updates.vendor_price = vendorPrice;
    if (paymentTime !== undefined) updates.payment_time = paymentTime;

    const { error: updateError } = await supabase
      .from("purchase_orders")
      .update(updates)
      .eq("id", poId);

    if (updateError) {
      return {
        success: false,
        error: "Failed to update status: " + updateError.message,
      };
    }

    // Send notification to the store user who created the PO if status changed to approved
    if (status === "admin_reviewed" || status === "rejected") {
      await notifyStoreUserOfPOApproval(poId);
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
