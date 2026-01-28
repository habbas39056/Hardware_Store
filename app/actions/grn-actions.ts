"use server";

import { createClient } from "@/lib/supabase/server";

import { ServerActionResponse } from "@/types/supabase";

import { GRN, GRNItem, PurchaseOrderItem } from "@/types/supabase";

import { revalidatePath } from "next/cache";

import { redirect } from "next/navigation";

import { sendNotification } from "@/lib/notification-service";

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

    const poId = formData.get("po_id") as string;

    const rpNumber = formData.get("rp_number") as string;

    const receivedDate = formData.get("received_date") as string;

    const driverName = formData.get("driver_name") as string;

    const vehicleNumber = formData.get("vehicle_number") as string;

    const notes = formData.get("notes") as string;

    // Extract received items from form data

    const receivedItems: Array<{
      po_item_id: string;

      received_qty: number;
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

      receivedItems.push({
        po_item_id: poItemId,

        received_qty: parseInt(receivedQty) || 0,
      });

      itemIndex++;
    }

    // Extract extra items from form data

    const extraItems: Array<{
      product_id: string;

      product_name: string;

      received_qty: number;

      notes?: string;

      split_locations?: any;
    }> = [];

    let extraIndex = 0;

    while (true) {
      const productId = formData.get(
        `extra_items[${extraIndex}][product_id]`
      ) as string;

      const productName = formData.get(
        `extra_items[${extraIndex}][product_name]`
      ) as string;

      if (!productName) break;

      const receivedQty = formData.get(
        `extra_items[${extraIndex}][received_qty]`
      ) as string;

      const extraNotes = formData.get(
        `extra_items[${extraIndex}][notes]`
      ) as string;

      const splitLocationsStr = formData.get(
        `extra_items[${extraIndex}][split_locations]`
      ) as string;
      const splitLocations = splitLocationsStr ? JSON.parse(splitLocationsStr) : null;

      extraItems.push({
        product_id: productId,

        product_name: productName,

        received_qty: parseInt(receivedQty) || 0,

        notes: extraNotes || undefined,
        split_locations: splitLocations,
      });

      extraIndex++;
    }

    // 3. Validate Data

    if (!poId || !rpNumber) {
      return { success: false, error: "PO ID and RP Number are required" };
    }

    if (receivedItems.length === 0 && extraItems.length === 0) {
      return { success: false, error: "At least one item must be received" };
    }

    // 4. Verify PO exists and belongs to the same store

    const { data: po, error: poError } = await supabase

      .from("purchase_orders")

      .select("store_id, status")

      .eq("id", poId)

      .single();

    if (poError || !po) {
      return { success: false, error: "Purchase order not found" };
    }

    if (po.store_id !== profile.store_id) {
      return { success: false, error: "Not authorized to receive this PO" };
    }

    // 5. Determine GRN status based on received quantities

    let grnStatus: "pending" | "received" | "partial" | "completed" = "pending";

    const poItems = await getPOItems(poId);

    if (poItems.success && poItems.purchaseOrderItems) {
      const allItemsReceived = poItems.purchaseOrderItems.every((poItem) => {
        const receivedItem = receivedItems.find(
          (item) => item.po_item_id === poItem.id
        );

        return (
          receivedItem &&
          receivedItem.received_qty >=
            (poItem.approved_qty || poItem.requested_qty)
        );
      });

      const partialItems = poItems.purchaseOrderItems.some((poItem) => {
        const receivedItem = receivedItems.find(
          (item) => item.po_item_id === poItem.id
        );

        return (
          receivedItem &&
          receivedItem.received_qty <
            (poItem.approved_qty || poItem.requested_qty)
        );
      });

      if (allItemsReceived && extraItems.length === 0) {
        grnStatus = "received";
      } else if (partialItems || extraItems.length > 0) {
        grnStatus = "partial";
      } else {
        grnStatus = "received"; // Default to received if all items are received
      }
    }

    // 6. Insert GRN

    const { data: newGRN, error: grnError } = await supabase

      .from("grns")

      .insert({
        po_id: poId,

        store_id: profile.store_id,

        rp_number: rpNumber,

        received_at: receivedDate || new Date().toISOString(),

        driver_name: driverName || null,

        vehicle_number: vehicleNumber || null,

        notes: notes || null,

        received_by: user.id,

        status: grnStatus,
      })

      .select()

      .single();

    if (grnError) {
      return {
        success: false,

        error: "Failed to create GRN: " + grnError.message,
      };
    }

    // 7. Handle image uploads if provided

    let driverImageUrl: string | null = null;

    let vehicleImageUrl: string | null = null;

    // Handle driver image upload

    const driverImageFile = formData.get("driver_image_file") as File | null;

    if (driverImageFile && driverImageFile.size > 0) {
      // Upload to Supabase storage

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) {
        // Log the error but don't delete the GRN if auth fails

        console.error(
          "Authentication error during image upload:",
          authError.message
        );

        // Continue processing - the GRN will be saved without images

        // Just don't upload this image and continue
      } else {
        // Upload driver image

        const fileExt =
          driverImageFile.name.split(".").pop()?.toLowerCase() || "jpg";

        const fileName = `${Date.now()}_${Math.random()
          .toString(36)
          .substring(2, 8)}.${fileExt}`;

        const filePath = `grn/${newGRN.id}/driver/${fileName}`;

        const { error: uploadError } = await supabase.storage

          .from("grn-receipt-images")

          .upload(filePath, driverImageFile, {
            cacheControl: "3600",

            upsert: false,
          });

        if (uploadError) {
          // Log the error but don't delete the GRN if image upload fails

          console.error("Failed to upload driver image:", uploadError.message);

          // Continue processing - the GRN will be saved without the image
        }

        // Get public URL

        const { data: publicUrlData } = supabase.storage

          .from("grn-receipt-images")

          .getPublicUrl(filePath);

        if (publicUrlData?.publicUrl) {
          driverImageUrl = publicUrlData.publicUrl;
        }
      }

      // Upload driver image

      const fileExt =
        driverImageFile.name.split(".").pop()?.toLowerCase() || "jpg";

      const fileName = `${Date.now()}_${Math.random()
        .toString(36)
        .substring(2, 8)}.${fileExt}`;

      const filePath = `grn/${newGRN.id}/driver/${fileName}`;

      const { error: uploadError } = await supabase.storage

        .from("grn-receipt-images")

        .upload(filePath, driverImageFile, {
          cacheControl: "3600",

          upsert: false,
        });

      if (uploadError) {
        // Log the error but don't delete the GRN if image upload fails

        console.error("Failed to upload driver image:", uploadError.message);

        // Continue processing - the GRN will be saved without the image

        // Don't delete the GRN record to allow debugging
      }

      // Get public URL

      const { data: publicUrlData } = supabase.storage

        .from("grn-receipt-images")

        .getPublicUrl(filePath);

      if (publicUrlData?.publicUrl) {
        driverImageUrl = publicUrlData.publicUrl;
      }
    }

    // Handle vehicle image upload

    const vehicleImageFile = formData.get("vehicle_image_file") as File | null;

    if (vehicleImageFile && vehicleImageFile.size > 0) {
      // Upload vehicle image

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) {
        // Log the error but don't delete the GRN if auth fails

        console.error(
          "Authentication error during vehicle image upload:",
          authError.message
        );

        // Continue processing - the GRN will be saved without images

        // Just don't upload this image and continue
      } else {
        // Upload vehicle image

        const fileExt =
          vehicleImageFile.name.split(".").pop()?.toLowerCase() || "jpg";

        const fileName = `${Date.now()}_${Math.random()
          .toString(36)
          .substring(2, 8)}.${fileExt}`;

        const filePath = `grn/${newGRN.id}/vehicle/${fileName}`;

        const { error: uploadError } = await supabase.storage

          .from("grn-receipt-images")

          .upload(filePath, vehicleImageFile, {
            cacheControl: "3600",

            upsert: false,
          });

        if (uploadError) {
          // Log the error but don't delete the GRN if image upload fails

          console.error("Failed to upload vehicle image:", uploadError.message);

          // Continue processing - the GRN will be saved without the image

          // Don't delete the GRN record to allow debugging
        }

        // Get public URL

        const { data: publicUrlData } = supabase.storage

          .from("grn-receipt-images")

          .getPublicUrl(filePath);

        if (publicUrlData?.publicUrl) {
          vehicleImageUrl = publicUrlData.publicUrl;
        }
      }
    }

    // 8. Update GRN record with image URLs

    const updateData: any = {};

    if (driverImageUrl) {
      updateData.driver_image_url = driverImageUrl;
    }

    if (vehicleImageUrl) {
      updateData.vehicle_image_url = vehicleImageUrl;
    }

    if (Object.keys(updateData).length > 0) {
      const { error: updateError } = await supabase

        .from("grns")

        .update(updateData)

        .eq("id", newGRN.id);

      if (updateError) {
        // Log the error but don't delete the GRN if image URL update fails

        console.error("Failed to save GRN image URLs:", updateError.message);

        // Continue processing - the GRN will be saved without updated image URLs
      }
    }

    // 9. Insert GRN Items (both original PO items and extra items)

    const itemsToInsert = [];

    // Add original PO items with received quantities

    for (const receivedItem of receivedItems) {
      // Get the PO item details to get the product info

      const { data: poItem, error: poItemError } = await supabase

        .from("purchase_order_items")

        .select("product_id, product_name, approved_qty, requested_qty")

        .eq("id", receivedItem.po_item_id)

        .single();

      if (poItemError || !poItem) {
        // Log the error but don't delete the GRN if we can't find the PO item

        console.error(`PO item not found: ${receivedItem.po_item_id}`);

        // Skip this item and continue processing

        continue;
      }

      // Check if split inventory data exists for this item
      const splitLocationsStr = formData.get(`received_items[${receivedItems.findIndex(item => item.po_item_id === receivedItem.po_item_id)}][split_locations]`) as string;
      const splitLocations = splitLocationsStr ? JSON.parse(splitLocationsStr) : null;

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
      });

      // Update the received quantity in the original PO item

      await supabase

        .from("purchase_order_items")

        .update({ received_qty: receivedItem.received_qty })

        .eq("id", receivedItem.po_item_id);
    }

    // Add extra items

    for (const extraItem of extraItems) {
      // Handle extra items that might not have a product_id

      let productName = extraItem.product_name;

      let actualProductId: string | null = extraItem.product_id;

      // If product_id is 'temp' or not valid, we'll store the product_name directly

      // and set product_id to null for extra items

      if (actualProductId === "temp" || !actualProductId) {
        actualProductId = null; // Set to null for extra items without a specific product
      } else {
        // If product_id is provided and not 'temp', try to get the product name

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

        product_id: actualProductId === "temp" ? null : actualProductId, // Use null for temp IDs to avoid UUID errors

        product_name: productName,

        ordered_qty: 0, // Extra items were not in the original order

        received_qty: extraItem.received_qty,

        is_extra: true,

        notes: extraItem.notes || null,
        split_locations: extraItem.split_locations,
        is_split: !!extraItem.split_locations,
      });
    }

    if (itemsToInsert.length > 0) {
      const { error: itemsError } = await supabase

        .from("grn_items")

        .insert(itemsToInsert);

      if (itemsError) {
        // Log the error but don't delete the GRN if items insertion fails

        console.error("Failed to save GRN items:", itemsError.message);

        // Continue processing - the GRN record exists even if items failed to save
      }
    }

    // 10. Update PO status based on GRN completion

    const { data: grnItems, error: itemsFetchError } = await supabase

      .from("grn_items")

      .select("po_item_id, received_qty")

      .eq("grn_id", newGRN.id)

      .neq("po_item_id", null);

    if (!itemsFetchError && grnItems) {
      // Check if all original PO items have been received

      const allPOItems = await getPOItems(poId);

      if (allPOItems.success && allPOItems.purchaseOrderItems) {
        const allReceived = allPOItems.purchaseOrderItems.every((poItem) => {
          const grnItem = grnItems.find(
            (item) => item.po_item_id === poItem.id
          );

          return (
            grnItem &&
            grnItem.received_qty >=
              (poItem.approved_qty || poItem.requested_qty)
          );
        });

        // Update PO status

        let newPOStatus: string;

        if (allReceived && extraItems.length === 0) {
          newPOStatus = "completed";
        } else if (allReceived && extraItems.length > 0) {
          newPOStatus = "completed"; // Still completed even with extra items
        } else {
          newPOStatus = "partially_received";
        }

        await supabase

          .from("purchase_orders")

          .update({ status: newPOStatus })

          .eq("id", poId);
      }
    }

    // Send notification to store users about the new GRN
    await notifyStoreUsersOfNewGRN(newGRN.id, profile.store_id);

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

// Function to get GRNs for a store

export async function getGRNsForStore(
  allStores: boolean = false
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
        grn_items ( * )
      `);

    // LOGIC CHANGE:
    // If allStores is true AND user is admin -> show everything.
    // Otherwise -> strictly filter by the specific store_id.
    if (allStores && profile.role === "admin") {
      // No filter applied - shows all stores
    } else {
      query = query.eq("store_id", profile.store_id);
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

    const { data, error } = await supabase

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

      .eq("store_id", profile.store_id)

      .single();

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
