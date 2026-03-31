'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { ServerActionResponse } from '@/types/supabase';

export interface AddWarehouseInventoryItem {
  productId: string;
  regularQty: number;
  extraQty: number;
  itemType?: string;
}

export async function addWarehouseInventory(items: AddWarehouseInventoryItem[], warehouseId: string) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: 'Not authenticated' };
    }

    // Verify user has warehouse or admin role
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role, warehouse_id, warehouse_capacity')
      .eq('id', user.id)
      .single();

    if (profileError || !profile) {
      return { success: false, error: 'No profile found for user' };
    }

    if (profile.role !== 'warehouse' && profile.role !== 'admin') {
      return { success: false, error: 'Insufficient permissions' };
    }

    // Determine the actual warehouse ID to use
    // If the profile has a warehouse_id, use that (it refers to a store_id)
    // Otherwise, use the provided warehouseId parameter
    const actualWarehouseId = profile.warehouse_id || warehouseId;

    // Check if warehouse has capacity limits
    if (profile.warehouse_capacity && profile.warehouse_capacity > 0) {
      // Calculate current total inventory in warehouse
      const { data: currentInventory, error: inventoryError } = await supabase
        .from('warehouse_inventory')
        .select('qty, extra_qty')
        .eq('warehouse_id', actualWarehouseId);

      if (inventoryError) {
        return { success: false, error: `Failed to fetch current inventory: ${inventoryError.message}` };
      }

      // Calculate current total
      const currentTotal = currentInventory.reduce((sum, item) => 
        sum + (item.qty || 0) + (item.extra_qty || 0), 0);

      // Calculate total to be added
      const totalToAdd = items.reduce((sum, item) => 
        sum + item.regularQty + item.extraQty, 0);

      // Check if adding these items would exceed capacity
      if (currentTotal + totalToAdd > profile.warehouse_capacity) {
        return { 
          success: false, 
          error: `Adding ${totalToAdd} items would exceed warehouse capacity of ${profile.warehouse_capacity}. Current usage: ${currentTotal}/${profile.warehouse_capacity}` 
        };
      }
    }

    // Process each item
    for (const item of items) {
      if (item.regularQty > 0 || item.extraQty > 0) {
        // Check if the item already exists in warehouse inventory
        const { data: existingItem, error: existingError } = await supabase
          .from('warehouse_inventory')
          .select('*')
          .eq('warehouse_id', actualWarehouseId)
          .eq('product_id', item.productId)
          .maybeSingle(); // Use maybeSingle() which returns { data, error } without erroring on no rows

        if (existingItem) {
          // Update existing inventory
          const { error: updateError } = await supabase
            .from('warehouse_inventory')
            .update({
              qty: existingItem.qty + item.regularQty,
              extra_qty: existingItem.extra_qty + item.extraQty,
              item_type: item.itemType || existingItem.item_type || 'standard',
              updated_at: new Date().toISOString()
            })
            .eq('warehouse_id', actualWarehouseId)
            .eq('product_id', item.productId);

          if (updateError) {
            return { success: false, error: `Failed to update inventory for product ${item.productId}: ${updateError.message}` };
          }
        } else {
          // Get product details to determine item type
          const { data: product, error: productError } = await supabase
            .from('products')
            .select('product_type')
            .eq('id', item.productId)
            .single();

          // Insert new inventory record
          const { error: insertError } = await supabase
            .from('warehouse_inventory')
            .insert([{
              warehouse_id: actualWarehouseId,
              product_id: item.productId,
              qty: item.regularQty,
              extra_qty: item.extraQty,
              item_type: item.itemType || product?.product_type || 'standard',
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
            }]);

          if (insertError) {
            return { success: false, error: `Failed to add inventory for product ${item.productId}: ${insertError.message}` };
          }
        }

        // Add log entry
        const { error: logError } = await supabase
          .from('warehouse_inventory_logs')
          .insert([{
            warehouse_id: actualWarehouseId,
            store_id: null, // This is a manual addition, not tied to a specific store
            grn_id: null, // This is a manual addition, not from GRN
            grn_item_id: null,
            product_id: item.productId,
            qty_added: item.regularQty + item.extraQty,
            is_extra: false, // We're tracking regular and extra separately in the main table
            created_at: new Date().toISOString()
          }]);

        if (logError) {
          console.warn(`Failed to add log for product ${item.productId}: ${logError.message}`);
        }
      }
    }

    // Revalidate the warehouse inventory page
    revalidatePath('/warehouse-inventory');
    revalidatePath('/warehouse-inventory/add');

    return { success: true, message: 'Inventory added successfully' };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    };
  }
}

