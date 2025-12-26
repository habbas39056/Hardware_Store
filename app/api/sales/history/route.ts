import { NextRequest } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// Initialize Supabase client
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseAnonKey);

export async function GET(request: NextRequest) {
  try {
    // Get user session
    const token = request.headers.get('Authorization')?.replace('Bearer ', '');
    if (!token) {
      return Response.json({ success: false, error: 'Authentication required' }, { status: 401 });
    }

    // Verify user session using Supabase Auth
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return Response.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    // Get query parameters
    const { searchParams } = new URL(request.url);
    const storeId = searchParams.get('storeId');
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = Math.min(parseInt(searchParams.get('limit') || '20'), 100); // Max 100 per page

    // Build query based on user role
    let query = supabase
      .from('sales')
      .select(`
        id,
        receipt_number,
        total_amount,
        discount,
        final_amount,
        payment_type,
        created_at,
        is_admin_sale,
        is_credit_sale,
        credit_customer_name,
        credit_paid,
        credit_amount_paid,
        customer:customers(name),
        store:stores(name),
        items:sale_items(quantity, unit_price, product:products(name))
      `, { count: 'exact' })
      .order('created_at', { ascending: false });

    // Apply filters based on user role
    const { data: profile } = await supabase
      .from('profiles')
      .select('role, store_id')
      .eq('id', user.id)
      .single();

    if (!profile) {
      return Response.json({
        success: false,
        error: 'Profile not found'
      }, { status: 404 });
    }

    if (profile.role !== 'admin') {
      // Store users can only see their store's sales
      query = query.eq('store_id', profile.store_id);
    } else if (storeId) {
      // Admin can filter by specific store
      query = query.eq('store_id', storeId);
    }

    // Apply date filters
    if (startDate) {
      query = query.gte('created_at', startDate);
    }
    if (endDate) {
      query = query.lte('created_at', endDate);
    }

    // Apply pagination
    const offset = (page - 1) * limit;
    query = query.range(offset, offset + limit - 1);

    const { data, error, count } = await query;

    if (error) {
      return Response.json({
        success: false,
        error: error.message
      }, { status: 500 });
    }

    return Response.json({
      success: true,
      data: {
        sales: data,
        pagination: {
          page: parseInt(page.toString()),
          limit: parseInt(limit.toString()),
          total: count || 0,
          pages: count ? Math.ceil((count || 0) / limit) : 0
        }
      }
    });
  } catch (error) {
    console.error('Error fetching sales history:', error);
    return Response.json({
      success: false,
      error: error instanceof Error ? error.message : 'Internal server error'
    }, { status: 500 });
  }
}