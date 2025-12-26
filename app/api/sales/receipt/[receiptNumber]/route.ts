import { NextRequest } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// Initialize Supabase client
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseAnonKey);

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ receiptNumber: string }> }
) {
  try {
    const { receiptNumber } = await params;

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

    // Fetch sale by receipt number
    const { data: sale, error: saleError } = await supabase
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
        store_id,
        customer:customers!inner(name, email),
        items:sale_items(quantity, unit_price, product:products!inner(name))
      `)
      .eq('receipt_number', receiptNumber)
      .single();

    if (saleError || !sale) {
      return Response.json({
        success: false,
        error: 'Sale not found'
      }, { status: 404 });
    }

    // Check if user has permission to access this sale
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

    if (profile.role !== 'admin' && sale.store_id !== profile.store_id) {
      return Response.json({
        success: false,
        error: 'Unauthorized to access this sale'
      }, { status: 403 });
    }

    return Response.json({
      success: true,
      data: sale
    });
  } catch (error) {
    console.error('Error fetching sale by receipt number:', error);
    return Response.json({
      success: false,
      error: error instanceof Error ? error.message : 'Internal server error'
    }, { status: 500 });
  }
}