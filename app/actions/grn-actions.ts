"use server";

import { createClient } from "@/lib/supabase/server";

import { ServerActionResponse } from "@/types/supabase";

import { GRN, GRNItem, PurchaseOrderItem } from "@/types/supabase";

import { revalidatePath } from "next/cache";

import { redirect } from "next/navigation";

import { sendNotification } from "@/lib/notification-service";
import { uploadGRNImage } from "@/lib/utils/grn-storage";
import { generateGRNNumber } from "@/lib/grn-number-generator";

export async function createGRN(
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

    // 2. Extract Data from form

    const poId = formData.get("po_id") as string; // Can be empty string now

    const rpNumber = formData.get("rp_number") as string;

    const receivedDate = formData.get("received_date") as string;

    const driverName = formData.get("driver_name") as string;

    const vehicleNumber = formData.get("vehicle_number") as string;

    const notes = formData.get("notes") as string;

    // Extract received items from form data

    const receivedItems: Array<{
      po_item_id: string;

      received_qty: number;
      split_locations?: any;
    }> = [];

    let itemIndex = 0;

    while (true) {
      const poItemId = formData.get(
        `received_items[${itemIndex}][po_item_id]`
      ) as string;

      if (!poItemId) break;

      const receivedQty = formData.get(
        `received_items[${itemIndex}][received_qty]`
      ) as string;

      const splitLocationsStr = formData.get(
        `received_items[${itemIndex}][split_locations]`
      ) as string;
      const splitLocations = splitLocationsStr ? JSON.parse(splitLocationsStr) : null;

      receivedItems.push({
        po_item_id: poItemId,

        received_qty: parseInt(receivedQty) || 0,
        split_locations: splitLocations,
      });

      itemIndex++;
    }

    // Extract extra items from form data
    const extraItems: Array<{
      product_name: string;
      product_id: string | null;
      received_qty: number;
      notes?: string;
      split_locations?: any;
    }> = [];

    itemIndex = 0;
    while (true) {
      const productName = formData.get(
        `extra_items[${itemIndex}][product_name]`
      ) as string;

      if (!productName) break;

      const receivedQty = formData.get(
        `extra_items[${itemIndex}][received_qty]`
      ) as string;

      const productId = formData.get(
        `extra_items[${itemIndex}][product_id]`
      ) as string;

      const notes = formData.get(`extra_items[${itemIndex}][notes]`) as string;

      const splitLocationsStr = formData.get(
        `extra_items[${itemIndex}][split_locations]`
      ) as string;
      const splitLocations = splitLocationsStr ? JSON.parse(splitLocationsStr) : null;

      extraItems.push({
        product_name: productName,
        product_id: productId || null,
        received_qty: parseInt(receivedQty) || 0,
        notes: notes,
        split_locations: splitLocations,
      });

      itemIndex++;
    }

    // 3. Create GRN
    const grnNumber = await generateGRNNumber(profile.store_id || null, false);

    const { data: newGRN, error: grnError } = await supabase
      .from("grns")
      .insert({
        po_id: poId || null,
        rp_number: grnNumber,  // Overwrite frontend value with sequential daily serial
        received_date: receivedDate,
        driver_name: driverName,
        vehicle_number: vehicleNumber,
        notes: notes,
        store_id: profile.store_id,
        status: "completed",
        received_by: user.id
      })
      .select()
      .single();

    if (grnError || !newGRN) {
      return { success: false, error: "Failed to create GRN: " + grnError?.message };
    }

    // Handle Images - INLINED for Auth Context
    const imageUpdates: any = {};
    const driverImage = formData.get("driver_image_file") as File;
    const vehicleImage = formData.get("vehicle_image_file") as File;

    if (driverImage && driverImage.size > 0) {
      const fileExt = driverImage.name.split(".").pop()?.toLowerCase() || "jpg";
      const fileName = `${Date.now()}_driver_${Math.random().toString(36).substring(2, 8)}.${fileExt}`;
      const filePath = `grn/${newGRN.id}/driver/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("grn-receipt-images")
        .upload(filePath, driverImage, { cacheControl: "3600", upsert: false });

      if (uploadError) {
        console.error("Driver image upload failed for Store GRN:", uploadError);
      } else {
        const { data: { publicUrl } } = supabase.storage
          .from("grn-receipt-images")
          .getPublicUrl(filePath);
        imageUpdates.driver_image_url = publicUrl;
      }
    }

    if (vehicleImage && vehicleImage.size > 0) {
      const fileExt = vehicleImage.name.split(".").pop()?.toLowerCase() || "jpg";
      const fileName = `${Date.now()}_vehicle_${Math.random().toString(36).substring(2, 8)}.${fileExt}`;
      const filePath = `grn/${newGRN.id}/vehicle/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("grn-receipt-images")
        .upload(filePath, vehicleImage, { cacheControl: "3600", upsert: false });

      if (uploadError) {
        console.error("Vehicle image upload failed for Store GRN:", uploadError);
      } else {
        const { data: { publicUrl } } = supabase.storage
          .from("grn-receipt-images")
          .getPublicUrl(filePath);
        imageUpdates.vehicle_image_url = publicUrl;
      }
    }

    // Update GRN with image URLs if any
    if (Object.keys(imageUpdates).length > 0) {
      await supabase
        .from("grns")
        .update(imageUpdates)
        .eq("id", newGRN.id);
    }

    const itemsToInsert: GRNItem[] = [];
    const affectedPOIds = new Set<string>();


    // Add original PO items with received quantities

    for (const receivedItem of receivedItems) {
      // ... (poItem fetch remains same) ...
      const { data: poItem, error: poItemError } = await supabase

        .from("purchase_order_items")

        .select("po_id, product_id, product_name, approved_qty, requested_qty")

        .eq("id", receivedItem.po_item_id)

        .single();

      // ...

      if (poItemError || !poItem) {
        console.error(`PO item not found: ${receivedItem.po_item_id}`);
        continue;
      }

      if (poItem.po_id) {
        affectedPOIds.add(poItem.po_id);
      }

      // Use captured split_locations directly
      const splitLocations = receivedItem.split_locations;

      itemsToInsert.push({
        grn_id: newGRN.id,

        po_item_id: receivedItem.po_item_id,

        product_id: poItem.product_id,

        product_name: poItem.product_name,

        ordered_qty: poItem.approved_qty || poItem.requested_qty,

        received_qty: receivedItem.received_qty,

        is_extra: false,

        split_locations: splitLocations,

        is_split: !!splitLocations,
      } as any);

      // Update the received quantity in the original PO item
      // We need to increment, not just set, because multiple GRNs can be against one item
      // BUT, checking current implementation:
      // Old implementation: .update({ received_qty: receivedItem.received_qty })
      // This implies it was replacing the value. 
      // If we support multiple GRNs, we should probably ACCUMULATE received quantity.
      // However, to be safe and consistent with previous logic:
      // If the usage pattern is "Receive remaining", then we are adding.
      // Let's modify to increment existing received_qty.

      // Fetch current received_qty first to be safe
      const { data: currentItem } = await supabase
        .from("purchase_order_items")
        .select("received_qty")
        .eq("id", receivedItem.po_item_id)
        .single();

      const currentReceived = currentItem?.received_qty || 0;
      const newTotalReceived = currentReceived + receivedItem.received_qty;

      await supabase

        .from("purchase_order_items")

        .update({ received_qty: newTotalReceived })

        .eq("id", receivedItem.po_item_id);
    }

    // Add extra items

    for (const extraItem of extraItems) {
      let productName = extraItem.product_name;

      let actualProductId: string | null = extraItem.product_id;

      if (actualProductId === "temp" || !actualProductId) {
        actualProductId = null;
      } else {
        if (!productName) {
          const { data: product, error: productError } = await supabase

            .from("products")

            .select("name")

            .eq("id", actualProductId)

            .single();

          if (!productError && product) {
            productName = product.name;
          }
        }
      }

      itemsToInsert.push({
        grn_id: newGRN.id,

        product_id: actualProductId === "temp" ? null : actualProductId,

        product_name: productName,

        ordered_qty: 0,

        received_qty: extraItem.received_qty,

        is_extra: true,

        notes: extraItem.notes || null,
        split_locations: extraItem.split_locations,
        is_split: !!extraItem.split_locations,
      } as any);
    }

    if (itemsToInsert.length > 0) {
      console.log("Preparing to insert GRN items. Count:", itemsToInsert.length);
      itemsToInsert.forEach((item, idx) => {
        if (item.is_split) {
          console.log(`Item ${idx} is split. Product: ${item.product_id} (${item.product_name}). Split Data:`, JSON.stringify(item.split_locations, null, 2));
          // Basic validation log
          if (Array.isArray(item.split_locations)) {
            item.split_locations.forEach((split: any, sIdx: number) => {
              console.log(`  Split ${sIdx}: WarehouseID=${split.warehouse_id}, Qty=${split.qty}`);
            });
          } else {
            console.error(`  Item ${idx} split_locations is NOT an array!`, item.split_locations);
          }
        }
      });

      const { error: itemsError } = await supabase
        .from("grn_items")
        .insert(itemsToInsert);

      if (itemsError) {
        console.error("Failed to insert GRN items:", itemsError);
        // Throw to catch block
        throw new Error("Failed to save GRN items: " + itemsError.message);
      }
    }

    // 10. Update PO status based on GRN completion for ALL affected POs
    // ...

    return { success: true, message: "GRN created successfully" };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    };
  }
}

