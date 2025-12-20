"use server";

import { createClient } from "@/lib/supabase/server";
import { Product } from "@/types/supabase";
import { ServerActionResponse } from "@/types/supabase";

export interface SearchProductsParams {
  query?: string;
  storeId?: string;
  minPrice?: number;
  maxPrice?: number;
  minStock?: number;
  category?: string;
  sortBy?: 'name' | 'price' | 'stock' | 'date';
  sortOrder?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
}

export async function searchProducts(params: SearchProductsParams): Promise<ServerActionResponse & { products?: Product[] }> {
  try {
    const supabase = await createClient();

    // Get user to check permissions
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

    // Build the query
    let query = supabase
      .from("products")
      .select(`
        id,
        name,
        sku,
        cost_price,
        selling_price,
        current_stock,
        image_url,
        created_at,
        store_id
      `);

    // Apply filters based on user role
    if (profile.role === "store_user") {
      // Store users can only see their own products
      query = query.eq("store_id", profile.store_id);
    }
    // Admins can see all products (no additional filter needed)

    // Apply search query filter
    if (params.query) {
      query = query.or(`name.ilike.%${params.query}%,sku.ilike.%${params.query}%`);
    }

    // Apply store filter (only for admins)
    if (params.storeId && profile.role === "admin") {
      query = query.eq("store_id", params.storeId);
    }

    // Apply price range filters
    if (params.minPrice !== undefined) {
      query = query.gte("selling_price", params.minPrice);
    }
    if (params.maxPrice !== undefined) {
      query = query.lte("selling_price", params.maxPrice);
    }

    // Apply stock filter
    if (params.minStock !== undefined) {
      query = query.gte("current_stock", params.minStock);
    }

    // Apply category filter (if we had categories, which we don't in the basic schema)
    // For now, we'll skip this since the schema doesn't have a category field

    // Apply sorting
    let sortBy = params.sortBy || 'created_at';
    let sortOrder = params.sortOrder || 'desc';

    // Map our sort options to actual DB columns
    switch (sortBy) {
      case 'name':
        sortBy = 'name';
        break;
      case 'price':
        sortBy = 'selling_price';
        break;
      case 'stock':
        sortBy = 'current_stock';
        break;
      case 'date':
      default:
        sortBy = 'created_at';
        break;
    }

    query = query.order(sortBy as any, { ascending: sortOrder === 'asc' });

    // Apply pagination
    if (params.limit) {
      query = query.range(params.offset || 0, (params.offset || 0) + params.limit - 1);
    }

    const { data, error } = await query;

    if (error) {
      return { success: false, error: "Search failed: " + error.message };
    }

    return { success: true, products: data as Product[] };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Unknown error occurred during search" };
  }
}