import { createClient } from "@/lib/supabase/server";
import { notFound, redirect } from "next/navigation";
import {
  Package,
  ShoppingCart,
  CreditCard,
  Banknote,
  User,
  Calendar,
  Hash,
} from "lucide-react";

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
  cash_amount: number | null;
  bank_amount: number | null;
  is_advance_sale?: boolean;
  advance_remaining_balance?: number;
  advance_completed?: boolean;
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
    product: { name: string; product_type: string } | null;
  }> | null;
}

export default async function ViewAdminSalePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  // Verify user
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Get user's profile to check authorization
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, store_id")
    .eq("id", user.id)
    .single();

  if (!profile || profile.role !== "admin") {
    redirect("/login");
  }

  // Fetch the sale with items
  const { data: rawSale, error } = await supabase
    .from("sales")
    .select(
      `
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
      cash_amount,
      bank_amount,
      is_advance_sale,
      advance_remaining_balance,
      advance_completed,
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
    `
    )
    .eq("id", id)
    .single();

  if (error || !rawSale) {
    notFound();
  }

  // Transform the data
  const sale: SaleWithItems = {
    ...rawSale,
    // Fix: Handle cases where Supabase might return an array or an object for joins
    customer: Array.isArray(rawSale.customer)
      ? rawSale.customer[0]
      : rawSale.customer,
    store: Array.isArray(rawSale.store) ? rawSale.store[0] : rawSale.store,
    items:
      rawSale.items?.map((item) => ({
        ...item,
        // FIX HERE: Remove the forced array check that was failing
        product: Array.isArray(item.product) ? item.product[0] : item.product,
      })) || null,
  };

  // Check authorization - Only admin can access this page and can view any sale
  if (profile.role !== "admin") {
    notFound();
  }

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-10">
          <div className="flex items-center gap-4 mb-2">
            <div className="bg-black text-white p-3 rounded-none">
              <ShoppingCart size={40} strokeWidth={3} />
            </div>
            <div>
              <h1 className="text-4xl font-black text-slate-900 uppercase tracking-tighter">
                Sale Details
              </h1>
              <p className="text-slate-700 font-black text-lg uppercase tracking-wide">
                View sale #{sale.receipt_number}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border-2 border-gray-200 overflow-hidden">
          {/* Sale Header */}
          <div className="p-6 bg-gray-50 border-b-2 border-gray-200">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h2 className="text-2xl font-black text-black uppercase mb-4">
                  Sale Information
                </h2>
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <Hash className="text-black flex-shrink-0" size={20} />
                    <div>
                      <div className="text-sm font-bold text-gray-500 uppercase">
                        Receipt Number
                      </div>
                      <div className="font-black text-black uppercase">
                        {sale.receipt_number}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Calendar className="text-black flex-shrink-0" size={20} />
                    <div>
                      <div className="text-sm font-bold text-gray-500 uppercase">
                        Date & Time
                      </div>
                      <div className="font-black text-black">
                        {new Date(sale.created_at).toLocaleDateString()} at{" "}
                        {new Date(sale.created_at).toLocaleTimeString()}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <User className="text-black flex-shrink-0" size={20} />
                    <div>
                      <div className="text-sm font-bold text-gray-500 uppercase">
                        Customer
                      </div>
                      <div className="font-black text-black">
                        {sale.credit_customer_name ||
                          sale.customer?.name ||
                          "Walk-in Customer"}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Package className="text-black flex-shrink-0" size={20} />
                    <div>
                      <div className="text-sm font-bold text-gray-500 uppercase">
                        Store
                      </div>
                      <div className="font-black text-black">
                        {sale.store?.name || "Unknown Store"}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-gray-100 p-6 rounded-xl">
                <h3 className="font-black text-black uppercase mb-4 text-center border-b-2 border-black pb-2">
                  Financial Summary
                </h3>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="font-bold text-black uppercase">
                      Subtotal:
                    </span>
                    <span className="font-black text-black">
                      Rs {sale.total_amount.toFixed(2)}
                    </span>
                  </div>
                  {sale.discount > 0 && (
                    <div className="flex justify-between">
                      <span className="font-bold text-black uppercase">
                        Discount:
                      </span>
                      <span className="font-black text-red-600">
                        -Rs {sale.discount.toFixed(2)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between pt-2 border-t-2 border-black">
                    <span className="font-bold text-black uppercase">
                      Final Amount:
                    </span>
                    <span className=" text-black font-black text-2xl">
                      Rs {sale.final_amount.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-bold text-black uppercase">
                      Payment Method:
                    </span>
                    <span className="font-black text-black">
                      {sale.payment_type === 'split' 
                        ? `SPLIT (CASH: Rs ${(sale.cash_amount || 0).toFixed(2)} | BANK: Rs ${(sale.bank_amount || 0).toFixed(2)})`
                        : sale.is_online_sale || sale.payment_type === 'full_bank' 
                          ? 'BANK/ONLINE' 
                          : (sale.payment_type || "CASH").toUpperCase()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-bold text-black uppercase">
                      Sale Type:
                    </span>
                    <span className="font-black text-black">
                      {sale.is_advance_sale
                        ? "ADVANCE ORDER"
                        : sale.is_credit_sale
                          ? "CREDIT SALE"
                          : sale.payment_type === "full_bank" || sale.payment_type === "split"
                            ? "BANK PAYMENT"
                            : sale.is_online_sale
                              ? "ONLINE SALE"
                              : "REGULAR SALE"}
                    </span>
                  </div>
                  {sale.is_advance_sale && (
                    <>
                      <div className="flex justify-between">
                        <span className="font-bold text-black uppercase">
                          Remaining Balance:
                        </span>
                        <span className="font-black text-red-600">
                          Rs {(sale.advance_remaining_balance || 0).toFixed(2)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-bold text-black uppercase">
                          Delivery Status:
                        </span>
                        <span className={`font-black ${sale.advance_completed ? 'text-green-600' : 'text-orange-600'}`}>
                          {sale.advance_completed ? 'COMPLETED' : 'PENDING'}
                        </span>
                      </div>
                    </>
                  )}

                  {sale.is_credit_sale && (
                    <div className="flex justify-between">
                      <span className="font-bold text-black uppercase">
                        Credit Status:
                      </span>
                      <span
                        className={`font-black ${
                          sale.credit_paid ? "text-green-600" : "text-red-600"
                        }`}
                      >
                        {sale.credit_paid ? "PAID" : "UNPAID"}
                      </span>
                    </div>
                  )}

                  {sale.is_admin_sale && (
                    <div className="flex justify-between">
                      <span className="font-bold text-black uppercase">
                        Admin Sale:
                      </span>
                      <span className="font-black text-black">Yes</span>
                    </div>
                  )}

                  {sale.is_online_sale && (
                    <div className="flex justify-between">
                      <span className="font-bold text-black uppercase">
                        Online Sale:
                      </span>
                      <span className="font-black text-black">Yes</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Items Section */}
          <div className="p-6">
            <h3 className="text-xl font-black text-black uppercase mb-6 border-b-2 border-gray-200 pb-2">
              Sale Items
            </h3>

            {sale.items && sale.items.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b-2 border-gray-200">
                      <th className="text-left py-3 px-4 font-black text-black uppercase text-sm tracking-wider">
                        Product
                      </th>
                      <th className="text-center py-3 px-4 font-black text-black uppercase text-sm tracking-wider">
                        Quantity
                      </th>
                      <th className="text-right py-3 px-4 font-black text-black uppercase text-sm tracking-wider">
                        Unit Price
                      </th>
                      <th className="text-right py-3 px-4 font-black text-black uppercase text-sm tracking-wider">
                        Total
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {sale.items.map((item, idx) => (
                      <tr
                        key={idx}
                        className="border-b border-gray-100 hover:bg-gray-50"
                      >
                        <td className="py-4 px-4">
                          <div className="font-black text-black uppercase">
                            {item.product?.name || "Unknown Product"}
                          </div>
                          {item.product &&
                            (item.product.product_type === "sheet" ||
                              item.product.product_type === "wood") &&
                            (item.item_size ||
                              item.item_length ||
                              item.item_width ||
                              item.item_thickness) && (
                              <div className="text-xs text-blue-600 mt-1">
                                Size:{" "}
                                {item.item_size ||
                                  (item.item_length && item.item_width
                                    ? item.item_length +
                                      " x " +
                                      item.item_width +
                                      (item.item_thickness
                                        ? " x " + item.item_thickness
                                        : "")
                                    : "N/A")}
                              </div>
                            )}
                        </td>
                        <td className="py-4 px-4 text-center font-black text-black">
                          {item.quantity}
                        </td>
                        <td className="py-4 px-4 text-right font-black text-black">
                          Rs {item.unit_price.toFixed(2)}
                        </td>
                        <td className="py-4 px-4 text-right font-black text-black">
                          Rs {(item.quantity * item.unit_price).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-10 text-gray-500">
                <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p className="font-bold text-lg uppercase">
                  No items in this sale
                </p>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="p-6 bg-gray-50 border-t-2 border-gray-200 flex justify-end gap-4">
            <a
              href={`/admin-sales`}
              className="px-6 py-3 border-2 text-black border-black font-black rounded-xl uppercase hover:bg-gray-100 transition-colors"
            >
              Back to Sales
            </a>
            <a
              href={`/admin-sales/print/${sale.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-6 py-3 bg-black text-white font-black rounded-xl uppercase hover:bg-gray-800 transition-colors flex items-center gap-2"
            >
              <Package size={18} />
              Print Receipt
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}