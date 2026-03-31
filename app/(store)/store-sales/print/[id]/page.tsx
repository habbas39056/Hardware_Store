import { createClient } from "@/lib/supabase/server";
import { notFound, redirect } from "next/navigation";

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
  is_advance_sale: boolean;
  advance_completed: boolean;
  advance_remaining_balance: number;
  expected_delivery_date: string | null;
  advance_completed_at: string | null;
  online_sale_image_url: string | null;
  bank_name: string | null;
  bank_account_number: string | null;
  bank_reference_number: string | null;
  credit_customer_name: string;
  credit_paid: boolean;
  credit_amount_paid: number;
  cash_amount: number | null;
  bank_amount: number | null;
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
    product_name?: string;
    product: { name: string; product_type: string | null; code?: string; company_code?: string; company?: string; category?: string } | null;
  }> | null;
}

export default async function PrintSaleReceipt({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, store_id")
    .eq("id", user.id)
    .single();

  const { data: rawSale, error } = await supabase
    .from("sales")
    .select(
      `
      id, receipt_number, total_amount, discount, final_amount, payment_type, created_at,
      is_admin_sale, is_credit_sale, is_online_sale, is_advance_sale, advance_completed,
      advance_remaining_balance, expected_delivery_date, advance_completed_at,
      online_sale_image_url, bank_name, bank_account_number, bank_reference_number,
      credit_customer_name, credit_paid,
      credit_amount_paid, store_id,
      cash_amount, bank_amount,
      customer:customers (name),
      store:stores (name),
      items:sale_items (
        quantity, unit_price, item_size, item_length, item_width, item_thickness, product_name,
        product:products (name, product_type, code, company_code, company, category)
      )
    `
    )
    .eq("id", id)
    .single();

  if (error || !rawSale) notFound();

  if (!profile || (profile.role !== "admin" && rawSale.store_id !== profile.store_id)) {
    notFound();
  }

  const sale: SaleWithItems = {
    ...rawSale,
    customer: Array.isArray(rawSale.customer)
      ? rawSale.customer[0]
      : rawSale.customer,
    store: Array.isArray(rawSale.store) ? rawSale.store[0] : rawSale.store,
    items:
      rawSale.items?.map((item) => ({
        ...item,
        product: Array.isArray(item.product) ? item.product[0] : item.product,
      })) || null,
  };

  if (profile.role !== "admin" && sale.store_id !== profile.store_id)
    notFound();

  const receiptHTML = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <title>RECEIPT_${sale.receipt_number}</title>
        <style>
            * {
                color: #000 !important;
                margin: 0;
                padding: 0;
                box-sizing: border-box;
                -webkit-print-color-adjust: exact;
            }

            body {
                font-family: 'Inter', 'Segoe UI', Arial, sans-serif;
                background: #fff;
                line-height: 1.4;
            }

            @page {
                size: 80mm auto;
                margin: 0;
            }

            .receipt-box {
                width: 76mm;
                margin: 0 auto;
                padding: 15px;
                background: white;
            }

            /* Header Section */
            .header {
                text-align: center;
                margin-bottom: 20px;
                padding-bottom: 15px;
                border-bottom: 2px solid #000;
            }

            .store-name {
                font-size: 24px;
                font-weight: 900;
                text-transform: uppercase;
                letter-spacing: -1px;
                margin-bottom: 4px;
            }

            .store-sub {
                font-size: 10px;
                font-weight: 700;
                text-transform: uppercase;
                letter-spacing: 2px;
            }

            /* Meta Info */
            .meta-section {
                margin-bottom: 15px;
                font-size: 11px;
                text-transform: uppercase;
            }

            .meta-row {
                display: flex;
                justify-content: space-between;
                margin-bottom: 2px;
            }

            .label { font-weight: 400; }
            .value { font-weight: 800; }

            /* Items Table */
            .items-container {
                border-top: 1px solid #000;
                border-bottom: 1px solid #000;
                padding: 10px 0;
                margin-bottom: 15px;
            }

            .item-entry {
                margin-bottom: 10px;
                font-size: 12px;
            }

            .item-main {
                display: flex;
                justify-content: space-between;
                font-weight: 800;
                text-transform: uppercase;
            }

            .item-sub {
                display: flex;
                justify-content: space-between;
                font-size: 10px;
                font-weight: 500;
                margin-top: 2px;
            }

            /* Calculations Section */
            .totals-section {
                font-size: 12px;
                margin-bottom: 20px;
            }

            .total-row {
                display: flex;
                justify-content: space-between;
                margin-bottom: 4px;
            }

            .grand-total-row {
                display: flex;
                justify-content: space-between;
                margin-top: 8px;
                padding-top: 8px;
                border-top: 2px solid #000;
                font-size: 18px;
                font-weight: 900;
            }

            /* Footer Section */
            .footer {
                text-align: center;
                margin-top: 30px;
            }

            .barcode {
                font-family: 'Libre Barcode 39', cursive;
                font-size: 30px;
                margin-bottom: 5px;
            }

            .thanks {
                font-size: 11px;
                font-weight: 800;
                text-transform: uppercase;
                letter-spacing: 1px;
            }

            .timestamp {
                font-size: 8px;
                margin-top: 5px;
                opacity: 0.8;
            }

            @media print {
                .no-print { display: none; }
                .receipt-box { width: 100%; border: none; }
            }
        </style>
        <link href="https://fonts.googleapis.com/css2?family=Libre+Barcode+39&display=swap" rel="stylesheet">
    </head>
    <body>
        <div class="no-print" style="text-align:center; padding: 20px; background: #f4f4f4; border-bottom: 1px solid #ddd;">
            <button onclick="window.print()" style="padding: 12px 24px; font-weight: bold; background: #000; color: #fff !important; border: none; cursor: pointer; border-radius: 4px; text-transform: uppercase; letter-spacing: 1px;">
                Download / Print Receipt
            </button>
        </div>

        <div class="receipt-box">
            <div class="header">
                <h1 class="store-name">${sale.store?.name || "HARDWARE STORE"
    }</h1>
                <p class="store-sub">Official Sales Receipt</p>
            </div>

            <div class="meta-section">
                <div class="meta-row">
                    <span class="label">Invoice No</span>
                    <span class="value">#${sale.receipt_number}</span>
                </div>
                <div class="meta-row">
                    <span class="label">Date</span>
                    <span class="value">${new Date(
      sale.created_at
    ).toLocaleDateString()}</span>
                </div>
                <div class="meta-row">
                    <span class="label">Time</span>
                    <span class="value">${new Date(
      sale.created_at
    ).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    })}</span>
                </div>
                <div class="meta-row">
                    <span class="label">Customer</span>
                    <span class="value">${(
      sale.credit_customer_name ||
      sale.customer?.name ||
      "Walk-In"
    ).toUpperCase()}</span>
                </div>
                ${sale.is_advance_sale
      ? `<div class="meta-row">
                        <span class="label">Sale Type</span>
                        <span class="value">ADVANCE ORDER</span>
                       </div>
                       <div class="meta-row">
                        <span class="label">Status</span>
                        <span class="value">${sale.advance_completed ? 'COMPLETED' : 'PENDING'}</span>
                       </div>`
      : sale.is_credit_sale
        ? `<div class="meta-row">
                          <span class="label">Sale Type</span>
                          <span class="value">CREDIT SALE</span>
                         </div>
                         <div class="meta-row">
                          <span class="label">Credit Status</span>
                          <span class="value">${sale.credit_paid ? 'PAID' : 'UNPAID'}</span>
                         </div>
                         ${!sale.credit_paid ? `
                         <div class="meta-row">
                          <span class="label">Amount Paid</span>
                          <span class="value">Rs ${(sale.credit_amount_paid || 0).toFixed(2)}</span>
                         </div>
                         <div class="meta-row">
                          <span class="label">Remaining Balance</span>
                          <span class="value">Rs ${(sale.final_amount - (sale.credit_amount_paid || 0)).toFixed(2)}</span>
                         </div>` : ''}`
        : sale.payment_type === 'full_bank' || sale.payment_type === 'split'
          ? `<div class="meta-row">
                            <span class="label">Sale Type</span>
                            <span class="value">BANK PAYMENT</span>
                           </div>`
          : sale.is_online_sale
            ? `<div class="meta-row">
                              <span class="label">Sale Type</span>
                              <span class="value">ONLINE SALE</span>
                             </div>`
            : `<div class="meta-row">
                              <span class="label">Sale Type</span>
                              <span class="value">REGULAR SALE</span>
                             </div>`
    }
                ${(sale.payment_type === 'full_bank' || sale.payment_type === 'split') && sale.bank_name
      ? `<div class="meta-row">
                        <span class="label">Bank Name</span>
                        <span class="value">${sale.bank_name.toUpperCase()}</span>
                       </div>`
      : ''
    }
                ${(sale.payment_type === 'full_bank' || sale.payment_type === 'split') && sale.bank_account_number
      ? `<div class="meta-row">
                        <span class="label">Account Number</span>
                        <span class="value">${sale.bank_account_number}</span>
                       </div>`
      : ''
    }
                ${(sale.payment_type === 'full_bank' || sale.payment_type === 'split') && sale.bank_reference_number
      ? `<div class="meta-row">
                        <span class="label">Reference Number</span>
                        <span class="value">${sale.bank_reference_number}</span>
                       </div>`
      : ''
    }
                ${sale.is_advance_sale && sale.expected_delivery_date
      ? `<div class="meta-row">
                        <span class="label">Expected Delivery</span>
                        <span class="value">${new Date(sale.expected_delivery_date).toLocaleDateString()}</span>
                       </div>`
      : ''
    }
                ${sale.is_advance_sale && sale.advance_completed_at
      ? `<div class="meta-row">
                        <span class="label">Completed On</span>
                        <span class="value">${new Date(sale.advance_completed_at).toLocaleDateString()}</span>
                       </div>`
      : ''
    }
                ${sale.is_advance_sale && !sale.advance_completed
      ? `<div class="meta-row">
                        <span class="label">Remaining Balance</span>
                        <span class="value">Rs ${sale.advance_remaining_balance.toFixed(2)}</span>
                       </div>`
      : ''
    }
            </div>

            <div class="items-container">
                ${sale.items
      ?.map(
        (item) => `
                    <div class="item-entry">
                        <div class="item-main">
                            <span>
                                ${item.product?.name || item.product_name || "UNKNOWN ITEM"}
                                ${item.product && (item.product.code || item.product.company_code) ?
            ` <span style="font-size:9px; color:#555;">(${item.product.company_code || ''} ${item.product.code || ''})</span>` : ''}
                            </span>
                            <span>Rs ${(
            item.quantity * item.unit_price
          ).toFixed(2)}</span>
                        </div>
                        <div class="item-sub">
                            <span>${item.quantity
          } x Rs ${item.unit_price.toFixed(2)}</span>
                            <span>${item.item_size ? `SIZE: ${item.item_size}` : ""
          }</span>
                        </div>
                    </div>
                `
      )
      .join("")}
            </div>

            <div class="totals-section">
                <div class="total-row">
                    <span>Subtotal</span>
                    <span>Rs ${sale.total_amount.toFixed(2)}</span>
                </div>
                ${sale.discount > 0
      ? `
                <div class="total-row">
                    <span>Discount</span>
                    <span>-Rs ${sale.discount.toFixed(2)}</span>
                </div>
                `
      : ""
    }
                <div class="total-row">
                    <span>Payment Method</span>
                    <span class="value">${
                      sale.payment_type === 'split' 
                        ? `CASH: Rs ${(sale.cash_amount || 0).toFixed(2)} | BANK: Rs ${(sale.bank_amount || 0).toFixed(2)}`
                        : sale.is_online_sale || sale.payment_type === 'full_bank' 
                          ? 'BANK/ONLINE' 
                          : (sale.payment_type || "CASH").toUpperCase()
                    }</span>
                </div>
                
                <div class="grand-total-row">
                    <span>TOTAL</span>
                    <span>Rs ${sale.final_amount.toFixed(2)}</span>
                </div>
            </div>

            <div class="footer">
                <div class="barcode">${sale.receipt_number}</div>
                <p class="thanks">Thank you for your visit</p>
                <p class="timestamp">Generated: ${new Date().toLocaleString()}</p>
            </div>
        </div>

        <script>
            window.onload = function() {
                document.title = "RECEIPT_${sale.receipt_number}";
                setTimeout(() => { window.print(); }, 500);
            };
        </script>
    </body>
    </html>
  `;

  return <div dangerouslySetInnerHTML={{ __html: receiptHTML }} />;
}
