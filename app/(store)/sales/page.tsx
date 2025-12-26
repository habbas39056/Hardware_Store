import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { DollarSign, Package, Calendar, ReceiptText, User, CreditCard, Search, FileText } from "lucide-react";

type SearchParams = {
  query?: string | string[];
};

export default async function SaleHistoryPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const supabase = await createClient();

  // 1. Verify User
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // 2. Get User's Profile and Role
  const { data: profile, error: profileError } = await supabase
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

  // 3. Get search query from URL params
  const params = await searchParams;

  let searchQuery = '';
  const q = params.query;

  if (Array.isArray(q)) {
    searchQuery = q[0] ?? '';
  } else if (typeof q === 'string') {
    searchQuery = q;
  }

  // 4. Fetch Sales based on user role and search query
  let salesQuery = supabase
    .from("sales")
    .select(`
      id,
      receipt_number,
      total_amount,
      discount,
      final_amount,
      payment_type,
      created_at,
      is_admin_sale,
      is_credit_sale,
      credit_customer_name,
      credit_paid,
      credit_amount_paid,
      customer:customers (name),
      store:stores (name),
      items:sale_items (
        quantity,
        unit_price,
        product:products (name)
      )
    `)
    .order("created_at", { ascending: false });

  // Apply search filter if query exists
  if (searchQuery) {
    // Build a more flexible search query using proper Supabase syntax
    salesQuery = salesQuery.or(
      `receipt_number.ilike.%${searchQuery}%,credit_customer_name.ilike.%${searchQuery}%`
    );
  }

  // Both store users and admins assigned to a store can only see their store's sales
  salesQuery = salesQuery.eq("store_id", profile.store_id);

  const { data: sales, error: salesError } = await salesQuery;

  if (salesError) {
    return (
      <div className="p-12 text-center min-h-screen bg-gray-50 flex flex-col justify-center items-center">
        <h2 className="text-3xl font-black text-red-600 uppercase mb-2">
          Error Loading Sales
        </h2>
        <p className="text-xl font-bold text-gray-500">
          {salesError.message}
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-8 pb-20">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-10">
          <div className="flex items-center gap-3 mb-2">
            <ReceiptText className="text-black" size={36} strokeWidth={3} />
            <h1 className="text-4xl font-black text-slate-900 uppercase tracking-tight leading-none">
              Sale History
            </h1>
          </div>
          <p className="text-black font-bold ml-12">
            {"View sales for your store"}
          </p>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-6 mb-8">
          <div className="bg-white p-6 rounded-2xl shadow-sm border-2 border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-black font-bold uppercase text-sm">Total Sales</p>
                <p className="text-3xl font-black text-black mt-1">{sales?.length || 0}</p>
              </div>
              <div className="bg-blue-100 p-3 rounded-lg">
                <Package className="text-blue-600" size={24} strokeWidth={3} />
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-sm border-2 border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-black font-bold uppercase text-sm">Total Revenue</p>
                <p className="text-3xl font-black text-black mt-1">
                  Rs {sales?.reduce((sum, sale) => sum + (sale.final_amount || 0), 0).toFixed(2) || '0.00'}
                </p>
              </div>
              <div className="bg-green-100 p-3 rounded-lg">
                <DollarSign className="text-green-600" size={24} strokeWidth={3} />
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-sm border-2 border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-black font-bold uppercase text-sm">Total Discounts</p>
                <p className="text-3xl font-black text-black mt-1">
                  Rs {sales?.reduce((sum, sale) => sum + (sale.discount || 0), 0).toFixed(2) || '0.00'}
                </p>
              </div>
              <div className="bg-red-100 p-3 rounded-lg">
                <DollarSign className="text-red-600" size={24} strokeWidth={3} />
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-sm border-2 border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-black font-bold uppercase text-sm">Avg. Sale</p>
                <p className="text-3xl font-black text-black mt-1">
                  Rs {sales && sales.length > 0
                    ? (sales.reduce((sum, sale) => sum + (sale.final_amount || 0), 0) / sales.length).toFixed(2)
                    : '0.00'}
                </p>
              </div>
              <div className="bg-purple-100 p-3 rounded-lg">
                <CreditCard className="text-purple-600" size={24} strokeWidth={3} />
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-sm border-2 border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-black font-bold uppercase text-sm">Credit Sales</p>
                <p className="text-3xl font-black text-black mt-1">
                  {sales?.filter(sale => sale.is_credit_sale).length || 0}
                </p>
              </div>
              <div className="bg-yellow-100 p-3 rounded-lg">
                <CreditCard className="text-yellow-600" size={24} strokeWidth={3} />
              </div>
            </div>
          </div>
        </div>

        {/* Search and Filters */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border-2 border-gray-200 mb-8">
          <form action="/sales" method="get">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                <input
                  type="text"
                  name="query"
                  defaultValue={searchQuery}
                  placeholder="SEARCH RECEIPT # OR CREDIT CUSTOMER..."
                  className="w-full pl-12 pr-4 py-4 border-2 border-gray-200 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-lg uppercase tracking-wide placeholder:text-gray-400 text-black"
                />
              </div>
              <button
                type="submit"
                className="bg-black hover:bg-slate-800 text-white font-black py-4 px-6 rounded-xl uppercase tracking-wider transition-colors"
              >
                Search
              </button>
              {searchQuery && (
                <a
                  href="/sales"
                  className="bg-gray-200 hover:bg-gray-300 text-black font-black py-4 px-6 rounded-xl uppercase tracking-wider transition-colors flex items-center justify-center"
                >
                  Clear
                </a>
              )}
            </div>
          </form>
        </div>

        {/* Sales Table */}
        <div className="bg-white rounded-2xl shadow-sm border-2 border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b-2 border-gray-200">
                <tr>
                  <th className="py-4 px-6 text-left font-black text-sm uppercase text-black tracking-wider">Receipt #</th>
                  <th className="py-4 px-6 text-left font-black text-sm uppercase text-black tracking-wider">Date</th>
                  <th className="py-4 px-6 text-left font-black text-sm uppercase text-black tracking-wider">Customer</th>
                  <th className="py-4 px-6 text-left font-black text-sm uppercase text-black tracking-wider">Credit</th>
                  <th className="py-4 px-6 text-left font-black text-sm uppercase text-black tracking-wider">Items</th>
                  <th className="py-4 px-6 text-left font-black text-sm uppercase text-black tracking-wider">Total</th>
                  <th className="py-4 px-6 text-left font-black text-sm uppercase text-black tracking-wider">Discount</th>
                  <th className="py-4 px-6 text-left font-black text-sm uppercase text-black tracking-wider">Final</th>
                  <th className="py-4 px-6 text-left font-black text-sm uppercase text-black tracking-wider">Payment</th>
                  <th className="py-4 px-6 text-left font-black text-sm uppercase text-black tracking-wider">Admin</th>
                  <th className="py-4 px-6 text-left font-black text-sm uppercase text-black tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {sales && sales.length > 0 ? (
                  sales.map((sale) => (
                    <tr key={sale.id} className="hover:bg-gray-50 transition-colors">
                      <td className="py-4 px-6 font-bold text-black uppercase">{sale.receipt_number}</td>
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-2">
                          <Calendar size={16} className="text-black" />
                          <span>{new Date(sale.created_at).toLocaleDateString()}</span>
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-2">
                          <User size={16} className="text-black" />
                          <span>{sale.customer?.name || 'N/A'}</span>
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        {sale.is_credit_sale ? (
                          <div className="space-y-1">
                            <span className="bg-yellow-100 text-yellow-800 px-2 py-1 rounded-full text-xs font-bold uppercase block">
                              Credit
                            </span>
                            <span className="text-xs font-bold text-black block">
                              {sale.credit_customer_name}
                            </span>
                            <span className="text-xs font-bold block">
                              {sale.credit_paid ?
                                <span className="text-green-600">Paid</span> :
                                <span className="text-red-600">Unpaid</span>
                              }
                            </span>
                          </div>
                        ) : (
                          <span className="text-black text-sm">Cash</span>
                        )}
                      </td>
                      <td className="py-4 px-6">
                        <div className="max-w-xs">
                          {sale.items?.slice(0, 2).map((item, idx) => (
                            <div key={idx} className="text-sm">
                              {item.product.name} ({item.quantity})
                            </div>
                          ))}
                          {sale.items && sale.items.length > 2 && (
                            <div className="text-xs text-black">+{sale.items.length - 2} more</div>
                          )}
                        </div>
                      </td>
                      <td className="py-4 px-6 font-bold">Rs {sale.total_amount.toFixed(2)}</td>
                      <td className="py-4 px-6 font-bold text-red-600">-Rs {sale.discount.toFixed(2)}</td>
                      <td className="py-4 px-6 font-black text-lg">Rs {sale.final_amount.toFixed(2)}</td>
                      <td className="py-4 px-6 font-bold uppercase">{sale.payment_type}</td>
                      <td className="py-4 px-6">
                        {sale.is_admin_sale ? (
                          <span className="bg-red-100 text-red-800 px-2 py-1 rounded-full text-xs font-bold uppercase">
                            Yes
                          </span>
                        ) : (
                          <span className="bg-gray-100 text-gray-800 px-2 py-1 rounded-full text-xs font-bold uppercase">
                            No
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-6">
                        <div className="flex flex-col sm:flex-row gap-2">
                          <a
                            href={`/api/sales/receipt/${sale.receipt_number}/print`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-lg transition-colors inline-flex items-center gap-2"
                          >
                            <ReceiptText size={16} />
                            Print
                          </a>
                          {sale.is_credit_sale && (
                            <a
                              href={`/store-sales/edit/${sale.id}`}
                              className="bg-yellow-600 hover:bg-yellow-700 text-white font-bold py-2 px-4 rounded-lg transition-colors inline-flex items-center gap-2"
                            >
                              <FileText size={16} />
                              Edit
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={11} className="py-12 text-center text-gray-500">
                      <div className="flex flex-col items-center justify-center">
                        <ReceiptText size={48} className="text-gray-300 mb-4" />
                        <p className="text-xl font-bold uppercase">No Sales Found</p>
                        <p className="font-medium">Start making sales to see them here.</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}