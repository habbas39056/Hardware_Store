"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ServerActionResponse as SupabaseResponse } from "@/types/supabase";

// Now you can use 'SupabaseResponse' for the imported one
// and 'ServerActionResponse' for your local one.

export type CreatePOWithVendorInput = {
  notes?: string;
  vendor_id?: string; // Existing vendor ID
  new_vendor_name?: string; // New vendor name (if creating new)
  new_vendor_phone?: string;
  new_vendor_email?: string;
  priority?: string; // Priority level: 'high' or 'low'
  items: Array<{
    product_id: string;
    requested_quantity: number;
  }>;
};

export type ServerActionResponse = {
  success: boolean;
  message?: string;
  error?: string;
  poId?: string;
};

export async function createPOWithVendor(
  input: CreatePOWithVendorInput,
): Promise<ServerActionResponse> {
  const supabase = await createClient();

  // Verify user is authenticated
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { success: false, error: "User not authenticated" };
  }

  // Get user's profile to check role and store
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, store_id")
    .eq("id", user.id)
    .single();

  if (profileError || !profile) {
    return { success: false, error: "Failed to get user profile" };
  }

  // Validate required fields
  if (input.items.length === 0) {
    return { success: false, error: "At least one item is required" };
  }

  // Determine vendor ID - either use existing or create new
  let vendorId: string | undefined;

  if (input.vendor_id) {
    // Validate that the selected vendor belongs to the same store
    const { data: vendor, error: vendorError } = await supabase
      .from("vendors")
      .select("id")
      .eq("id", input.vendor_id)
      .eq("store_id", profile.store_id)
      .single();

    if (vendorError || !vendor) {
      return {
        success: false,
        error: "Selected vendor not found or doesn't belong to your store",
      };
    }

    vendorId = input.vendor_id;
  } else if (input.new_vendor_name && input.new_vendor_name.trim().length > 0) {
    // Create a new vendor
    const { data: newVendor, error: vendorCreationError } = await supabase
      .from("vendors")
      .insert({
        store_id: profile.store_id,
        name: input.new_vendor_name.trim(),
        phone: input.new_vendor_phone || null,
        email: input.new_vendor_email || null,
        balance: 0,
        total_paid: 0,
        total_received: 0,
      })
      .select("id")
      .single();

    if (vendorCreationError) {
      console.error("Error creating vendor:", vendorCreationError);
      return {
        success: false,
        error: `Failed to create vendor: ${vendorCreationError.message}`,
      };
    }

    vendorId = newVendor.id;
  }

  try {
    // Generate PO number using the proper generator function
    // const { generatePONumber } = await import("@/lib/po-number-generator");
    // const poNumber = await generatePONumber();

    // Insert purchase order with vendor information and priority
    const { data: newPO, error: poError } = await supabase
      .from("purchase_orders")
      .insert({
        store_id: profile.store_id,
        created_by: user.id,
        status: "pending",
        admin_note: input.notes || null,
        // po_number: poNumber,
        vendor_id: vendorId || null, // Associate with vendor if selected
        priority: input.priority || "low", // Set priority level
      })
      .select("id")
      .single();

    if (poError) {
      throw new Error(`Failed to create purchase order: ${poError.message}`);
    }

    // Insert purchase order items with product names
    const itemsToInsert = await Promise.all(
      input.items.map(async (item) => {
        // Fetch product name for each item
        const { data: product, error: productError } = await supabase
          .from("products")
          .select("name")
          .eq("id", item.product_id)
          .single();

        if (productError || !product) {
          throw new Error(
            `Failed to fetch product name for product ID: ${item.product_id}`,
          );
        }

        return {
          po_id: newPO.id,
          product_id: item.product_id,
          product_name: product.name,
          requested_qty: item.requested_quantity,
          approved_qty: item.requested_quantity, // Initially set to requested quantity
        };
      }),
    );

    const { error: itemsError } = await supabase
      .from("purchase_order_items")
      .insert(itemsToInsert);

    if (itemsError) {
      // Rollback: Delete the PO if items insertion fails
      await supabase.from("purchase_orders").delete().eq("id", newPO.id);
      throw new Error(
        `Failed to create purchase order items: ${itemsError.message}`,
      );
    }

    // Revalidate the PO list page
    revalidatePath("/pos");
    revalidatePath("/admin-pos"); // Also revalidate admin PO list

    return {
      success: true,
      message: "Purchase order created successfully",
      poId: newPO.id,
    };
  } catch (error) {
    console.error("Error creating PO with vendor:", error);
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "An unknown error occurred",
    };
  }
}