async function notifyStoreUsersOfNewGRN(grnId: string, storeId: string) {
  try {
    const supabase = await createClient();

    // Get all users for this store (admins and store users)
    const { data: storeProfiles, error: profileError } = await supabase
      .from("profiles")
      .select("id, full_name, role")
      .eq("store_id", storeId);

    if (profileError || !storeProfiles) {
      console.error("Error fetching store profiles:", profileError);
      return;
    }

    // Send notification to each user
    for (const user of storeProfiles) {
      await sendNotification(
        user.id,
        "new_grn",
        "New Goods Received Note Created",
        `A new GRN (#${grnId.substring(0, 8)}) has been created for this store.`,
        { grn_id: grnId, store_id: storeId }
      );
    }
  } catch (error) {
    console.error("Error sending notification to store users:", error);
  }
}

// Helper function to get PO items

async function getPOItems(poId: string) {
  const supabase = await createClient();

  const { data, error } = await supabase

    .from("purchase_order_items")

    .select("*")

    .eq("po_id", poId);

  if (error) {
    return { success: false, error: error.message, purchaseOrderItems: null };
  }

  return { success: true, purchaseOrderItems: data };
}



export async function getApprovedPOItemsForGRN(): Promise<
  ServerActionResponse & { items?: any[] }
> {
  try {
    const supabase = await createClient();

    // 1. Auth check
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, error: "Not authenticated" };

    const { data: profile } = await supabase
      .from("profiles")
      .select("store_id")
      .eq("id", user.id)
      .single();

    if (!profile) return { success: false, error: "No profile found" };

    // 2. Fetch all PO items for this store
    const { data: items, error } = await supabase
      .from("purchase_order_items")
      .select(`
        id,
        po_id,
        product_id,
        product_name,
        requested_qty,
        approved_qty,
        received_qty,
        admin_received_qty,
        purchase_orders!inner (
          id,
          po_number,
          status,
          created_at,
          store_id,
          vendor_name
        )
      `)
      .eq("purchase_orders.store_id", profile.store_id)
      .in("purchase_orders.status", ["admin_reviewed", "shipped", "partially_received", "completed"])
      .order("purchase_orders(created_at)", { ascending: false });

    if (error) throw error;

    // 3. Filter items that have remaining STORE quantity
    const availableItems = items?.filter(item => {
      const approved = item.approved_qty ?? item.requested_qty;
      const received = item.received_qty || 0; // Use Store Received Qty
      return received < approved;
    }).map(item => ({
      ...item,
      remaining_qty: (item.approved_qty ?? item.requested_qty) - (item.received_qty || 0)
    })) || [];

    return { success: true, items: availableItems };

  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error"
    };
  }
}

