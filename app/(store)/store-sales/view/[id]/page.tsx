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
    id: string; // Added for return tracking
    quantity: number;
    unit_price: number;
    item_size: string;
    item_length: string;
    item_width: string;
    item_thickness: string;
    product_name?: string;
    product: { name: string; product_type: string; code?: string; company_code?: string; company?: string; category?: string } | null;
  }> | null;
}

// Interface for return information
interface ReturnItem {
  id: string;
  return_id: string;
  sale_item_id: string;
  product_name: string;
  quantity_returned: number;
  created_at: string;
}

interface SalesReturn {
  id: string;
  receipt_number: string;
  total_return_amount: number;
  return_reason: string;
  return_notes: string | null;
  created_at: string;
  return_items: ReturnItem[] | null;
}

export default async function ViewSalePage({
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

  if (!profile) {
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
      is_advance_sale,
      advance_completed,
      advance_remaining_balance,
      expected_delivery_date,
      advance_completed_at,
      online_sale_image_url,
      bank_name,
      bank_account_number,
      bank_reference_number,
      credit_customer_name,
      credit_paid,
      credit_amount_paid,
      cash_amount,
      bank_amount,
      store_id,
      customer:customers (name),
      store:stores (name),
      items:sale_items (
        id,
        quantity,
        unit_price,
        item_size,
        item_length,
        item_width,
        item_thickness,
        product_name,
        product:products (name, product_type, code, company_code, company, category)
      )
    `
    )
    .eq("id", id)
    .single();

  if (error || !rawSale) {
    notFound();
  }

  // Fetch returns for this sale
  const { data: rawReturns, error: returnsError } = await supabase
    .from("sales_returns")
    .select(
      `
      id,
      receipt_number,
      total_return_amount,
      return_reason,
      return_notes,
      created_at,
      return_items:sales_return_items (
        id,
        return_id,
        sale_item_id,
        product_name,
        quantity_returned,
        created_at
      )
    `
    )
    .eq("sale_id", id);

  if (returnsError) {
    console.error("Error fetching returns:", returnsError);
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

  // Transform the returns data
  const returns: SalesReturn[] = (rawReturns || []).map((rawReturn) => ({
    ...rawReturn,
    return_items: Array.isArray(rawReturn.return_items) ? rawReturn.return_items : null,
  }));

  // Calculate effective quantities after returns for each sale item
  const itemsWithEffectiveQuantities = sale.items?.map(item => {
    const totalReturned = returns.flatMap(ret => ret.return_items || [])
      .filter(ritem => ritem.sale_item_id === item.id)
      .reduce((sum, ritem) => sum + ritem.quantity_returned, 0);

    return {
      ...item,
      effective_quantity: item.quantity - totalReturned,
      total_returned: totalReturned
    };
  }) || null;

  // Check authorization
  if (profile.role !== "admin" && sale.store_id !== profile.store_id) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4 sm:p-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-10">
          <div className="flex items-center gap-4 mb-2">
            <div className="bg-black text-white p-3 rounded-none">
              <ShoppingCart size={40} strokeWidth={3} />
            </div>
            <div>
              <h1 className="text-3xl sm:text-4xl font-black text-black uppercase tracking-tighter">
                Sale Details
              </h1>
              <p className="text-black font-black text-base sm:text-lg uppercase tracking-wide">
                View sale #{sale.receipt_number}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border-2 border-gray-200 overflow-hidden">
          {/* Sale Header */}
          <div className="p-6 bg-gray-50 border-b-2 border-gray-200">
            <div className="grid grid-cols-1 gap-6">
              <div>
                <h2 className="text-2xl font-black text-black uppercase mb-4">
                  Sale Information
                </h2>
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <Hash className="text-black flex-shrink-0" size={20} />
                    <div>
                      <div className="text-sm font-bold text-black uppercase">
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
                      <div className="text-sm font-bold text-black uppercase">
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
                      <div className="text-sm font-bold text-black uppercase">
                        Customer
                      </div>
                      <div className="font-black text-black">
                        {sale.credit_customer_name ||
                          sale.customer?.name ||
                          "Walk-in Customer"}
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
                  {/* Calculate original amounts before returns */}
                  {returns && returns.length > 0 && (
                    <>
                      <div className="flex justify-between">
                        <span className="font-bold text-black uppercase">
                          Original Subtotal:
                        </span>
                        <span className="font-black text-black">
                          Rs {sale.total_amount.toFixed(2)}
                        </span>
                      </div>
                      {sale.discount > 0 && (
                        <div className="flex justify-between">
                          <span className="font-bold text-black uppercase">
                            Original Discount:
                          </span>
                          <span className="font-black text-red-600">
                            -Rs {sale.discount.toFixed(2)}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span className="font-bold text-black uppercase">
                          Original Final Amount:
                        </span>
                        <span className="font-black text-black">
                          Rs {sale.final_amount.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex justify-between pt-2 border-t-2 border-black font-black text-lg">
                        <span className="font-bold text-black uppercase">
                          Current Amount:
                        </span>
                        <span className="text-black">
                          Rs {Math.max(0, sale.total_amount - returns.reduce((sum, ret) => sum + ret.total_return_amount, 0)).toFixed(2)}
                        </span>
                      </div>
                    </>
                  )}
                  {!returns || returns.length === 0 ? (
                    <>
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
                    </>
                  ) : (
                    <div className="flex justify-between pt-2 border-t-2 border-black">
                      <span className="font-bold text-black uppercase">
                        Total Returned:
                      </span>
                      <span className="font-black text-red-600">
                        -Rs {returns.reduce((sum, ret) => sum + ret.total_return_amount, 0).toFixed(2)}
                      </span>
                    </div>
                  )}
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

                  {sale.is_credit_sale && (
                    <>
                      <div className="flex justify-between">
                        <span className="font-bold text-black uppercase">
                          Credit Status:
                        </span>
                        <span
                          className={`font-black ${sale.credit_paid ? "text-green-600" : "text-red-600"
                            }`}
                        >
                          {sale.credit_paid ? "PAID" : "UNPAID"}
                        </span>
                      </div>
                      {!sale.credit_paid && (
                        <>
                          <div className="flex justify-between">
                            <span className="font-bold text-black uppercase">
                              Amount Paid:
                            </span>
                            <span className="font-black text-black">
                              Rs {(sale.credit_amount_paid || 0).toFixed(2)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="font-bold text-black uppercase">
                              Remaining Balance:
                            </span>
                            <span className="font-black text-red-600">
                              Rs {(sale.final_amount - (sale.credit_amount_paid || 0)).toFixed(2)}
                            </span>
                          </div>
                        </>
                      )}
                    </>
                  )}

                  {sale.is_advance_sale && (
                    <>
                      <div className="flex justify-between">
                        <span className="font-bold text-black uppercase">
                          Advance Status:
                        </span>
                        <span
                          className={`font-black ${sale.advance_completed ? "text-green-600" : "text-yellow-600"
                            }`}
                        >
                          {sale.advance_completed ? "COMPLETED" : "PENDING"}
                        </span>
                      </div>

                      <div className="flex justify-between">
                        <span className="font-bold text-black uppercase">
                          Amount Paid:
                        </span>
                        <span className="font-black text-black">
                          Rs {(sale.final_amount - sale.advance_remaining_balance).toFixed(2)}
                        </span>
                      </div>

                      {!sale.advance_completed && (
                        <div className="flex justify-between">
                          <span className="font-bold text-black uppercase">
                            Remaining Balance:
                          </span>
                          <span className="font-black text-red-600">
                            Rs {sale.advance_remaining_balance.toFixed(2)}
                          </span>
                        </div>
                      )}

                      {sale.expected_delivery_date && (
                        <div className="flex justify-between">
                          <span className="font-bold text-black uppercase">
                            Expected Delivery:
                          </span>
                          <span className="font-black text-black">
                            {new Date(sale.expected_delivery_date).toLocaleDateString()}
                          </span>
                        </div>
                      )}
                    </>
                  )}

                  {sale.is_credit_sale && (
                    <div className="flex justify-between">
                      <span className="font-bold text-black uppercase">
                        Credit Customer:
                      </span>
                      <span className="font-black text-black">
                        {sale.credit_customer_name || "N/A"}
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

                  {sale.is_online_sale && sale.online_sale_image_url && (
                    <div className="mt-4">
                      <span className="font-bold text-black uppercase block mb-2">
                        Online Sale Image:
                      </span>
                      <img
                        src={sale.online_sale_image_url}
                        alt="Online Sale"
                        className="max-w-full h-auto rounded-lg border border-gray-300"
                      />
                    </div>
                  )}

                  {(sale.payment_type === "full_bank" || sale.payment_type === "split") && sale.bank_name && (
                    <div className="flex justify-between">
                      <span className="font-bold text-black uppercase">
                        Bank Name:
                      </span>
                      <span className="font-black text-black">
                        {sale.bank_name}
                      </span>
                    </div>
                  )}

                  {(sale.payment_type === "full_bank" || sale.payment_type === "split") && sale.bank_account_number && (
                    <div className="flex justify-between">
                      <span className="font-bold text-black uppercase">
                        Account Number:
                      </span>
                      <span className="font-black text-black">
                        {sale.bank_account_number}
                      </span>
                    </div>
                  )}

                  {(sale.payment_type === "full_bank" || sale.payment_type === "split") && sale.bank_reference_number && (
                    <div className="flex justify-between">
                      <span className="font-bold text-black uppercase">
                        Reference Number:
                      </span>
                      <span className="font-black text-black">
                        {sale.bank_reference_number}
                      </span>
                    </div>
                  )}

                  {sale.is_advance_sale && (
                    <div className="flex justify-between">
                      <span className="font-bold text-black uppercase">
                        Advance Sale:
                      </span>
                      <span className="font-black text-black">Yes</span>
                    </div>
                  )}

                  {sale.is_advance_sale && (
                    <div className="flex justify-between">
                      <span className="font-bold text-black uppercase">
                        Status:
                      </span>
                      <span className={`font-black ${sale.advance_completed ? "text-green-600" : "text-yellow-600"}`}>
                        {sale.advance_completed ? "COMPLETED" : "PENDING"}
                      </span>
                    </div>
                  )}

                  {sale.is_advance_sale && sale.expected_delivery_date && (
                    <div className="flex justify-between">
                      <span className="font-bold text-black uppercase">
                        Expected Delivery:
                      </span>
                      <span className="font-black text-black">
                        {new Date(sale.expected_delivery_date).toLocaleDateString()}
                      </span>
                    </div>
                  )}

                  {sale.is_advance_sale && sale.advance_completed_at && (
                    <div className="flex justify-between">
                      <span className="font-bold text-black uppercase">
                        Completed On:
                      </span>
                      <span className="font-black text-black">
                        {new Date(sale.advance_completed_at).toLocaleDateString()}
                      </span>
                    </div>
                  )}

                  {sale.is_advance_sale && !sale.advance_completed && (
                    <div className="flex justify-between">
                      <span className="font-bold text-black uppercase">
                        Remaining Balance:
                      </span>
                      <span className="font-black text-black">
                        Rs {sale.advance_remaining_balance.toFixed(2)}
                      </span>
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

            {itemsWithEffectiveQuantities && itemsWithEffectiveQuantities.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-max">
                  <thead>
                    <tr className="border-b-2 border-gray-200">
                      <th className="text-left py-3 px-3 sm:px-4 font-black text-black uppercase text-xs sm:text-sm tracking-wider">
                        Product
                      </th>
                      <th className="text-center py-3 px-3 sm:px-4 font-black text-black uppercase text-xs sm:text-sm tracking-wider">
                        Original QTY
                      </th>
                      <th className="text-center py-3 px-3 sm:px-4 font-black text-black uppercase text-xs sm:text-sm tracking-wider">
                        Returned QTY
                      </th>
                      <th className="text-center py-3 px-3 sm:px-4 font-black text-black uppercase text-xs sm:text-sm tracking-wider">
                        Effective QTY
                      </th>
                      <th className="text-right py-3 px-3 sm:px-4 font-black text-black uppercase text-xs sm:text-sm tracking-wider">
                        Unit Price
                      </th>
                      <th className="text-right py-3 px-3 sm:px-4 font-black text-black uppercase text-xs sm:text-sm tracking-wider">
                        Total
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {itemsWithEffectiveQuantities.map((item, idx) => (
                      <tr
                        key={idx}
                        className={`border-b border-gray-100 hover:bg-gray-50 ${item.effective_quantity <= 0 ? 'bg-red-50 opacity-70' : ''}`}
                      >
                        <td className="py-3 sm:py-4 px-3 sm:px-4">
                          <div className="font-black text-black uppercase text-sm break-all">
                            {item.product?.name || item.product_name || "Unknown Product"}
                          </div>
                          {item.product &&
                            (item.product.code || item.product.company_code) && (
                              <div className="text-xs text-gray-600 mt-1 break-all font-bold uppercase">
                                {item.product.company && item.product.company + " | "}
                                {item.product.company_code && `[${item.product.company_code}] `}
                                {item.product.code}
                              </div>
                            )}
                          {item.product &&
                            (item.product.product_type === "sheet" ||
                              item.product.product_type === "wood") &&
                            (item.item_size ||
                              item.item_length ||
                              item.item_width ||
                              item.item_thickness) && (
                              <div className="text-[10px] sm:text-xs text-blue-600 mt-1 break-all">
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
                        <td className="py-3 sm:py-4 px-3 sm:px-4 text-center font-black text-black text-sm">
                          {item.quantity}
                        </td>
                        <td className="py-3 sm:py-4 px-3 sm:px-4 text-center font-black text-red-600 text-sm">
                          {item.total_returned}
                        </td>
                        <td className={`py-3 sm:py-4 px-3 sm:px-4 text-center font-black text-sm ${item.effective_quantity <= 0 ? 'text-red-600' : 'text-black'}`}>
                          {item.effective_quantity}
                        </td>
                        <td className="py-3 sm:py-4 px-3 sm:px-4 text-right font-black text-black text-sm">
                          Rs {item.unit_price.toFixed(2)}
                        </td>
                        <td className="py-3 sm:py-4 px-3 sm:px-4 text-right font-black text-black text-sm">
                          Rs {(item.effective_quantity * item.unit_price).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-10 text-black">
                <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p className="font-bold text-lg uppercase">
                  No items in this sale
                </p>
              </div>
            )}
          </div>

          {/* Returns Section */}
          {returns && returns.length > 0 && (
            <div className="p-6 border-t-2 border-gray-200">
              <h3 className="text-xl font-black text-black uppercase mb-6 border-b-2 border-gray-200 pb-2">
                Return Information
              </h3>

              {returns.map((returnInfo, returnIndex) => (
                <div key={returnInfo.id} className="mb-6 last:mb-0">
                  <div className="bg-red-50 p-4 rounded-lg border-2 border-red-200">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                      <div>
                        <span className="text-sm font-bold text-black uppercase">Return Receipt:</span>
                        <p className="font-black text-black">#{returnInfo.receipt_number}</p>
                      </div>
                      <div>
                        <span className="text-sm font-bold text-black uppercase">Return Amount:</span>
                        <p className="font-black text-red-600">Rs {returnInfo.total_return_amount.toFixed(2)}</p>
                      </div>
                      <div>
                        <span className="text-sm font-bold text-black uppercase">Return Date:</span>
                        <p className="font-black text-black">{new Date(returnInfo.created_at).toLocaleDateString()}</p>
                      </div>
                      <div>
                        <span className="text-sm font-bold text-black uppercase">Return Reason:</span>
                        <p className="font-black text-black capitalize">{returnInfo.return_reason.replace(/_/g, ' ')}</p>
                      </div>
                      {returnInfo.return_notes && (
                        <div className="md:col-span-2">
                          <span className="text-sm font-bold text-black uppercase">Return Notes:</span>
                          <p className="font-black text-black">{returnInfo.return_notes}</p>
                        </div>
                      )}
                    </div>

                    {returnInfo.return_items && returnInfo.return_items.length > 0 && (
                      <div>
                        <h4 className="font-black text-black uppercase mb-3">Returned Items</h4>
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-max">
                            <thead>
                              <tr className="border-b-2 border-gray-200">
                                <th className="text-left py-2 px-3 sm:px-4 font-black text-black uppercase text-xs sm:text-sm tracking-wider">
                                  Product
                                </th>
                                <th className="text-center py-2 px-3 sm:px-4 font-black text-black uppercase text-xs sm:text-sm tracking-wider">
                                  Quantity Returned
                                </th>
                                <th className="text-right py-2 px-3 sm:px-4 font-black text-black uppercase text-xs sm:text-sm tracking-wider">
                                  Date
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {returnInfo.return_items.map((returnItem, itemIndex) => (
                                <tr key={returnItem.id} className="border-b border-gray-100">
                                  <td className="py-2 sm:py-3 px-3 sm:px-4 font-black text-black text-sm">
                                    {returnItem.product_name}
                                  </td>
                                  <td className="py-2 sm:py-3 px-3 sm:px-4 text-center font-black text-red-600 text-sm">
                                    {returnItem.quantity_returned}
                                  </td>
                                  <td className="py-2 sm:py-3 px-3 sm:px-4 text-right font-black text-black text-sm">
                                    {new Date(returnItem.created_at).toLocaleDateString()}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Action Buttons */}
          <div className="p-6 bg-gray-50 border-t-2 border-gray-200 flex flex-col sm:flex-row justify-end gap-4">
            <a
              href={`/store-sales`}
              className="px-4 sm:px-6 py-3 border-2 text-black border-black font-black rounded-xl uppercase hover:bg-gray-100 transition-colors text-center"
            >
              Back to Sales
            </a>
            <a
              href={`/store-sales/print/${sale.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 sm:px-6 py-3 bg-black text-white font-black rounded-xl uppercase hover:bg-gray-800 transition-colors flex items-center justify-center gap-2"
            >
              <Package size={16} />
              Print Receipt
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
