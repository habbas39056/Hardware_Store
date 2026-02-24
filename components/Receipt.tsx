"use client";

import { useEffect, useRef } from "react";
import { Printer } from "lucide-react";

interface ReceiptItem {
  id: string;
  product: {
    name: string;
  };
  quantity: number;
  unit_price: number;
  total_price: number;
}

interface ReceiptProps {
  receiptNumber: string;
  date: string;
  customer: {
    name: string;
    email?: string;
  };
  items: ReceiptItem[];
  totalAmount: number;
  discount: number;
  finalAmount: number;
  paymentType: string;
  isAdminSale: boolean;
  is_credit_sale?: boolean;
  credit_customer_name?: string;
}

export default function Receipt({
  receiptNumber,
  date,
  customer,
  items,
  totalAmount,
  discount,
  finalAmount,
  paymentType,
  isAdminSale,
  is_credit_sale,
  credit_customer_name,
}: ReceiptProps) {
  const receiptRef = useRef<HTMLDivElement>(null);

  const handlePrint = () => {
    if (receiptRef.current) {
      const printWindow = window.open("", "_blank");
      if (printWindow) {
        printWindow.document.write(`
          <html>
            <head>
              <title>Receipt - {receiptNumber}</title>
              <style>
                body { font-family: Arial, sans-serif; margin: 0; padding: 20px; }
                .receipt { max-width: 4in; margin: 0 auto; padding: 20px; border: 1px solid #ccc; }
                .header { text-align: center; border-bottom: 1px solid #000; padding-bottom: 10px; margin-bottom: 20px; }
                .item { display: flex; justify-content: space-between; padding: 5px 0; }
                .item-details { display: flex; justify-content: space-between; padding: 2px 0; font-size: 0.9em; }
                .total { font-weight: bold; border-top: 1px solid #000; padding-top: 10px; margin-top: 10px; }
                .summary { margin-top: 20px; }
              </style>
            </head>
            <body>
              ${receiptRef.current.innerHTML}
              <script>
                window.onload = function() {
                  window.print();
                  window.close();
                };
              </script>
            </body>
          </html>
        `);
        printWindow.document.close();
      }
    }
  };

  return (
    <div className="max-w-2xl mx-auto p-6">
      <div className="bg-white p-8 rounded-lg shadow-lg border border-gray-200">
        <div ref={receiptRef} className="max-w-md mx-auto">
          <div className="text-center border-b-2 border-gray-800 pb-4 mb-4">
            <h1 className="text-2xl font-bold uppercase">Receipt</h1>
            <p className="text-sm font-semibold">Receipt #: {receiptNumber}</p>
            <p className="text-xs text-black">{date}</p>
          </div>

          {customer && (
            <div className="mb-4">
              <h2 className="font-bold text-sm uppercase border-b border-gray-200 pb-1">
                Customer
              </h2>
              <p className="text-sm">{customer.name}</p>
              {customer.email && (
                <p className="text-xs text-black">{customer.email}</p>
              )}
            </div>
          )}

          <div className="mb-4">
            <h2 className="font-bold text-sm uppercase border-b border-gray-200 pb-1">
              Items
            </h2>
            <div className="space-y-1">
              {items.map((item) => (
                <div key={item.id} className="flex justify-between text-sm">
                  <span className="flex-1">{item.product.name}</span>
                  <span className="w-16 text-right">
                    {item.quantity} x Rs {item.unit_price.toFixed(2)}
                  </span>
                  <span className="w-16 text-right">
                    Rs {item.total_price.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-1 mb-4">
            <div className="flex justify-between">
              <span>Subtotal:</span>
              <span>Rs {totalAmount.toFixed(2)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-red-600">
                <span>Discount:</span>
                <span>-Rs {discount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-lg border-t border-gray-300 pt-2">
              <span>Final Amount:</span>
              <span>Rs {finalAmount.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span>Payment Type:</span>
              <span>{paymentType}</span>
            </div>
            {is_credit_sale && (
              <div className="pt-2 border-t border-gray-200">
                <div className="flex justify-between font-bold text-red-600">
                  <span>CREDIT SALE:</span>
                  <span>UNPAID</span>
                </div>
                <div className="flex justify-between">
                  <span>Customer:</span>
                  <span>{credit_customer_name}</span>
                </div>
              </div>
            )}
            {isAdminSale && (
              <div className="flex justify-between">
                <span>Admin Sale:</span>
                <span>Yes</span>
              </div>
            )}
          </div>

          <div className="text-center text-xs text-black mt-6 pt-4 border-t border-gray-200">
            <p>Thank you for your business!</p>
          </div>
        </div>

        <div className="mt-6 flex justify-center">
          <button
            onClick={handlePrint}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-6 rounded-lg transition-colors"
          >
            <Printer size={18} />
            Print Receipt
          </button>
        </div>
      </div>
    </div>
  );
}