export async function getApprovedItemsForAdminGRN(): Promise<
  ServerActionResponse & { items?: any[] }
> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, error: "Not authenticated" };

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!profile || profile.role !== "admin") return { success: false, error: "Unauthorized" };

    // Fetch items from ANY store that are approved but not fully 'admin_received'
    const { data: items, error } = await supabase
      .from("purchase_order_items")
      .select(`
          id,
          po_id,
          product_id,
          product_name,
          requested_qty,
          approved_qty,
          received_qty,
          admin_received_qty,
          purchase_orders!inner (
            id,
            po_number,
            status,
            created_at,
            store_id,
            vendor_name
          )
        `)
      .in("purchase_orders.status", ["admin_reviewed", "shipped", "partially_received", "completed"])
      .order("purchase_orders(created_at)", { ascending: false });

    if (error) throw error;

    // Filter based on admin_received_qty
    const availableItems = items?.filter(item => {
      const approved = item.approved_qty ?? item.requested_qty;
      const adminReceived = item.admin_received_qty || 0; // Use Admin Received Qty
      return adminReceived < approved;
    }).map(item => ({
      ...item,
      remaining_qty: (item.approved_qty ?? item.requested_qty) - (item.admin_received_qty || 0)
    })) || [];

    return { success: true, items: availableItems };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Error" };
  }
}


