'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useParams } from 'next/navigation';

export default function ReturnPrintPage() {
  const params = useParams();
  const returnId = params.id as string;
  const [returnDoc, setReturnDoc] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('sales_returns')
        .select(`
          *,
          sales_return_items (*),
          payment_log:payment_out_log (cash_amount, bank_amount)
        `)
        .eq('id', returnId)
        .single();

      if (!error && data) {
        setReturnDoc(data);
      }
      setLoading(false);
    };

    if (returnId) fetchData();
  }, [returnId]);

  if (loading || !returnDoc) return <div>Loading...</div>;

  const paymentLog = returnDoc.payment_log?.[0] || { cash_amount: 0, bank_amount: 0 };
  const refundMethod = paymentLog.bank_amount > 0 && paymentLog.cash_amount > 0 
    ? 'SPLIT' 
    : paymentLog.bank_amount > 0 
      ? 'BANK' 
      : 'CASH';

  const receiptHTML = `
    <!DOCTYPE html>
    <html>
    <head>
        <title>Return Receipt - ${returnDoc.receipt_number}</title>
        <style>
            @page { size: 80mm 200mm; margin: 0; }
            body { font-family: 'Courier New', Courier, monospace; width: 80mm; padding: 5mm; margin: 0; background: #fff; font-size: 12px; line-height: 1.2; color: #000; }
            .receipt { width: 100%; }
            .header { text-align: center; border-bottom: 1px dashed #000; padding-bottom: 5mm; margin-bottom: 5mm; }
            .header h1 { margin: 0; font-size: 18px; font-weight: 900; text-transform: uppercase; }
            .header p { margin: 2px 0; font-size: 10px; font-weight: bold; }
            .meta-row { display: flex; justify-content: space-between; margin-bottom: 2px; text-transform: uppercase; font-size: 10px; }
            .label { font-weight: bold; }
            .items-container { border-bottom: 1px dashed #000; padding-bottom: 5mm; margin-bottom: 5mm; }
            .item-entry { margin-bottom: 4px; }
            .item-main { display: flex; justify-content: space-between; font-weight: bold; }
            .item-sub { font-size: 10px; color: #000; font-style: italic; }
            .totals-section { border-bottom: 1px dashed #000; padding-bottom: 5mm; margin-bottom: 5mm; }
            .total-row { display: flex; justify-content: space-between; margin-bottom: 2px; font-weight: bold; }
            .grand-total-row { display: flex; justify-content: space-between; margin-top: 4px; padding-top: 4px; border-top: 1px solid #000; font-weight: 900; font-size: 14px; }
            .footer { text-align: center; margin-top: 5mm; }
            .footer p { margin: 2px 0; font-size: 9px; font-weight: bold; }
            .thanks { font-size: 12px; margin: 5mm 0 !important; font-weight: 900; text-transform: uppercase; }
        </style>
    </head>
    <body>
        <div class="receipt">
            <div class="header">
                <h1>RETURN RECEIPT</h1>
                <p>REFUND SLIP</p>
            </div>
            
            <div class="meta-section">
                <div class="meta-row">
                    <span class="label">Return #</span>
                    <span class="value">${returnDoc.id.substring(0, 8).toUpperCase()}</span>
                </div>
                <div class="meta-row">
                    <span class="label">Orig Receipt</span>
                    <span class="value">${returnDoc.receipt_number}</span>
                </div>
                <div class="meta-row">
                    <span class="label">Date</span>
                    <span class="value">${new Date(returnDoc.created_at).toLocaleDateString()}</span>
                </div>
                <div class="meta-row">
                    <span class="label">Customer</span>
                    <span class="value">${returnDoc.customer_name || 'WALK-IN'}</span>
                </div>
            </div>

            <div style="margin: 5mm 0; border-bottom: 1px dashed #000;"></div>

            <div class="items-container">
                <p style="font-weight:bold; margin-bottom: 4px;">RETURNED PRODUCTS:</p>
                ${returnDoc.sales_return_items?.map((item: any) => `
                    <div class="item-entry">
                        <div class="item-main">
                            <span>${item.product_name}</span>
                            <span>Rs ${item.quantity_returned}</span>
                        </div>
                    </div>
                `).join('')}
            </div>

            <div class="totals-section">
                <div class="total-row">
                    <span>Refund Method</span>
                    <span>${refundMethod}</span>
                </div>
                ${refundMethod === 'SPLIT' ? `
                    <div class="total-row" style="font-size: 10px; padding-left: 2mm;">
                        <span>- Cash Part</span>
                        <span>Rs ${paymentLog.cash_amount.toFixed(2)}</span>
                    </div>
                    <div class="total-row" style="font-size: 10px; padding-left: 2mm;">
                        <span>- Bank Part</span>
                        <span>Rs ${paymentLog.bank_amount.toFixed(2)}</span>
                    </div>
                ` : ''}
                <div class="grand-total-row">
                    <span>TOTAL REFUND</span>
                    <span>Rs ${returnDoc.total_return_amount.toFixed(2)}</span>
                </div>
            </div>

            <div class="footer">
                <p class="thanks">RETURN PROCESSED</p>
                <p class="timestamp">Generated: ${new Date().toLocaleString()}</p>
            </div>
        </div>

        <script>
            window.onload = function() {
                setTimeout(() => { window.print(); window.close(); }, 500);
            };
        </script>
    </body>
    </html>
  `;

  return <div dangerouslySetInnerHTML={{ __html: receiptHTML }} />;
}
