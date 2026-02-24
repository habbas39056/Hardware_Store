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
    id: string;
    quantity: number;
    unit_price: number;
    item_size: string;
    item_length: string;
    item_width: string;
    item_thickness: string;
    product: { id: string; name: string; product_type: string } | null;
  }> | null;
}

export default async function EditAdminSalePage({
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
        product:products (id, name, product_type)
      )
    `
    )
    .eq("id", id)
    .single();

  if (error || !rawSale) {
    notFound();
  }

  // Transform the data
  // Updated Transformation Logic
  const sale: SaleWithItems = {
    ...rawSale,
    // Handle customer (if it's an array, take first; if object, take as is)
    customer: Array.isArray(rawSale.customer)
      ? rawSale.customer[0] || null
      : rawSale.customer || null,

    // Handle store (if it's an array, take first; if object, take as is)
    store: Array.isArray(rawSale.store)
      ? rawSale.store[0] || null
      : rawSale.store || null,

    // Handle items and their products
    items:
      rawSale.items?.map((item) => {
        let productData = null;
        if (item.product) {
          productData = Array.isArray(item.product)
            ? item.product[0]
            : item.product;
        }

        return {
          ...item,
          product: productData,
        };
      }) || null,
  };
  // Check authorization - Admin can edit any sale
  if (profile.role !== "admin") {
    notFound();
  }

  // Server action to handle form submission
  async function updateSale(formData: FormData) {
    "use server";

    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    const { data: userProfile } = await supabase
      .from("profiles")
      .select("role, store_id")
      .eq("id", user.id)
      .single();

    if (!userProfile || userProfile.role !== "admin") redirect("/login");

    // Extract form data
    const discount = parseFloat(formData.get("discount") as string) || 0;
    const creditCustomerName = formData.get("creditCustomerName") as string;
    const creditPaid = formData.get("creditPaid") === "on";
    const creditAmountPaid =
      parseFloat(formData.get("creditAmountPaid") as string) || 0;

    // Update the sale
    const { error: updateError } = await supabase
      .from("sales")
      .update({
        discount,
        final_amount: sale.total_amount - discount,
        credit_customer_name: creditCustomerName,
        credit_paid: creditPaid,
        credit_amount_paid: creditAmountPaid,
      })
      .eq("id", id);

    if (updateError) {
      throw new Error(`Failed to update sale: ${updateError.message}`);
    }

    redirect(`/admin-sales/view/${id}`);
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
            href={`/admin-sales/view/${id}`}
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
                  <span className="text-gray-500 text-sm font-bold uppercase">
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
            {sale.is_credit_sale && (
              <div className="space-y-4 pt-4 border-t border-gray-200">
                <h4 className="font-black text-black uppercase text-lg">
                  Credit Sale Details
                </h4>

                <div>
                  <label className="block text-sm font-bold uppercase text-black mb-2">
                    Customer Name
                  </label>
                  <input
                    type="text"
                    name="creditCustomerName"
                    defaultValue={sale.credit_customer_name || ""}
                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-black bg-white uppercase"
                    placeholder="Enter customer name"
                  />
                </div>

                <div className="flex items-center gap-4">
                  <input
                    type="checkbox"
                    name="creditPaid"
                    defaultChecked={sale.credit_paid}
                    className="h-5 w-5 text-black rounded focus:ring-black"
                  />
                  <label className="font-bold text-black uppercase cursor-pointer">
                    Mark as Paid
                  </label>
                </div>

                <div>
                  <label className="block text-sm font-bold uppercase text-black mb-2">
                    Amount Paid (Rs)
                  </label>
                  <input
                    type="number"
                    name="creditAmountPaid"
                    defaultValue={sale.credit_amount_paid}
                    min="0"
                    step="0.01"
                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-black bg-white"
                    placeholder="0.00"
                  />
                </div>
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
              href={`/admin-sales/view/${id}`}
              className=" text-black flex-1 py-3 border-2 border-black font-black rounded-xl uppercase hover:bg-gray-100 transition-colors text-center"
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
