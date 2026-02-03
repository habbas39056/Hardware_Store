'use server';

import { createClient } from '@/lib/supabase/server';
import { ServerActionResponse } from '@/types/supabase';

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
      .select(`
        *,
        products (name),
        grns (rp_number)
      `)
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

    return { success: true, logs: data };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    };
  }
}