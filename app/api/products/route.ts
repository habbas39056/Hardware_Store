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

    // Build query based on user role
    let query = supabase
      .from('products')
      .select(`
        id,
        name,
        sku,
        selling_price,
        current_stock,
        image_url
      `)
      .order('name', { ascending: true });

    if (profileData.role === 'store_user') {
      query = query.eq('store_id', profileData.store_id);
    }

    // Add search filter if provided
    if (searchQuery) {
      query = query.ilike('name', `%${searchQuery}%`);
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