"use server";

import { createClient } from "@/lib/supabase/server";
import {
  PurchaseOrder,
  PurchaseOrderItem,
  GRN,
  GRNItem,
} from "@/types/supabase";

// For PDF generation, we'll use a library like puppeteer or html-pdf
// Since we don't have a specific PDF library installed, I'll create a function that
// returns HTML content that can be converted to PDF by a client-side library

interface PurchaseOrderWithDetails extends PurchaseOrder {
  purchase_order_items: (PurchaseOrderItem & { product_name: string })[];
  profiles: { full_name: string | null } | null;
}

interface GRNWithDetails extends GRN {
  grn_items: GRNItem[];
  purchase_orders: { id: string } | null;
}

export async function generatePOReceiptHTML(poId: string): Promise<string> {
  const supabase = await createClient();

  const { data: po, error } = await supabase
    .from("purchase_orders")
    .select(
      `
      *,
      po_number,
      purchase_order_items (
        *,
        products ( name, sku, cost_price )
      ),
      profiles:created_by ( full_name )
    `,
    )
    .eq("id", poId)
    .single();

  if (error || !po) {
    throw new Error(`Failed to fetch PO: ${error?.message || "PO not found"}`);
  }

  // Calculate totals
  let totalAmount = 0;
  po.purchase_order_items.forEach((item: any) => {
    const price = item.products?.cost_price || 0;
    totalAmount += price * (item.approved_qty || item.requested_qty);
  });

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Purchase Order Receipt</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 40px; }
    .header { text-align: center; margin-bottom: 30px; }
    .company-info { font-size: 18px; font-weight: bold; }
    .receipt-title { font-size: 24px; font-weight: bold; margin: 20px 0; }
    .info-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px; margin-bottom: 30px; }
    .info-item { margin-bottom: 8px; }
    .info-label { font-weight: bold; display: inline-block; width: 120px; }
    .items-table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
    .items-table th, .items-table td { border: 1px solid #ddd; padding: 8px; text-align: left; }
    .items-table th { background-color: #f2f2f2; }
    .totals { text-align: right; margin-top: 20px; }
    .signature-section { margin-top: 50px; display: flex; justify-content: space-around; }
    .signature-box { text-align: center; width: 200px; }
    .signature-line { border-top: 1px solid black; width: 180px; margin: 40px auto 0; }
  </style>
</head>
<body>
  <div class="header">
    <div class="company-info">PURCHASE ORDER RECEIPT</div>
  </div>

  <div class="receipt-title">PURCHASE ORDER #${po.po_number || po.id.substring(0, 8)}</div>

  <div class="info-grid">
    <div>
      <div class="info-item"><span class="info-label">PO Number:</span> ${po.po_number || po.id}</div>
      <div class="info-item"><span class="info-label">Created At:</span> ${new Date(po.created_at).toLocaleDateString()}</div>
      <div class="info-item"><span class="info-label">Status:</span> ${po.status.replace("_", " ").toUpperCase()}</div>
    </div>
    <div>
      <div class="info-item"><span class="info-label">Created By:</span> ${po.profiles?.full_name || "N/A"}</div>
      <div class="info-item"><span class="info-label">Store ID:</span> ${po.store_id.substring(0, 8)}...</div>
    </div>
  </div>

  <table class="items-table">
    <thead>
      <tr>
        <th>Product</th>
        <th>SKU</th>
        <th>Req. Qty</th>
        <th>App. Qty</th>
        <th>Unit Price</th>
        <th>Total</th>
      </tr>
    </thead>
    <tbody>
      ${po.purchase_order_items
      .map(
        (item: any) => `
        <tr>
          <td>${item.products?.name || item.product_name}</td>
          <td>${item.products?.sku || "N/A"}</td>
          <td>${item.requested_qty}</td>
          <td>${item.approved_qty || item.requested_qty}</td>
          <td>${(item.products?.cost_price || 0).toFixed(2)}</td>
          <td>${((item.products?.cost_price || 0) * (item.approved_qty || item.requested_qty)).toFixed(2)}</td>
        </tr>
      `,
      )
      .join("")}
    </tbody>
  </table>

  <div class="totals">
    <div style="font-size: 18px; font-weight: bold;">TOTAL AMOUNT: $${totalAmount.toFixed(2)}</div>
  </div>

  ${po.admin_note
      ? `
  <div style="margin-top: 20px; padding: 10px; background-color: #f0f8ff; border: 1px solid #b0c4de;">
    <strong>Admin Note:</strong> ${po.admin_note}
  </div>
  `
      : ""
    }

  <div class="signature-section">
    <div class="signature-box">
      <div>Prepared By</div>
      <div class="signature-line"></div>
    </div>
    <div class="signature-box">
      <div>Approved By</div>
      <div class="signature-line"></div>
    </div>
    <div class="signature-box">
      <div>Date</div>
      <div class="signature-line"></div>
    </div>
  </div>
</body>
</html>`;
}

export async function generateGRNReceiptHTML(grnId: string): Promise<string> {
  const supabase = await createClient();

  const { data: grn, error } = await supabase
    .from("grns")
    .select(
      `
      *,
      grn_items (
        *,
        products ( name, sku )
      ),
      purchase_orders ( id, po_number ),
      vendors ( name )
    `,
    )
    .eq("id", grnId)
    .single();

  if (error || !grn) {
    throw new Error(
      `Failed to fetch GRN: ${error?.message || "GRN not found"}`,
    );
  }

  // Calculate totals
  let totalReceived = 0;
  let calculatedUserInfoTotal = 0;

  grn.grn_items.forEach((item: any) => {
    totalReceived += item.received_qty;
    calculatedUserInfoTotal += (item.vendor_price || 0) * item.received_qty;
  });

  // Use stored total if available, else calculated
  const displayTotal = grn.total_vendor_price || calculatedUserInfoTotal;
  const vendorName = grn.vendors?.name || "N/A";

  const is_admin_grn = grn.is_admin_grn;

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Goods Received Note Receipt</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 40px; }
    .header { text-align: center; margin-bottom: 30px; }
    .company-info { font-size: 18px; font-weight: bold; }
    .receipt-title { font-size: 24px; font-weight: bold; margin: 20px 0; }
    .info-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px; margin-bottom: 30px; }
    .info-item { margin-bottom: 8px; }
    .info-label { font-weight: bold; display: inline-block; width: 150px; }
    .items-table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
    .items-table th, .items-table td { border: 1px solid #ddd; padding: 8px; text-align: left; }
    .items-table th { background-color: #f2f2f2; }
    .totals { text-align: right; margin-top: 20px; }
    .signature-section { margin-top: 50px; display: flex; justify-content: space-around; }
    .signature-box { text-align: center; width: 200px; }
    .signature-line { border-top: 1px solid black; width: 180px; margin: 40px auto 0; }
  </style>
</head>
<body>
  <div class="header">
    <div class="company-info">GOODS RECEIVED NOTE</div>
    ${is_admin_grn ? '<div style="margin-top:5px; font-style:italic;">Admin Receipt</div>' : ''}
  </div>

  <div class="receipt-title">GRN #${grn.rp_number.substring(0, 8)}</div>

  <div class="info-grid">
    <div>
      <div class="info-item"><span class="info-label">GRN Number:</span> ${grn.rp_number}</div>
      <div class="info-item"><span class="info-label">PO Number:</span> ${grn.purchase_orders?.po_number || grn.po_id || "N/A"}</div>
      <div class="info-item"><span class="info-label">Received Date:</span> ${new Date(grn.received_date).toLocaleDateString()}</div>
      <div class="info-item"><span class="info-label">Status:</span> ${grn.status.replace("_", " ").toUpperCase()}</div>
      ${is_admin_grn && grn.payment_due_date ? `<div class="info-item"><span class="info-label">Payment Due:</span> ${new Date(grn.payment_due_date).toLocaleDateString()}</div>` : ''}
    </div>
    <div>
      ${is_admin_grn ? `<div class="info-item"><span class="info-label">Vendor:</span> ${vendorName}</div>` : ''}
      <div class="info-item"><span class="info-label">Driver Name:</span> ${grn.driver_name || "N/A"}</div>
      <div class="info-item"><span class="info-label">Vehicle Number:</span> ${grn.vehicle_number || "N/A"}</div>
      <div class="info-item"><span class="info-label">Store ID:</span> ${grn.store_id?.substring(0, 8) || "N/A"}...</div>
    </div>
  </div>

  <table class="items-table">
    <thead>
      <tr>
        <th>Product</th>
        <th>SKU</th>
        <th>Ordered Qty</th>
        <th>Received Qty</th>
        ${is_admin_grn ? '<th>Unit Price</th><th>Total</th>' : ''}
        <th>Split Details</th>
      </tr>
    </thead>
    <tbody>
      ${grn.grn_items
      .map(
        (item: any) => `
        <tr>
          <td>${item.product_name}</td>
          <td>${item.products?.sku || "N/A"}</td>
          <td>${item.ordered_qty}</td>
          <td>${item.received_qty}</td>
          ${is_admin_grn ? `
            <td>${(item.vendor_price || 0).toFixed(2)}</td>
            <td>${((item.vendor_price || 0) * item.received_qty).toFixed(2)}</td>
          ` : ''}
          <td>
            ${item.is_split && item.split_locations
            ? `
               <div>
                 <div><strong>Split Warehouses:</strong></div>
                 ${item.split_locations
              .map(
                (loc: any) => `
                   <div>${loc.warehouse_name || loc.location}: ${loc.qty}</div>
                 `,
              )
              .join("")}
               </div>
             `
            : "Not split"
          }
          </td>
        </tr>
      `,
      )
      .join("")}
    </tbody>
  </table>

  <div class="totals">
    <div>Total Items Received: ${totalReceived}</div>
    ${is_admin_grn ? `<div style="font-size: 18px; font-weight: bold; margin-top: 10px;">TOTAL AMOUNT: $${displayTotal.toFixed(2)}</div>` : ''}
  </div>

  ${grn.notes
      ? `
  <div style="margin-top: 20px; padding: 10px; background-color: #f0f8ff; border: 1px solid #b0c4de;">
    <strong>Notes:</strong> ${grn.notes}
  </div>
  `
      : ""
    }

  <div class="signature-section">
    <div class="signature-box">
      <div>Received By</div>
      <div class="signature-line"></div>
    </div>
    <div class="signature-box">
      <div>Verified By</div>
      <div class="signature-line"></div>
    </div>
    <div class="signature-box">
      <div>Date</div>
      <div class="signature-line"></div>
    </div>
  </div>
</body>
</html>`;
}