export async function getGRNsForStore(
  allStores: boolean = false,
  filterType: 'all' | 'admin_only' | 'store_only' = 'all'
): Promise<ServerActionResponse & { grns?: any[] }> {
  try {
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { success: false, error: "Not authenticated" };

    const { data: profile } = await supabase
      .from("profiles")
      .select("role, store_id")
      .eq("id", user.id)
      .single();

    if (!profile) return { success: false, error: "No profile found" };

    let query = supabase.from("grns").select(`
        *,
        purchase_orders ( id, created_at, status ),
        profiles!grns_received_by_fkey ( full_name ),
        grn_items ( * ),
        vendors ( name )
      `);

    // LOGIC CHANGE:
    // If allStores is true AND user is admin -> show everything (subject to filterType).
    // Otherwise -> strictly filter by the specific store_id.
    if (allStores && profile.role === "admin") {
      // No filter applied - shows all stores
    } else {
      query = query.eq("store_id", profile.store_id);
    }

    // Apply strict filtering based on type
    if (filterType === 'admin_only') {
      query = query.eq("is_admin_grn", true);
    } else if (filterType === 'store_only') {
      query = query.eq("is_admin_grn", false);
    }

    const { data, error } = await query.order("created_at", {
      ascending: false,
    });
    if (error) throw error;

    return { success: true, grns: data };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Error",
    };
  }
}

export async function getGRNById(
  grnId: string
): Promise<ServerActionResponse & { grn?: any }> {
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

    // 2. Query specific GRN with related data

    let query = supabase
      .from("grns")
      .select(
        `
        id,
        po_id,
        rp_number,
        received_at,
        received_date,
        driver_name,
        vehicle_number,
        notes,
        status,
        created_at,
        updated_at,
        purchase_orders (
          id,
          created_at,
          status,
          admin_note
        ),
        profiles!grns_received_by_fkey (
          full_name
        ),
        driver_image_url,
        vehicle_image_url,
        grn_items (
          id,
          po_item_id,
          product_id,
          product_name,
          ordered_qty,
          received_qty,
          is_extra,
          notes,
          is_split,
          split_locations
        )
      `
      )
      .eq("id", grnId)
      .eq("store_id", profile.store_id);

    // STRICT SEPARATION: Store users should NOT see Admin GRNs
    if (profile.role !== "admin") {
      query = query.eq("is_admin_grn", false);
    }

    const { data, error } = await query.single();

    if (error) {
      return {
        success: false,

        error: "GRN not found: " + error.message,
      };
    }

    if (!data) {
      return {
        success: false,

        error: "GRN not found",
      };
    }

    return { success: true, grn: data };
  } catch (error) {
    return {
      success: false,

      error: error instanceof Error ? error.message : "Unknown error occurred",
    };
  }
}

