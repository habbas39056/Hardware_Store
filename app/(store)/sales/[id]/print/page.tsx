import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";

interface SaleWithItems {
  id: string;
  receipt_number: string;
  total_amount: number;
  discount: number;
  final_amount: number;
  payment_type: string;
  created_at: string;
  is_admin_sale: boolean;
  is_credit_sale: boolean;
  is_online_sale: boolean;
  online_sale_image_url: string | null;
  credit_customer_name: string;
  credit_paid: boolean;
  credit_amount_paid: number;
  store_id: string;
  customer: { name: string } | null;
  store: { name: string } | null;
  items: Array<{
    quantity: number;
    unit_price: number;
    item_size: string;
    item_length: string;
    item_width: string;
    item_thickness: string;
    product: { name: string; product_type: string | null } | null;
  }> | null;
}

export default async function PrintReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  // Verify user
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    notFound();
  }

  // Get user's profile to check authorization
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, store_id")
    .eq("id", user.id)
    .single();

  if (!profile) {
    notFound();
  }

  // Fetch the sale with items
  const { data: rawSale, error } = await supabase
    .from("sales")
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
      is_online_sale,
      online_sale_image_url,
      credit_customer_name,
      credit_paid,
      credit_amount_paid,
      store_id,
      customer:customers (name),
      store:stores (name),
      items:sale_items (
        quantity,
        unit_price,
        item_size,
        item_length,
        item_width,
        item_thickness,
        product:products (name, product_type)
      )
    `)
    .eq("id", id)
    .single();

  if (error || !rawSale) {
    notFound();
  }

  // Transform the data
  const sale: SaleWithItems = {
    ...rawSale,
    customer: rawSale.customer && Array.isArray(rawSale.customer) && rawSale.customer.length > 0
      ? rawSale.customer[0]
      : null,
    store: rawSale.store && Array.isArray(rawSale.store) && rawSale.store.length > 0
      ? rawSale.store[0]
      : null,
    items: rawSale.items?.map(item => ({
      ...item,
      product: item.product && Array.isArray(item.product) && item.product.length > 0
        ? item.product[0]
        : null
    })) || null
  };

  // Check authorization
  if (profile.role !== "admin" && sale.store_id !== profile.store_id) {
    notFound();
  }

  // Generate the receipt HTML
  const receiptHTML = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Receipt - ${sale.receipt_number}</title>
        <style>
            body {
                font-family: Arial, sans-serif;
                margin: 0;
                padding: 20px;
                font-size: 14px;
            }
            .receipt {
                max-width: 3.5in;
                margin: 0 auto;
                padding: 15px;
                border: 1px solid #000;
                background: white;
                font-family: monospace;
            }
            .header {
                text-align: center;
                border-bottom: 2px solid #000;
                padding-bottom: 10px;
                margin-bottom: 15px;
            }
            .receipt-header {
                text-align: center;
                margin-bottom: 10px;
            }
            .receipt-info {
                text-align: center;
                margin-bottom: 5px;
            }
            .customer-info {
                margin: 10px 0;
            }
            .items-header {
                display: flex;
                justify-content: space-between;
                border-bottom: 1px solid #000;
                padding-bottom: 5px;
                margin: 10px 0;
            }
            .item-row {
                display: flex;
                justify-content: space-between;
                padding: 3px 0;
                border-bottom: 1px dashed #ccc;
            }
            .item-name {
                flex: 2;
                text-align: left;
            }
            .item-qty {
                flex: 1;
                text-align: center;
            }
            .item-price {
                flex: 1;
                text-align: right;
            }
            .item-total {
                flex: 1;
                text-align: right;
            }
            .summary {
                margin-top: 15px;
                border-top: 1px solid #000;
                padding-top: 10px;
            }
            .summary-row {
                display: flex;
                justify-content: space-between;
                padding: 2px 0;
            }
            .total-row {
                display: flex;
                justify-content: space-between;
                padding: 5px 0;
                font-weight: bold;
                border-top: 1px solid #000;
                margin-top: 5px;
            }
            .footer {
                text-align: center;
                margin-top: 20px;
                padding-top: 10px;
                border-top: 1px solid #000;
            }
            .size-info {
                font-size: 0.8em;
                color: #666;
            }
            .online-indicator {
                background-color: #f3e8ff;
                color: #7e22ce;
                padding: 2px 6px;
                border-radius: 4px;
                font-size: 0.8em;
                font-weight: bold;
                display: inline-block;
                margin-top: 5px;
            }
        </style>
    </head>
    <body>
        <div class="receipt">
            <div class="header">
                <div class="receipt-header">
                    <h2 style="margin: 0; font-size: 1.2em; font-weight: bold;">RECEIPT</h2>
                </div>
                <div class="receipt-info">
                    <p style="margin: 2px 0; font-size: 0.9em;"><strong>Receipt #:</strong> ${sale.receipt_number}</p>
                    <p style="margin: 2px 0; font-size: 0.9em;"><strong>Date:</strong> ${new Date(sale.created_at).toLocaleDateString()}</p>
                    <p style="margin: 2px 0; font-size: 0.9em;"><strong>Time:</strong> ${new Date(sale.created_at).toLocaleTimeString()}</p>
                    ${sale.is_online_sale ? '<div class="online-indicator">ONLINE SALE</div>' : ''}
                </div>
            </div>

            ${sale.customer || sale.credit_customer_name ? `<div class="customer-info">
                <p style="margin: 5px 0; font-size: 0.9em;"><strong>Customer:</strong> ${sale.credit_customer_name || sale.customer?.name || 'Walk-in'}</p>
            </div>` : ''}

            <div class="items-header">
                <div class="item-name"><strong>ITEM</strong></div>
                <div class="item-qty"><strong>QTY</strong></div>
                <div class="item-price"><strong>PRICE</strong></div>
                <div class="item-total"><strong>TOTAL</strong></div>
            </div>

            <div class="items">
                ${sale.items?.map(item => `
                    <div class="item-row">
                        <div class="item-name">
                            ${item.product?.name || 'Unknown Product'}
                            ${item.product && (item.product.product_type === "sheet" || item.product.product_type === "wood") &&
                              (item.item_size || item.item_length || item.item_width || item.item_thickness) ?
                              `<div class="size-info">Size: ${item.item_size ||
                                (item.item_length && item.item_width ?
                                  item.item_length + ' x ' + item.item_width +
                                  (item.item_thickness ? ' x ' + item.item_thickness : '') :
                                  'N/A')}</div>` : ''}
                        </div>
                        <div class="item-qty">${item.quantity}</div>
                        <div class="item-price">Rs ${item.unit_price.toFixed(2)}</div>
                        <div class="item-total">Rs ${(item.quantity * item.unit_price).toFixed(2)}</div>
                    </div>
                `).join('') || '<div class="item-row">No items</div>'}
            </div>

            <div class="summary">
                <div class="summary-row">
                    <span>Subtotal:</span>
                    <span>Rs ${sale.total_amount.toFixed(2)}</span>
                </div>
                ${sale.discount > 0 ? `
                    <div class="summary-row">
                        <span>Discount:</span>
                        <span>-Rs ${sale.discount.toFixed(2)}</span>
                    </div>
                ` : ''}
                <div class="total-row">
                    <span>FINAL AMOUNT:</span>
                    <span>Rs ${sale.final_amount.toFixed(2)}</span>
                </div>
                <div class="summary-row">
                    <span>Payment Type:</span>
                    <span>${sale.payment_type}</span>
                </div>
                ${sale.is_admin_sale ? `
                    <div class="summary-row">
                        <span>Admin Sale:</span>
                        <span>Yes</span>
                    </div>
                ` : ''}
                ${sale.is_credit_sale ? `
                    <div class="summary-row">
                        <span>Credit Status:</span>
                        <span>${sale.credit_paid ? 'PAID' : 'UNPAID'}</span>
                    </div>
                ` : ''}
            </div>

            <div class="footer">
                <p>Thank you for your business!</p>
            </div>
        </div>

        <script>
            // Trigger print after a short delay to ensure content is loaded
            setTimeout(() => {
                window.print();
            }, 500);
        </script>
    </body>
    </html>
  `;

  return (
    <div dangerouslySetInnerHTML={{ __html: receiptHTML }} />
  );
}