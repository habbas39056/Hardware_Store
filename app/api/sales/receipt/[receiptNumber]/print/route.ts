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

    // Generate HTML for receipt
    const receiptHTML = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Receipt - ${sale.receipt_number}</title>
        <style>
          @media print {
            body { font-family: Arial, sans-serif; margin: 0; padding: 20px; }
            .receipt { max-width: 4in; margin: 0 auto; padding: 20px; border: 1px solid #ccc; }
            .header { text-align: center; border-bottom: 1px solid #000; padding-bottom: 10px; margin-bottom: 20px; }
            .item { display: flex; justify-content: space-between; padding: 5px 0; }
            .item-details { display: flex; justify-content: space-between; padding: 2px 0; font-size: 0.9em; }
            .total { font-weight: bold; border-top: 1px solid #000; padding-top: 10px; margin-top: 10px; }
            .summary { margin-top: 20px; }
          }
          /* For preview in browser */
          @media screen {
            body { background-color: #f5f5f5; padding: 20px; }
            .receipt { max-width: 4in; margin: 0 auto; padding: 20px; border: 1px solid #ccc; background: white; }
            .header { text-align: center; border-bottom: 1px solid #000; padding-bottom: 10px; margin-bottom: 20px; }
            .item { display: flex; justify-content: space-between; padding: 5px 0; }
            .item-details { display: flex; justify-content: space-between; padding: 2px 0; font-size: 0.9em; }
            .total { font-weight: bold; border-top: 1px solid #000; padding-top: 10px; margin-top: 10px; }
            .summary { margin-top: 20px; }
          }
        </style>
      </head>
      <body>
        <div class="receipt">
          <div class="header">
            <h2>RECEIPT</h2>
            <p><strong>Receipt #:</strong> ${sale.receipt_number}</p>
            <p><strong>Date:</strong> ${new Date(sale.created_at).toLocaleDateString()}</p>
            <p><strong>Time:</strong> ${new Date(sale.created_at).toLocaleTimeString()}</p>
          </div>

          ${sale.customer && sale.customer.length > 0 ? `<div class="customer">
            <p><strong>Customer:</strong> ${sale.customer[0].name}</p>
          </div>` : ''}

          <div class="items">
            <h3>Items:</h3>
            ${sale.items.map((item: any) => `
              <div class="item-details">
                <span>${item.product && item.product.length > 0 ? item.product[0].name : 'Unknown Product'}</span>
                <span>${item.quantity} x $${item.unit_price.toFixed(2)}</span>
              </div>
            `).join('')}
          </div>

          <div class="summary">
            <div class="item">
              <span><strong>Subtotal:</strong></span>
              <span>$${sale.total_amount.toFixed(2)}</span>
            </div>
            ${sale.discount > 0 ? `
              <div class="item">
                <span><strong>Discount:</strong></span>
                <span>-$${sale.discount.toFixed(2)}</span>
              </div>
            ` : ''}
            <div class="item total">
              <span><strong>Final Amount:</strong></span>
              <span>$${sale.final_amount.toFixed(2)}</span>
            </div>
            <div class="item">
              <span><strong>Payment Type:</strong></span>
              <span>${sale.payment_type}</span>
            </div>
            ${sale.is_admin_sale ? `
              <div class="item">
                <span><strong>Admin Sale:</strong></span>
                <span>Yes</span>
              </div>
            ` : ''}
          </div>

          <div class="footer" style="margin-top: 20px; text-align: center; font-size: 0.8em; color: #666;">
            <p>Thank you for your business!</p>
          </div>
        </div>
      </body>
      </html>
    `;

    return new Response(receiptHTML, {
      headers: {
        'Content-Type': 'text/html',
      },
    });
  } catch (error) {
    console.error('Error generating receipt print view:', error);
    return Response.json({
      success: false,
      error: error instanceof Error ? error.message : 'Internal server error'
    }, { status: 500 });
  }
}