export async function updateGRNItemSplitInventory(
  grnItemId: string,
  splitData: { location: string; qty: number }[]
) {
  try {
    const supabase = await createClient();

    // Verify user is authenticated
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return { success: false, error: "Not authenticated" };
    }

    // Get user profile to verify access
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role, store_id")
      .eq("id", user.id)
      .single();

    if (profileError || !profile) {
      return { success: false, error: "No profile found for user" };
    }

    // First get the GRN item to get the grn_id
    const { data: grnItemBasic, error: basicError } = await supabase
      .from("grn_items")
      .select("id, grn_id, received_qty")
      .eq("id", grnItemId)
      .single();

    if (basicError || !grnItemBasic) {
      return { success: false, error: "GRN item not found" };
    }

    // Then get the GRN to check the store_id
    const { data: grnData, error: grnError } = await supabase
      .from("grns")
      .select("store_id")
      .eq("id", grnItemBasic.grn_id)
      .single();

    if (grnError || !grnData) {
      return { success: false, error: "GRN not found" };
    }

    // Combine the data
    const grnItem = {
      ...grnItemBasic,
      grns: grnData
    };

    // Verify the user has access to this store
    if (profile.role !== "admin" && grnItem.grns.store_id !== profile.store_id) {
      return { success: false, error: "Not authorized to update this GRN item" };
    }

    // Verify the sum of split quantities matches the received quantity
    const totalSplitQty = splitData.reduce((sum, split) => sum + split.qty, 0);
    if (totalSplitQty !== grnItem.received_qty) {
      return {
        success: false,
        error: `Sum of split quantities (${totalSplitQty}) must equal received quantity (${grnItem.received_qty})`
      };
    }

    // Update the GRN item with split inventory information
    const { error: updateError } = await supabase
      .from("grn_items")
      .update({
        split_locations: splitData,
        is_split: true,
        assigned_location: null, // Clear assigned location when item is split
      })
      .eq("id", grnItemId);

    if (updateError) {
      return { success: false, error: "Failed to update split inventory: " + updateError.message };
    }

    return { success: true, message: "Split inventory updated successfully" };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    };
  }
}

// Function to get pending POs for GRN creation

export async function getPendingPOsForGRN(): Promise<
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

    // 2. First, get all PO IDs that already have GRNs

    const { data: grnPOIds, error: grnPOError } = await supabase

      .from("grns")

      .select("po_id")

      .eq("store_id", profile.store_id);

    if (grnPOError) {
      return {
        success: false,

        error: "Database query failed for GRN PO IDs: " + grnPOError.message,
      };
    }

    // 3. Query all eligible POs first

    const { data: allEligiblePOs, error: poError } = await supabase

      .from("purchase_orders")

      .select(
        `

        id,

        po_number,

        created_at,

        status,

        admin_note,

        purchase_order_items (

          id,

          product_id,

          product_name,

          requested_qty,

          approved_qty,

          received_qty

        )

      `
      )

      .eq("store_id", profile.store_id)

      .in("status", ["admin_reviewed", "shipped"]) // Only allow creating GRNs for reviewed or shipped POs

      .order("created_at", { ascending: false });

    if (poError) {
      return {
        success: false,

        error:
          "Database query failed: " +
          (typeof poError === "string" ? poError : "Unknown error"),
      };
    }

    // Filter out POs that already have GRNs

    const grnPOIdSet = new Set(grnPOIds?.map((item) => item.po_id) || []);

    const data = allEligiblePOs?.filter((po) => !grnPOIdSet.has(po.id)) || [];

    // No error to check here since filtering happens in memory

    return { success: true, purchaseOrders: data };
  } catch (error) {
    return {
      success: false,

      error: error instanceof Error ? error.message : "Unknown error occurred",
    };
  }
}




