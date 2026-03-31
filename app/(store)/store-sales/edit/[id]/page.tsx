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
  Edit3,
  Save,
  ArrowLeft,
} from "lucide-react";

interface SaleWithItems {
  id: string;
  receipt_number: string;
  total_amount: number;
  discount: number;
  final_amount: number;
  payment_type: string;
  cash_amount: number;
  bank_amount: number;
  created_at: string;
  is_admin_sale: boolean;
  is_credit_sale: boolean;
  is_online_sale: boolean;
  is_advance_sale: boolean;
  advance_completed: boolean;
  advance_completed_at: string | null;
  advance_remaining_balance: number;
  expected_delivery_date: string | null;
  online_sale_image_url: string | null;
  credit_customer_name: string;
  credit_paid: boolean;
  credit_amount_paid: number;
  store_id: string;
  customer: { name: string } | null;
  store: { name: string } | null;
  items: Array<{
    id: string;
    quantity: number;
    unit_price: number;
    item_size: string;
    item_length: string;
    item_width: string;
    item_thickness: string;
    product_name?: string;
    product: { id: string; name: string; product_type: string; code?: string; company_code?: string; company?: string; category?: string } | null;
  }> | null;
}

export default async function EditSalePage({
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
      cash_amount,
      bank_amount,
      created_at,
      is_admin_sale,
      is_credit_sale,
      is_online_sale,
      is_advance_sale,
      advance_completed,
      advance_completed_at,
      advance_remaining_balance,
      expected_delivery_date,
      online_sale_image_url,
      credit_customer_name,
      credit_paid,
      credit_amount_paid,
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
        product:products (id, name, product_type, code, company_code, company, category)
      )
    `,
    )
    .eq("id", id)
    .single();

  if (error || !rawSale) {
    notFound();
  }

  // Transform the data
  const sale: SaleWithItems = {
    ...rawSale,
    customer: rawSale.customer
      ? Array.isArray(rawSale.customer)
        ? rawSale.customer[0]
        : rawSale.customer
      : null,
    store: rawSale.store
      ? Array.isArray(rawSale.store)
        ? rawSale.store[0]
        : rawSale.store
      : null,
    items:
      rawSale.items?.map((item) => ({
        ...item,
        product: item.product
          ? Array.isArray(item.product)
            ? item.product[0]
            : item.product
          : null,
      })) || null,
  };

  // Check authorization
  if (profile.role !== "admin" && sale.store_id !== profile.store_id) {
    notFound();
  }

  // Server action to handle form submission
  async function updateSale(formData: FormData) {
    "use server";

    const supabase = await createClient();

    // Verify user
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    const { data: userProfile } = await supabase
      .from("profiles")
      .select("role, store_id")
      .eq("id", user.id)
      .single();

    if (!userProfile) redirect("/login");

    // Check authorization
    if (
      userProfile.role !== "admin" &&
      sale.store_id !== userProfile.store_id
    ) {
      redirect(`/store-sales/view/${id}`);
    }

    // Check if this is an advance sale completion request
    const isAdvanceCompletion = formData.get("completeAdvanceSale") === "true";

    if (isAdvanceCompletion) {
      // Handle advance sale completion
      const expectedDeliveryDate = formData.get("expectedDeliveryDate") as string;
      const advancePaymentReceived = parseFloat(formData.get("advancePaymentReceived") as string) || 0;
      const currentRemaining = sale.advance_remaining_balance || 0;
      const advanceRemainingBalance = Math.max(0, currentRemaining - advancePaymentReceived);

      // Import and call the completeAdvanceSale function
      const { completeAdvanceSale } = await import("@/app/actions/sales-actions");

      try {
        await completeAdvanceSale(id, expectedDeliveryDate, advanceRemainingBalance);
      } catch (error) {
        console.error("Error completing advance sale:", error);
        throw new Error(`Failed to complete advance sale: ${error instanceof Error ? error.message : "Unknown error"}`);
      }

      redirect(`/store-sales/view/${id}`);
    } else {
      // 1. Extract form data
      const discount = parseFloat(formData.get("discount") as string) || 0;
      const creditCustomerName = formData.get("creditCustomerName") as string;
      const manualPaidFlag = formData.get("creditPaid") === "on";
      const newPayment = parseFloat(formData.get("newPayment") as string) || 0;

      // 2. Calculate updated totals for the master 'sales' record
      const updatedFinalAmount = sale.total_amount - discount;
      let isFullyPaid = false;

      const updatePayload: any = {
        discount: discount,
        final_amount: updatedFinalAmount,
        credit_customer_name: creditCustomerName,
      };

      if (sale.is_advance_sale) {
        // Advance sale logic
        const currentRemaining = sale.advance_remaining_balance || 0;
        const previousFinalAmount = sale.final_amount;
        // If discount changed, final amount drops, so reducing remaining balance
        const finalAmountDiff = previousFinalAmount - updatedFinalAmount;
        const newRemaining = Math.max(0, currentRemaining - finalAmountDiff - newPayment);

        updatePayload.advance_remaining_balance = newRemaining;
        isFullyPaid = newRemaining <= 0;
        // Do NOT set advance_completed here. It must be completed via the Complete Advance Sale button.
      } else {
        // Regular/Credit sale logic
        const updatedTotalReceived = (sale.credit_amount_paid || 0) + newPayment;
        isFullyPaid = updatedTotalReceived >= updatedFinalAmount || manualPaidFlag;

        updatePayload.credit_amount_paid = updatedTotalReceived;
        updatePayload.credit_paid = isFullyPaid;
        updatePayload.is_credit_sale = !isFullyPaid;
      }

      // 3. Update the master 'sales' record
      const { error: updateError } = await supabase
        .from("sales")
        .update(updatePayload)
        .eq("id", id);

      if (updateError) throw new Error(`Update failed: ${updateError.message}`);

      // 4. IMPORTANT: Log this specific installment into 'payment_in_log'
      // This makes the payment show up in your Ledger/Payment In page
      if (newPayment > 0) {
        const { error: logError } = await supabase.from("payment_in_log").insert({
          sale_id: id,
          receipt_number: sale.receipt_number,
          cash_amount: newPayment, // Edit payments are treated as cash by default here
          bank_amount: 0,
          total_amount: newPayment,
          status: isFullyPaid ? "paid" : "partial",
          payment_ref: sale.is_advance_sale ? "Advance Sale Installment" : "Added via Sale Edit",
        });

        if (logError) {
          console.error("Failed to create ledger entry:", logError.message);
        }
      }

      // 5. Refresh paths and redirect
      redirect(`/store-sales/view/${id}`);
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-4 mb-2">
            <div className="bg-black p-3 rounded-none">
              <Edit3 className="w-8 h-8 text-white" strokeWidth={3} />
            </div>
            <div>
              <h1 className="text-4xl font-black text-slate-900 uppercase tracking-tighter leading-none">
                Edit Sale
              </h1>
              <p className="text-slate-700 font-bold ml-12 uppercase tracking-wide">
                Modify sale #{sale.receipt_number}
              </p>
            </div>
          </div>
        </div>

        {/* Back Button */}
        <div className="mb-6">
          <a
            href={`/store-sales/view/${id}`}
            className="inline-flex items-center gap-2 bg-gray-200 hover:bg-gray-300 text-black font-bold py-3 px-6 rounded-xl transition-colors"
          >
            <ArrowLeft size={20} />
            Back to Sale Details
          </a>
        </div>

        {/* Sale Info Card */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border-2 border-gray-200 mb-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h3 className="font-black text-black uppercase text-lg mb-4">
                Sale Information
              </h3>
              <div className="space-y-3">
                <div>
                  <span className="text-gray-500 text-sm font-bold uppercase">
                    Receipt #
                  </span>
                  <p className="font-black text-black uppercase">
                    {sale.receipt_number}
                  </p>
                </div>
                <div>
                  <span className="text-gray-500 text-sm font-bold uppercase">
                    Store
                  </span>
                  <p className="font-black text-black">
                    {sale.store?.name || "N/A"}
                  </p>
                </div>
                <div>
                  <span className="text-gray-500 text-sm font-bold uppercase">
                    Date
                  </span>
                  <p className="font-black text-black">
                    {new Date(sale.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>
            </div>
            <div>
              <h3 className="font-black text-black uppercase text-lg mb-4">
                Financial Summary
              </h3>
              <div className="space-y-3">
                <div>
                  <span className="text-gray-500 text-sm font-bold uppercase">
                    Total Amount
                  </span>
                  <p className="font-black text-black">
                    Rs {sale.total_amount.toFixed(2)}
                  </p>
                </div>
                <div>
                  <span className="text-gray-500 text-sm font-bold uppercase">
                    Discount
                  </span>
                  <p className="font-black text-red-600">
                    -Rs {sale.discount.toFixed(2)}
                  </p>
                </div>
                <div>
                  <span className="text-black text-sm font-bold uppercase">
                    Final Amount
                  </span>
                  <p className="text-black font-black text-2xl">
                    Rs {sale.final_amount.toFixed(2)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Edit Form */}
        <form
          action={updateSale}
          className="bg-white p-6 rounded-2xl shadow-sm border-2 border-gray-200"
        >
          <h3 className="font-black text-black uppercase text-xl mb-6">
            Edit Sale Details
          </h3>

          <div className="space-y-6">
            {/* Discount Field */}
            <div>
              <label className="block text-sm font-bold uppercase text-black mb-2">
                Discount (Rs)
              </label>
              <input
                type="number"
                name="discount"
                defaultValue={sale.discount}
                min="0"
                max={sale.total_amount}
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-black bg-white"
                placeholder="0.00"
              />
            </div>

            {/* Credit Sale Details - Only show if it's a credit sale */}
            {/* Payment & Balance Management - Always Visible */}
            <div className="space-y-4 pt-6 border-t-4 border-black">
              <div className="flex justify-between items-center">
                <h4 className="font-black text-black uppercase text-lg">
                  Payment Management
                </h4>

                {/* Dynamic Status Badge */}
                <div
                  className={`px-4 py-1 rounded-full border-2 ${
                    (sale.is_advance_sale 
                      ? (sale.advance_remaining_balance || 0) 
                      : (sale.is_credit_sale 
                          ? (sale.final_amount - (sale.credit_amount_paid || 0))
                          : (sale.final_amount - (sale.cash_amount || 0) - (sale.bank_amount || 0))
                        )
                    ) > 0.1
                    ? "bg-red-50 border-red-600"
                    : "bg-green-50 border-green-600"
                  }`}
                >
                  <span
                    className={`font-black text-sm uppercase ${
                      (sale.is_advance_sale 
                        ? (sale.advance_remaining_balance || 0) 
                        : (sale.is_credit_sale 
                            ? (sale.final_amount - (sale.credit_amount_paid || 0))
                            : (sale.final_amount - (sale.cash_amount || 0) - (sale.bank_amount || 0))
                          )
                      ) > 0.1
                      ? "text-red-600"
                      : "text-green-600"
                    }`}
                  >
                    {(sale.is_advance_sale 
                      ? (sale.advance_remaining_balance || 0) 
                      : (sale.is_credit_sale 
                          ? (sale.final_amount - (sale.credit_amount_paid || 0))
                          : (sale.final_amount - (sale.cash_amount || 0) - (sale.bank_amount || 0))
                        )
                    ) > 0.1
                      ? `Balance Due: Rs ${Math.max(0, (sale.is_advance_sale 
                          ? (sale.advance_remaining_balance || 0) 
                          : (sale.is_credit_sale 
                              ? (sale.final_amount - (sale.credit_amount_paid || 0))
                              : (sale.final_amount - (sale.cash_amount || 0) - (sale.bank_amount || 0))
                            )
                        )).toFixed(2)}`
                      : "Invoice Fully Settled"}
                  </span>
                </div>
              </div>

              {/* General Payment & Manual Override - Hidden for Advance Sales */}
              {!sale.is_advance_sale && (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Customer Reference */}
                    <div>
                      <label className="block text-sm font-bold uppercase text-black mb-2">
                        Customer Reference / Name
                      </label>
                      <input
                        type="text"
                        name="creditCustomerName"
                        defaultValue={sale.credit_customer_name || ""}
                        className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl font-bold uppercase focus:border-black outline-none"
                        placeholder="e.g. Walk-in or Customer Name"
                      />
                    </div>

                    {/* New Payment Input */}
                    <div>
                      <label className="block text-sm font-bold uppercase text-blue-600 mb-2">
                        Add New Payment Received
                      </label>
                      <input
                        type="number"
                        name="newPayment"
                        step="0.01"
                        min="0"
                        className="w-full px-4 py-3 border-2 border-blue-600 rounded-xl font-black text-black bg-blue-50 focus:ring-2 focus:ring-blue-200 outline-none"
                        placeholder="0.00"
                      />
                      <div className="flex justify-between mt-1 px-1">
                        <p className="text-[10px] font-bold text-gray-500 uppercase">
                          Total Received: Rs {((sale.cash_amount || 0) + (sale.bank_amount || 0) + (sale.credit_amount_paid || 0)).toFixed(2)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Manual Override for Paid Status */}
                  <div className="flex items-center gap-4 bg-gray-50 p-4 rounded-xl border-2 border-dashed border-gray-200">
                    <input
                      type="checkbox"
                      name="creditPaid"
                      id="creditPaid"
                      defaultChecked={sale.credit_paid}
                      className="h-6 w-6 text-black rounded border-gray-300 focus:ring-black"
                    />
                    <label
                      htmlFor="creditPaid"
                      className="font-black text-black uppercase cursor-pointer text-sm"
                    >
                      Mark as Fully Paid (Manual Override)
                    </label>
                  </div>
                </>
              )}
            </div>

            {/* Advance Sale Completion Section */}
            {sale.is_advance_sale && (
              <div className="space-y-4 pt-6 border-t-4 border-black">
                <h4 className="font-black text-black uppercase text-lg">
                  Advance Sale Details
                </h4>

                <div className="bg-blue-50 border-2 border-blue-200 p-4 rounded-xl">
                  <p className="font-black text-blue-800 uppercase mb-2">
                    {sale.advance_completed ? '✓ Advance Sale Completed' : '⏳ Pending Advance Sale'}
                  </p>
                  <p className="text-black mb-2">
                    <span className="font-bold">Status:</span> {sale.advance_completed ? 'Completed' : 'Pending'}
                  </p>
                  {sale.expected_delivery_date && (
                    <p className="text-black mb-2">
                      <span className="font-bold">Expected Delivery:</span> {new Date(sale.expected_delivery_date).toLocaleDateString()}
                    </p>
                  )}
                  {sale.advance_completed_at && (
                    <p className="text-black">
                      <span className="font-bold">Completed on:</span> {new Date(sale.advance_completed_at).toLocaleDateString()}
                    </p>
                  )}
                </div>

                {!sale.advance_completed && (
                  <div className="bg-yellow-50 border-2 border-yellow-200 p-4 rounded-xl mt-4">
                    <p className="font-black text-yellow-800 uppercase mb-4">
                      Complete this advance sale when inventory arrives
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-bold uppercase text-black mb-2">
                          Payment Received at Completion (Rs)
                        </label>
                        <input
                          type="number"
                          name="advancePaymentReceived"
                          step="0.01"
                          min="0"
                          max={sale.advance_remaining_balance || 0}
                          className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl font-bold text-black bg-white"
                          placeholder="0.00"
                          defaultValue={sale.advance_remaining_balance || 0}
                        />
                      </div>
                    </div>

                    <input type="hidden" name="completeAdvanceSale" value="true" />

                    <button
                      type="submit"
                      className="mt-4 w-full py-3 bg-green-600 text-white font-black rounded-xl uppercase hover:bg-green-700 transition-colors"
                    >
                      Complete Advance Sale
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Sale Items Display */}
            <div className="pt-6 border-t border-gray-200">
              <h4 className="font-black text-black uppercase text-lg mb-4">
                Sale Items
              </h4>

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
                        <tr key={idx} className="border-b border-gray-100">
                          <td className="py-4 px-4">
                            <div className="font-black text-black uppercase">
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
                <div className="text-center py-8 text-gray-500">
                  <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p className="font-bold text-lg uppercase">
                    No items in this sale
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="flex gap-4 mt-8 pt-6 border-t-2 border-gray-200">
            <a
              href={`/store-sales/view/${id}`}
              className="flex-1 py-3 border-2 border-black font-black rounded-xl uppercase hover:bg-gray-100 transition-colors text-center"
            >
              Cancel
            </a>
            <button
              type="submit"
              className="flex-1 py-3 bg-black text-white font-black rounded-xl uppercase hover:bg-gray-800 transition-colors flex items-center justify-center gap-2"
            >
              <Save size={20} />
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
