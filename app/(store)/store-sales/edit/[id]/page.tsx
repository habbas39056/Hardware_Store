import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { updateCreditSale } from "@/app/actions/sales-actions";
import { ReceiptText, User, CreditCard, Save, ArrowLeft } from "lucide-react";

// Define the expected type
interface Sale {
  id: string;
  receipt_number: string;
  total_amount: number;
  discount: number;
  final_amount: number;
  created_at: string;
  is_credit_sale: boolean;
  credit_customer_name: string;
  credit_paid: boolean;
  credit_amount_paid: number;
  store_id: string;
  store: { name: string } | null;
}

export default async function EditCreditSalePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // Await params for Next.js 15 support
  const { id } = await params;
  const supabase = await createClient();

  // 1. Verify User
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // 2. Get User's Profile
  const { data: profile } = await supabase
    .from("profiles")
    .select("store_id, role")
    .eq("id", user.id)
    .single();

  if (!profile) redirect("/login");

  // 3. Fetch the specific sale
  const { data: rawSale, error: saleError } = await supabase
    .from("sales")
    .select(
      `
        id,
        receipt_number,
        total_amount,
        discount,
        final_amount,
        created_at,
        is_credit_sale,
        credit_customer_name,
        credit_paid,
        credit_amount_paid,
        store_id,
        store:stores (name)
      `
    )
    .eq("id", id)
    .single();

  if (saleError || !rawSale) {
    redirect("/store-sales"); // Redirect if not found
  }

  // Transform Data
  const sale: Sale = {
    ...rawSale,
    store:
      rawSale.store && Array.isArray(rawSale.store)
        ? rawSale.store[0]
        : rawSale.store,
  };

  // 4. Authorization Check
  if (profile.role !== "admin" && sale.store_id !== profile.store_id) {
    redirect("/store-sales");
  }

  // 5. Server Action Wrapper
  const handleUpdate = async (formData: FormData) => {
    "use server";

    const creditCustomerName = formData.get("creditCustomerName") as string;
    const creditPaid = formData.get("creditPaid") === "on";
    const creditAmountPaid =
      parseFloat(formData.get("creditAmountPaid") as string) || 0;

    // Call the server action
    await updateCreditSale(
      sale.id,
      creditCustomerName,
      creditPaid,
      creditAmountPaid
    );

    // Redirect to the correct history page
    redirect("/store-sales");
  };

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <CreditCard className="text-black" size={36} strokeWidth={3} />
            <h1 className="text-4xl font-black text-slate-900 uppercase tracking-tight leading-none">
              Edit Credit Sale
            </h1>
          </div>
          <p className="text-black font-bold ml-12">
            Update credit sale information
          </p>
        </div>

        {/* Back Button */}
        <div className="mb-6">
          <a
            href="/store-sales"
            className="inline-flex items-center gap-2 bg-gray-200 hover:bg-gray-300 text-black font-bold py-3 px-6 rounded-xl transition-colors"
          >
            <ArrowLeft size={20} />
            Back to Sales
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
                  <p className="font-black text-2xl">
                    Rs {sale.final_amount.toFixed(2)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Edit Form */}
        <form
          action={handleUpdate}
          className="bg-white p-6 rounded-2xl shadow-sm border-2 border-gray-200"
        >
          <h3 className="font-black text-black uppercase text-xl mb-6">
            Credit Sale Details
          </h3>

          <div className="space-y-6">
            <div>
              <label className="block text-sm font-bold uppercase text-black mb-2">
                Customer Name
              </label>
              <div className="relative">
                <User
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-black"
                  size={20}
                />
                <input
                  type="text"
                  name="creditCustomerName"
                  defaultValue={sale.credit_customer_name || ""}
                  className="w-full pl-12 pr-4 py-4 border-2 border-gray-200 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-black bg-white"
                  placeholder="Enter customer name"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold uppercase text-black mb-2">
                Amount Paid (Rs)
              </label>
              <input
                type="number"
                name="creditAmountPaid"
                defaultValue={sale.credit_amount_paid || 0}
                min="0"
                step="0.01"
                className="w-full px-4 py-4 border-2 border-gray-200 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-black bg-white"
                placeholder="0.00"
              />
            </div>

            <div className="flex items-center pt-4">
              <input
                type="checkbox"
                name="creditPaid"
                id="creditPaid"
                defaultChecked={sale.credit_paid}
                className="h-5 w-5 text-black rounded focus:ring-black accent-black"
              />
              <label
                htmlFor="creditPaid"
                className="ml-3 font-bold text-black uppercase cursor-pointer"
              >
                Mark as Fully Paid
              </label>
            </div>
          </div>

          <div className="flex gap-4 mt-8">
            <a
              href="/store-sales"
              className="flex-1 bg-gray-200 hover:bg-gray-300 text-black font-black py-4 px-6 rounded-xl uppercase tracking-wider transition-colors text-center"
            >
              Cancel
            </a>
            <button
              type="submit"
              className="flex-1 bg-green-600 hover:bg-green-700 text-white font-black py-4 px-6 rounded-xl uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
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
