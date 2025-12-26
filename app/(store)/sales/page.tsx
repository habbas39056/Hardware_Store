import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { User, ReceiptText, CreditCard, Search } from 'lucide-react';

// Define the raw type from Supabase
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
  credit_customer_name: string;
  credit_paid: boolean;
  credit_amount_paid: number;
  customer: Array<{ name: string }> | null;
  store: Array<{ name: string }> | null;
  items: Array<{
    quantity: number;
    unit_price: number;
    product: Array<{ name: string }> | null;
  }> | null;
}

// Define the expected type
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
  if (!user) redirect('/login');

  // 2. Get User's Profile and Store ID
  const { data: profile } = await supabase
    .from('profiles')
    .select('store_id, role')
    .eq('id', user.id)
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

  // 4. Fetch sales data for the user's store
  let salesQuery = supabase
    .from('sales')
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
      customer:customers!inner (name),
      store:stores!inner (name),
      items:sale_items (
        quantity,
        unit_price,
        product:products!inner (name)
      )
    `)
    .eq('store_id', profile.store_id)
    .order('created_at', { ascending: false });

  // Apply search filter if query exists
  if (searchQuery) {
    // Build a more flexible search query using proper Supabase syntax
    salesQuery = salesQuery.or(
      `receipt_number.ilike.%${searchQuery}%,credit_customer_name.ilike.%${searchQuery}%`
    );
  }

  const { data: rawSales, error } = await salesQuery;

  // Transform the data to match expected interface
  const sales: Sale[] = (rawSales || []).map(sale => ({
    ...sale,
    customer: sale.customer && sale.customer.length > 0 ? sale.customer[0] : null,
    store: sale.store && sale.store.length > 0 ? sale.store[0] : null,
    items: sale.items ? sale.items.map(item => ({
      ...item,
      product: item.product && item.product.length > 0 ? item.product[0] : { name: "Unknown Product" }
    })) : null
  }));

  if (error) {
    console.error('Error fetching sales:', error);
    return (
      <div className="p-12 text-center min-h-screen bg-gray-50 flex flex-col justify-center items-center">
        <h2 className="text-3xl font-black text-red-600 uppercase mb-2">
          Error Loading Sales
        </h2>
        <p className="text-xl font-bold text-gray-500">
          {error.message}
        </p>
      </div>
    );
  }

  // Filter sales based on search query
  const filteredSales = sales.filter((sale) => {
    if (!searchQuery) return true;
    return (
      sale.receipt_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (sale.credit_customer_name &&
        sale.credit_customer_name
          .toLowerCase()
          .includes(searchQuery.toLowerCase()))
    );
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
            View all sales for your store
          </p>
        </div>

        {/* Search Bar */}
        <div className="mb-8">
          <form className="max-w-md">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
              <input
                name="query"
                defaultValue={searchQuery}
                placeholder="Search by receipt # or customer name..."
                className="w-full pl-12 pr-4 py-4 border-2 border-gray-200 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-black bg-white"
              />
            </div>
          </form>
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
                </tr>
              </thead>
              <tbody>
                {filteredSales.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-12 text-gray-500 font-bold text-lg">
                      No sales found
                    </td>
                  </tr>
                ) : (
                  filteredSales.map((sale) => (
                    <tr key={sale.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-2">
                          <ReceiptText size={16} className="text-black" />
                          <span className="font-black text-black uppercase">
                            {sale.receipt_number}
                          </span>
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-2">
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
                              <div className="w-4 h-4 rounded-full bg-green-500 border-2 border-black" />
                              <span className="font-black text-black uppercase">
                                Cash
                              </span>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-2">
                          {sale.is_admin_sale ? (
                            <span className="bg-red-100 text-red-800 font-black px-3 py-1 rounded-full uppercase text-xs">
                              Admin
                            </span>
                          ) : sale.is_credit_sale && sale.credit_paid ? (
                            <span className="bg-green-100 text-green-800 font-black px-3 py-1 rounded-full uppercase text-xs">
                              Paid
                            </span>
                          ) : sale.is_credit_sale ? (
                            <span className="bg-yellow-100 text-yellow-800 font-black px-3 py-1 rounded-full uppercase text-xs">
                              Pending
                            </span>
                          ) : (
                            <span className="bg-blue-100 text-blue-800 font-black px-3 py-1 rounded-full uppercase text-xs">
                              Completed
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}