export async function getVendors(): Promise<ServerActionResponse & { data?: any[] }> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("vendors")
      .select("id, name")
      .order("name");

    if (error) throw error;
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Error fetching vendors" };
  }
}

export async function createAdminGRN(formData: FormData): Promise<ServerActionResponse> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, error: "Not authenticated" };

    const { data: profile } = await supabase
      .from("profiles")
      .select("role, store_id")
      .eq("id", user.id)
      .single();

    if (!profile) return { success: false, error: "No profile found" };
    if (profile.role !== "admin") return { success: false, error: "Unauthorized: Admin only" };

    // Extract Data
    const poId = formData.get("po_id") as string;
    const rpNumber = formData.get("rp_number") as string;
    const receivedDate = formData.get("received_date") as string;
    const driverName = formData.get("driver_name") as string;
    const vehicleNumber = formData.get("vehicle_number") as string;
    const notes = formData.get("notes") as string;
    const totalVendorPrice = parseFloat(formData.get("total_vendor_price") as string) || 0;

    // received items
    const receivedItems: any[] = [];
    let itemIndex = 0;
    while (true) {
      const poItemId = formData.get(`received_items[${itemIndex}][po_item_id]`) as string;
      if (!poItemId) break;
      receivedItems.push({
        po_item_id: poItemId,
        received_qty: parseInt(formData.get(`received_items[${itemIndex}][received_qty]`) as string) || 0,
        vendor_price: parseFloat(formData.get(`received_items[${itemIndex}][vendor_price]`) as string) || 0,
        vendor_id: formData.get(`received_items[${itemIndex}][vendor_id]`) as string || null,
        vendor_name: formData.get(`received_items[${itemIndex}][vendor_name]`) as string || null,
        payment_due_date: formData.get(`received_items[${itemIndex}][payment_due_date]`) as string || null,
        split_locations: formData.get(`received_items[${itemIndex}][split_locations]`) as string || null,
      });
      itemIndex++;
    }

    // extra items
    const extraItems: any[] = [];
    itemIndex = 0;
    while (true) {
      const productName = formData.get(`extra_items[${itemIndex}][product_name]`) as string;
      if (!productName) break;
      extraItems.push({
        product_name: productName,
        product_id: (formData.get(`extra_items[${itemIndex}][product_id]`) as string) || null,
        received_qty: parseInt(formData.get(`extra_items[${itemIndex}][received_qty]`) as string) || 0,
        vendor_price: parseFloat(formData.get(`extra_items[${itemIndex}][vendor_price]`) as string) || 0,
        vendor_id: formData.get(`extra_items[${itemIndex}][vendor_id]`) as string || null,
        vendor_name: formData.get(`extra_items[${itemIndex}][vendor_name]`) as string || null,
        payment_due_date: formData.get(`extra_items[${itemIndex}][payment_due_date]`) as string || null,
        notes: formData.get(`extra_items[${itemIndex}][notes]`) as string,
        split_locations: formData.get(`extra_items[${itemIndex}][split_locations]`) as string || null,
      });
      itemIndex++;
    }

    // Create Admin GRN
    const grnNumber = await generateGRNNumber(profile.store_id || null, true);
    const { data: newGRN, error: grnError } = await supabase
      .from("grns")
      .insert({
        po_id: poId || null,
        rp_number: grnNumber,
        received_date: receivedDate,
        total_vendor_price: totalVendorPrice,
        is_admin_grn: true,
        driver_name: driverName,
        vehicle_number: vehicleNumber,
        notes: notes,
        store_id: profile.store_id, // Admin's store context
        status: "completed",
        received_by: user.id
      })
      .select()
      .single();

    if (grnError || !newGRN) return { success: false, error: "Failed to create GRN: " + grnError?.message };

    // Handle Images - INLINED for Auth Context
    const imageUpdates: any = {};
    const driverImage = formData.get("driver_image_file") as File;
    const vehicleImage = formData.get("vehicle_image_file") as File;

    if (driverImage && driverImage.size > 0) {
      const fileExt = driverImage.name.split(".").pop()?.toLowerCase() || "jpg";
      const fileName = `${Date.now()}_driver_${Math.random().toString(36).substring(2, 8)}.${fileExt}`;
      const filePath = `grn/${newGRN.id}/driver/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("grn-receipt-images")
        .upload(filePath, driverImage, { cacheControl: "3600", upsert: false });

      if (uploadError) {
        console.error("Driver image upload failed:", uploadError);
      } else {
        const { data: { publicUrl } } = supabase.storage
          .from("grn-receipt-images")
          .getPublicUrl(filePath);
        imageUpdates.driver_image_url = publicUrl;
      }
    }

    if (vehicleImage && vehicleImage.size > 0) {
      const fileExt = vehicleImage.name.split(".").pop()?.toLowerCase() || "jpg";
      const fileName = `${Date.now()}_vehicle_${Math.random().toString(36).substring(2, 8)}.${fileExt}`;
      const filePath = `grn/${newGRN.id}/vehicle/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("grn-receipt-images")
        .upload(filePath, vehicleImage, { cacheControl: "3600", upsert: false });

      if (uploadError) {
        console.error("Vehicle image upload failed:", uploadError);
      } else {
        const { data: { publicUrl } } = supabase.storage
          .from("grn-receipt-images")
          .getPublicUrl(filePath);
        imageUpdates.vehicle_image_url = publicUrl;
      }
    }

    if (Object.keys(imageUpdates).length > 0) {
      const { error: updateError } = await supabase.from("grns").update(imageUpdates).eq("id", newGRN.id);
      if (updateError) console.error("Failed to update GRN with image URLs:", updateError);
    }

    // Insert Items
    const itemsToInsert: GRNItem[] = [];

    // Process PO Items
    for (const item of receivedItems) {
      const { data: poItem } = await supabase.from("purchase_order_items").select("product_id, product_name, approved_qty, requested_qty, admin_received_qty").eq("id", item.po_item_id).single();
      if (poItem) {
        itemsToInsert.push({
          grn_id: newGRN.id,
          po_item_id: item.po_item_id,
          product_id: poItem.product_id,
          product_name: poItem.product_name,
          ordered_qty: poItem.approved_qty || poItem.requested_qty,
          received_qty: item.received_qty,
          is_extra: false,
          is_split: !!item.split_locations,
          split_locations: item.split_locations ? JSON.parse(item.split_locations) : null,
          vendor_price: item.vendor_price,
          vendor_id: item.vendor_id || null,
          vendor_name: item.vendor_name || null,
          payment_due_date: item.payment_due_date || null,
        } as any);

        // Update PO Item ADMIN received qty (Strict separation)
        const currentAdminReceived = poItem.admin_received_qty || 0;
        await supabase.from("purchase_order_items").update({ admin_received_qty: currentAdminReceived + item.received_qty }).eq("id", item.po_item_id);
      }
    }

    // Process Extra Items
    for (const item of extraItems) {
      let productName = item.product_name;
      // Logic to fetch product name if ID provided is similar to createGRN
      if (!productName && item.product_id) {
        const { data: p } = await supabase.from("products").select("name").eq("id", item.product_id).single();
        if (p) productName = p.name;
      }

      itemsToInsert.push({
        grn_id: newGRN.id,
        product_id: item.product_id,
        product_name: productName,
        ordered_qty: 0,
        received_qty: item.received_qty,
        is_extra: true,
        is_split: !!item.split_locations,
        split_locations: item.split_locations ? JSON.parse(item.split_locations) : null,
        notes: item.notes,
        vendor_price: item.vendor_price,
        vendor_id: item.vendor_id || null,
        vendor_name: item.vendor_name || null,
        payment_due_date: item.payment_due_date || null,
      } as any);
    }

    if (itemsToInsert.length > 0) {
      const { error: itemsError } = await supabase.from("grn_items").insert(itemsToInsert);
      if (itemsError) throw new Error("Failed to save items: " + itemsError.message);
    }

    return { success: true, message: "Admin GRN Created" };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Error" };
  }
}
