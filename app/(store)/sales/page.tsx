import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import {
  User,
  ReceiptText,
  CreditCard,
  Search,
  Printer,
  Edit,
  Filter,
  CheckCircle2,
  XCircle,
  Banknote,
  Eye,
  Package,
} from "lucide-react";
import Link from "next/link";

// ... (Your interface definitions remain the same) ...
interface RawSale {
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
  credit_customer_name: string;
  credit_paid: boolean;
  credit_amount_paid: number;
  customer: Array<{ name: string }> | null;
  store: Array<{ name: string }> | null;
  items: Array<{
    quantity: number;
    unit_price: number;
    item_size: string;
    item_length: string;
    item_width: string;
    item_thickness: string;
    product: Array<{ name: string; product_type: string }> | null;
  }> | null;
}

interface Sale {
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
  credit_customer_name: string;
  credit_paid: boolean;
  credit_amount_paid: number;
  customer: { name: string } | null;
  store: { name: string } | null;
  items: Array<{
    quantity: number;
    unit_price: number;
    product: { name: string };
  }> | null;
}

type SearchParams = {
  query?: string | string[];
  status?: string | string[];
};

export default async function SalesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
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

  if (!profile?.store_id) {
    return (
      <div className="p-12 text-center min-h-screen bg-gray-50 flex flex-col justify-center items-center">
        <h2 className="text-3xl font-black text-red-600 uppercase mb-2">
          Access Denied
        </h2>
        <p className="text-xl font-bold text-gray-500">
          You are not assigned to a store.
        </p>
      </div>
    );
  }

  // 3. Get URL Params
  const params = await searchParams;

  // Handle Search Query
  let searchQuery = "";
  const q = params.query;
  if (Array.isArray(q)) searchQuery = q[0] ?? "";
  else if (typeof q === "string") searchQuery = q;

  // Handle Status Filter ('all', 'paid', 'unpaid')
  let statusFilter = "all";
  const s = params.status;
  if (Array.isArray(s)) statusFilter = s[0] ?? "all";
  else if (typeof s === "string") statusFilter = s;

  // 4. Fetch sales data
  let salesQuery = supabase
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
      credit_customer_name,
      credit_paid,
      credit_amount_paid,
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
    .eq("store_id", profile.store_id)
    .order("created_at", { ascending: false });

  const { data: rawSales, error } = await salesQuery;

  const sales: Sale[] = ((rawSales as unknown as RawSale[]) || []).map(
    (sale) => ({
      ...sale,
      customer:
        sale.customer && sale.customer.length > 0 ? sale.customer[0] : null,
      store: sale.store && sale.store.length > 0 ? sale.store[0] : null,
      items: sale.items
        ? sale.items.map((item) => ({
            ...item,
            product:
              item.product && item.product.length > 0
                ? item.product[0]
                : { name: "Unknown Product", product_type: null },
          }))
        : null,
    })
  );

  if (error) {
    console.error("Error fetching sales:", error);
    return (
      <div className="p-12 text-center">
        <h2 className="text-xl font-bold text-red-600">Error Loading Sales</h2>
      </div>
    );
  }

  // ==========================================
  // 5. FILTER LOGIC (UPDATED)
  // ==========================================
  const filteredSales = sales.filter((sale) => {
    // A. Search Query Match
    const matchesSearch = !searchQuery
      ? true
      : sale.receipt_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (sale.credit_customer_name &&
          sale.credit_customer_name
            .toLowerCase()
            .includes(searchQuery.toLowerCase())) ||
        (sale.customer?.name &&
          sale.customer.name.toLowerCase().includes(searchQuery.toLowerCase()));

    if (!matchesSearch) return false;

    // B. Status Filter Logic
    if (statusFilter === "paid") {
      // Show if it is NOT a credit sale (Cash) OR if it is a Credit sale that is paid
      return !sale.is_credit_sale || sale.credit_paid;
    }

    if (statusFilter === "unpaid") {
      // Show ONLY if it is a credit sale AND it is NOT paid
      return sale.is_credit_sale && !sale.credit_paid;
    }

    return true; // 'all'
  });

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-10">
          <div className="flex items-center gap-4 mb-2">
            <div className="bg-black text-white p-2 rounded-none">
              <ReceiptText size={40} strokeWidth={3} />
            </div>
            <h1 className="text-5xl font-black text-slate-900 uppercase tracking-tighter">
              Sales Dashboard
            </h1>
          </div>
          <p className="text-slate-700 font-black text-lg ml-16 uppercase tracking-wide">
            View all sales history
          </p>
        </div>

        {/* Controls */}
        <div className="mb-8 flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
          <form className="max-w-md w-full">
            <div className="relative">
              <Search
                className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
                size={20}
              />
              <input
                name="query"
                defaultValue={searchQuery}
                placeholder="Search receipt # or customer..."
                className="w-full pl-12 pr-4 py-4 border-2 border-gray-200 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-black bg-white"
              />
              <input type="hidden" name="status" value={statusFilter} />
            </div>
          </form>

          {/* Filter Buttons */}
          <div className="flex gap-2 bg-white p-1 rounded-xl border-2 border-gray-200">
            <Link
              href={`?status=all${searchQuery ? `&query=${searchQuery}` : ""}`}
              className={`px-4 py-2 rounded-lg font-black text-sm uppercase transition-all flex items-center gap-2 ${
                statusFilter === "all"
                  ? "bg-black text-white"
                  : "text-gray-500 hover:bg-gray-100"
              }`}
            >
              <Filter size={16} /> All
            </Link>
            <Link
              href={`?status=paid${searchQuery ? `&query=${searchQuery}` : ""}`}
              className={`px-4 py-2 rounded-lg font-black text-sm uppercase transition-all flex items-center gap-2 ${
                statusFilter === "paid"
                  ? "bg-green-600 text-white"
                  : "text-gray-500 hover:bg-gray-100"
              }`}
            >
              <CheckCircle2 size={16} /> Paid
            </Link>
            <Link
              href={`?status=unpaid${
                searchQuery ? `&query=${searchQuery}` : ""
              }`}
              className={`px-4 py-2 rounded-lg font-black text-sm uppercase transition-all flex items-center gap-2 ${
                statusFilter === "unpaid"
                  ? "bg-red-600 text-white"
                  : "text-gray-500 hover:bg-gray-100"
              }`}
            >
              <XCircle size={16} /> Unpaid
            </Link>
          </div>
        </div>

        {/* Sales Table */}
        <div className="bg-white rounded-2xl shadow-sm border-2 border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b-2 border-gray-200">
                  <th className="text-left py-4 px-6 font-black text-black uppercase text-sm tracking-wider">
                    Receipt #
                  </th>
                  <th className="text-left py-4 px-6 font-black text-black uppercase text-sm tracking-wider">
                    Date
                  </th>
                  <th className="text-left py-4 px-6 font-black text-black uppercase text-sm tracking-wider">
                    Customer
                  </th>
                  <th className="text-left py-4 px-6 font-black text-black uppercase text-sm tracking-wider">
                    Total
                  </th>
                  <th className="text-left py-4 px-6 font-black text-black uppercase text-sm tracking-wider">
                    Type
                  </th>
                  <th className="text-left py-4 px-6 font-black text-black uppercase text-sm tracking-wider">
                    Status
                  </th>
                  <th className="text-right py-4 px-6 font-black text-black uppercase text-sm tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredSales.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="text-center py-12 text-gray-500 font-bold text-lg"
                    >
                      No {statusFilter !== "all" ? statusFilter : ""} sales
                      found
                    </td>
                  </tr>
                ) : (
                  filteredSales.map((sale) => {
                    // Calculate PAID status specifically for this row
                    const isPaid = !sale.is_credit_sale || sale.credit_paid;

                    return (
                      <tr
                        key={sale.id}
                        className="border-b border-gray-100 hover:bg-gray-50"
                      >
                        <td className="py-4 px-6">
                          <div className="flex items-center gap-2">
                            <ReceiptText size={16} className="text-black" />
                            <span className="font-black text-black uppercase">
                              {sale.receipt_number}
                            </span>
                          </div>
                        </td>

                        <td className="py-4 px-6">
                          <span className="font-black text-black">
                            {new Date(sale.created_at).toLocaleDateString()}
                          </span>
                        </td>

                        <td className="py-4 px-6">
                          <div className="flex items-center gap-2">
                            <User size={16} className="text-black" />
                            <span className="font-black text-black">
                              {sale.credit_customer_name
                                ? `${sale.credit_customer_name} (Credit)`
                                : sale.customer?.name || "Walk-in"}
                            </span>
                          </div>
                        </td>

                        <td className="py-4 px-6">
                          <div className="font-black text-black">
                            Rs {sale.final_amount.toFixed(2)}
                          </div>
                        </td>

                        <td className="py-4 px-6">
                          <div className="flex items-center gap-2">
                            {sale.is_credit_sale ? (
                              <>
                                <CreditCard size={16} className="text-black" />
                                <span className="font-black text-black uppercase">
                                  Credit
                                </span>
                              </>
                            ) : (
                              <>
                                <Banknote size={16} className="text-black" />
                                <span className="font-black text-black uppercase">
                                  Cash
                                </span>
                              </>
                            )}
                            {sale.is_online_sale && (
                              <span className="bg-purple-100 text-purple-800 font-black px-2 py-1 rounded-full uppercase text-xs">
                                Online
                              </span>
                            )}
                          </div>
                        </td>

                        {/* ========================================== */}
                        {/* 6. BADGE LOGIC (UPDATED)                   */}
                        {/* ========================================== */}
                        <td className="py-4 px-6">
                          <div className="flex items-center gap-2">
                            {sale.is_admin_sale ? (
                              <span className="bg-blue-100 text-blue-900 font-black px-3 py-1 rounded-full uppercase text-xs">
                                Admin
                              </span>
                            ) : isPaid ? (
                              // PAID BADGE (Green)
                              <span className="bg-green-500 text-white font-black px-3 py-1 rounded-full uppercase text-xs tracking-wide shadow-sm flex items-center gap-1">
                                <CheckCircle2
                                  size={12}
                                  className="text-white"
                                />
                                Paid
                              </span>
                            ) : (
                              // UNPAID BADGE (Red)
                              <span className="bg-red-500 text-white font-black px-3 py-1 rounded-full uppercase text-xs tracking-wide shadow-sm flex items-center gap-1">
                                <XCircle size={12} className="text-white" />
                                Unpaid
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-4 px-6 text-right">
                          <div className="flex justify-end items-center gap-2">
                            <Link
                              href={`/store-sales/view/${sale.id}`}
                              className="p-2 bg-gray-100 text-black hover:bg-black hover:text-white rounded-lg transition-colors"
                              title="View Sale"
                            >
                              <Eye size={18} strokeWidth={2.5} />
                            </Link>
                            <Link
                              href={`/store-sales/print/${sale.id}`}
                              className="p-2 bg-gray-100 text-black hover:bg-black hover:text-white rounded-lg transition-colors group"
                              title="Print Receipt"
                            >
                              <Printer size={18} strokeWidth={2.5} />
                            </Link>
                            <Link
                              href={`/store-sales/edit/${sale.id}`}
                              className="p-2 bg-gray-100 text-black hover:bg-black hover:text-white rounded-lg transition-colors"
                              title="Edit Sale"
                            >
                              <Edit size={18} strokeWidth={2.5} />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