export async function getWarehouseInventory(warehouseId?: string) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: 'Not authenticated' };
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role, warehouse_id')
      .eq('id', user.id)
      .single();

    if (profileError || !profile) {
      return { success: false, error: 'No profile found for user' };
    }

    let query = supabase
      .from('warehouse_inventory')
      .select('*')
      .order('updated_at', { ascending: false });

    // Apply warehouse access controls
    if (profile.role === 'admin') {
      if (warehouseId) {
        query = query.eq('warehouse_id', warehouseId);
      }
    } else if (profile.role === 'warehouse') {
      if (profile.warehouse_id) {
        // Warehouse user is assigned to a specific warehouse
        query = query.eq('warehouse_id', profile.warehouse_id);
      } else {
        // Warehouse user has no specific assignment, can see all
        // If warehouseId is provided, filter by it
        if (warehouseId) {
          query = query.eq('warehouse_id', warehouseId);
        }
      }
    } else {
      return { success: false, error: 'Insufficient permissions' };
    }

    const { data, error } = await query;

    if (error) {
      return { success: false, error: error.message };
    }

    // Fetch product details for each inventory item
    const inventoryWithProducts = [];
    for (const item of data) {
      const { data: productData, error: productError } = await supabase
        .from('products')
        .select('name, sku, product_type, company, category')
        .eq('id', item.product_id)
        .single();

      inventoryWithProducts.push({
        ...item,
        products: productError ? null : productData
      });
    }

    return { success: true, inventory: inventoryWithProducts };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    };
  }
}

export async function getWarehouseInventoryLogs(warehouseId?: string, limit: number = 50) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: 'Not authenticated' };
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role, warehouse_id')
      .eq('id', user.id)
      .single();

    if (profileError || !profile) {
      return { success: false, error: 'No profile found for user' };
    }

    let query = supabase
      .from('warehouse_inventory_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    // Apply warehouse access controls
    if (profile.role === 'admin') {
      if (warehouseId) {
        query = query.eq('warehouse_id', warehouseId);
      }
    } else if (profile.role === 'warehouse') {
      if (profile.warehouse_id) {
        // Warehouse user is assigned to a specific warehouse
        query = query.eq('warehouse_id', profile.warehouse_id);
      } else {
        // Warehouse user has no specific assignment, can see all
        // If warehouseId is provided, filter by it
        if (warehouseId) {
          query = query.eq('warehouse_id', warehouseId);
        }
      }
    } else {
      return { success: false, error: 'Insufficient permissions' };
    }

    const { data, error } = await query;

    if (error) {
      return { success: false, error: error.message };
    }

    // Fetch details for each log entry manually
    const logsWithDetails = [];
    for (const log of data) {
      // Fetch product name
      const { data: productData } = await supabase
        .from('products')
        .select('name')
        .eq('id', log.product_id)
        .maybeSingle();

      // Fetch GRN details if grn_id exists
      let grnData = null;
      if (log.grn_id) {
        const { data: grnResponse } = await supabase
          .from('grns')
          .select('rp_number')
          .eq('id', log.grn_id)
          .maybeSingle();
        grnData = grnResponse;
      }

      logsWithDetails.push({
        ...log,
        products: productData,
        grns: grnData,
      });
    }

    return { success: true, logs: logsWithDetails };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    };
  }
}