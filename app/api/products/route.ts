import { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { Product } from '@/types/supabase';

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();

    // Get user and profile
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return Response.json({ success: false, error: 'Not authenticated' }, { status: 401 });
    }

    const { data: profileData, error: profileError } = await supabase
      .from('profiles')
      .select('role, store_id')
      .eq('id', user.id)
      .single();

    if (profileError || !profileData) {
      return Response.json({ success: false, error: 'No profile found for user' }, { status: 403 });
    }

    // Get search query from URL
    const searchQuery = request.nextUrl.searchParams.get('search') || '';
    const productType = request.nextUrl.searchParams.get('product_type') || '';

    // Build query based on user role
    let query = supabase
      .from('products')
      .select(`
        id,
        store_id,
        name,
        sku,
        selling_price,
        current_stock,
        image_url,
        back_image_url,
        product_type,
        company,
        company_code,
        code,
        category,
        warehouse,
        specifications,
        created_at
      `)
      .order('name', { ascending: true });

    // Filter by store_id for all users (including admins viewing their own store)
    // Admins who want to see all stores would use a different route or parameter
    query = query.eq('store_id', profileData.store_id);

    // Add search filter if provided
    if (searchQuery) {
      query = query.or(`name.ilike.%${searchQuery}%,code.ilike.%${searchQuery}%,company_code.ilike.%${searchQuery}%`);
    }

    // Add product type filter if provided
    if (productType) {
      query = query.eq('product_type', productType);
    }

    const { data, error } = await query;

    if (error) {
      return Response.json({ success: false, error: 'Failed to fetch products: ' + error.message }, { status: 500 });
    }

    return Response.json({
      success: true,
      products: data as Product[],
      message: 'Products fetched successfully'
    });
  } catch (error) {
    console.error('Error fetching products:', error);
    return Response.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred'
    }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();

    // Get user to verify authentication
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return Response.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    // Get user profile to get store_id
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('store_id, role')
      .eq('id', user.id)
      .single();

    if (profileError || !profile) {
      return Response.json({ success: false, error: 'Profile not found' }, { status: 400 });
    }

    // Parse request body
    const body = await request.json();

    // Add store_id to the product data
    const productData = {
      ...body,
      store_id: profile.store_id
    };

    // Insert the product
    const { error: dbError } = await supabase.from('products').insert([productData]);

    if (dbError) {
      return Response.json({ success: false, error: 'Database insert failed: ' + dbError.message }, { status: 500 });
    }

    return Response.json({ success: true, message: 'Product created successfully' }, { status: 201 });
  } catch (error) {
    console.error('Error creating product:', error);
    return Response.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred'
    }, { status: 500 });
  }
}