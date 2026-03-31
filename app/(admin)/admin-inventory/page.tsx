import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import {
  Package,
  Search,
  ShoppingCart,
  DollarSign,
  TrendingUp,
  TrendingDown,
} from "lucide-react";

export default async function AdminInventoryPage({
  searchParams,
}: {
  searchParams?: Promise<{ [key: string]: string | string[] }>;
}) {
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

  if (!profile || profile.role !== "admin") {
    redirect("/"); // Non-admins should not access this page
  }

  // Get store ID from query params or default to first available store
  let targetStoreId = profile.store_id;
  const params = await searchParams;
  if (params && "storeId" in params) {
    const storeIdParam = params.storeId;
    targetStoreId = Array.isArray(storeIdParam)
      ? storeIdParam[0]
      : storeIdParam;
  }

  // 3. Fetch all stores for admin to select from
  const { data: stores, error: storesError } = await supabase
    .from("stores")
    .select("id, name")
    .order("name");

  // 4. Fetch products for the selected store
  let productsQuery = supabase
    .from("products")
    .select(
      `
      id,
      name,
      selling_price,
      cost_price,
      current_stock,
      store_id,
      created_at,
      stores (name)
    `,
    )
    .order("name");

  if (targetStoreId) {
    productsQuery = productsQuery.eq("store_id", targetStoreId);
  }

  const { data: products, error: productsError } = await productsQuery;

  if (productsError) {
    return (
      <div className="p-12 text-center min-h-screen bg-gray-50 flex flex-col justify-center items-center">
        <h2 className="text-3xl font-black text-red-600 uppercase mb-2">
          Error Loading Products
        </h2>
        <p className="text-xl font-bold text-gray-500">
          {productsError.message}
        </p>
      </div>
    );
  }

  // Calculate inventory stats for selected store
  const totalProducts = products?.length || 0;
  const totalStock =
    products?.reduce((sum, product) => sum + (product.current_stock || 0), 0) ||
    0;
  const lowStockProducts =
    products?.filter((product) => (product.current_stock || 0) < 5).length || 0;
  const totalInventoryValue =
    products?.reduce((sum, product) => {
      return sum + (product.current_stock || 0) * (product.cost_price || 0);
    }, 0) || 0;

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8 pb-20">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6 md:mb-10">
          <div className="flex items-center gap-3 mb-2">
            <Package className="text-black size-8 md:size-9" strokeWidth={3} />
            <h1 className="text-2xl md:text-4xl font-black text-slate-900 uppercase tracking-tight leading-none">
              Admin Inventory
            </h1>
          </div>
          <p className="text-black font-bold text-sm md:text-base ml-1 md:ml-12">
            Manage inventory for specific stores
          </p>
        </div>

        {/* Store Selection */}
        <div className="bg-white p-4 md:p-6 rounded-2xl shadow-sm border-2 border-gray-200 mb-6 md:mb-8">
          <form
            action="/admin-inventory"
            method="get"
            className="flex flex-col md:flex-row gap-4"
          >
            <div className="flex-1">
              <label className="block text-[10px] md:text-xs font-black uppercase text-slate-500 mb-2 tracking-widest leading-none">
                Select Store
              </label>
              <select
                name="storeId"
                defaultValue={targetStoreId || ""}
                className="w-full px-3 md:px-4 py-3 md:py-4 border-2 border-gray-200 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-black bg-white cursor-pointer text-sm md:text-base"
              >
                <option value="">Select a store...</option>
                {stores?.map((store) => (
                  <option key={store.id} value={store.id}>
                    {store.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                className="w-full md:w-auto bg-black hover:bg-gray-800 text-white font-bold py-3 md:py-4 px-6 rounded-xl uppercase tracking-wider transition-colors text-sm"
              >
                Select
              </button>
            </div>
          </form>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 mb-6 md:mb-8">
          {[
            { label: 'Total Products', val: totalProducts, icon: Package, color: 'text-blue-600', bgColor: 'bg-blue-100' },
            { label: 'Total Stock', val: totalStock.toLocaleString(), icon: TrendingUp, color: 'text-green-600', bgColor: 'bg-green-100' },
            { label: 'Low Stock Items', val: lowStockProducts, icon: TrendingDown, color: 'text-red-600', bgColor: 'bg-red-100' },
            { label: 'Inventory Value', val: `Rs ${totalInventoryValue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`, icon: DollarSign, color: 'text-purple-600', bgColor: 'bg-purple-100' }
          ].map((stat, idx) => (
            <div key={idx} className="bg-white p-4 md:p-6 rounded-2xl shadow-sm border-2 border-gray-200">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-slate-400 font-bold uppercase text-[10px] tracking-widest">
                    {stat.label}
                  </p>
                  <p className="text-xl md:text-2xl font-black text-black mt-1">
                    {stat.val}
                  </p>
                </div>
                <div className={`${stat.bgColor} p-2 md:p-3 rounded-xl`}>
                  <stat.icon className={stat.color} size={20} strokeWidth={3} />
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Search and Filters */}
        <div className="bg-white p-4 md:p-6 rounded-2xl shadow-sm border-2 border-gray-200 mb-6 md:mb-8">
          <form action="/admin-inventory" method="get">
            <input type="hidden" name="storeId" value={targetStoreId} />
            <div className="flex flex-col md:flex-row gap-4">
              <div className="relative flex-1">
                <Search
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
                  size={20}
                />
                <input
                  type="text"
                  name="query"
                  placeholder="SEARCH PRODUCTS..."
                  className="w-full pl-12 pr-4 py-3 md:py-4 border-2 border-gray-200 rounded-xl focus:border-black focus:ring-0 outline-none font-black text-base md:text-lg uppercase tracking-wide placeholder:text-gray-400 text-black"
                />
              </div>
              <button
                type="submit"
                className="w-full md:w-auto bg-black hover:bg-slate-800 text-white font-black py-3 md:py-4 px-8 rounded-xl uppercase tracking-wider transition-colors text-sm"
              >
                Search
              </button>
            </div>
          </form>
        </div>

        {/* Products Table */}
        <div className="bg-white rounded-2xl shadow-sm border-2 border-gray-200 overflow-hidden">
          <div className="overflow-x-auto scrollbar-hide">
            <table className="w-full">
              <thead className="bg-slate-50 border-b-2 border-gray-100">
                <tr>
                  <th className="py-4 px-4 md:px-6 text-left font-black text-[10px] md:text-xs uppercase text-slate-500 tracking-widest whitespace-nowrap">
                    Product
                  </th>
                  <th className="py-4 px-4 md:px-6 text-left font-black text-[10px] md:text-xs uppercase text-slate-500 tracking-widest whitespace-nowrap">
                    Stock
                  </th>
                  <th className="py-4 px-4 md:px-6 text-left font-black text-[10px] md:text-xs uppercase text-slate-500 tracking-widest whitespace-nowrap">
                    Cost
                  </th>
                  <th className="py-4 px-4 md:px-6 text-left font-black text-[10px] md:text-xs uppercase text-slate-500 tracking-widest whitespace-nowrap">
                    Price
                  </th>
                  <th className="py-4 px-4 md:px-6 text-left font-black text-[10px] md:text-xs uppercase text-slate-500 tracking-widest whitespace-nowrap">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {products && products.length > 0 ? (
                  products.map((product) => (
                    <tr
                      key={product.id}
                      className="hover:bg-slate-50/50 transition-colors group"
                    >
                      <td className="py-4 px-4 md:px-6 font-bold text-slate-900 uppercase text-xs md:text-sm">
                        {product.name}
                      </td>
                      <td className="py-4 px-4 md:px-6">
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-black text-sm md:text-lg ${product.current_stock && product.current_stock < 5 ? "text-red-600" : "text-slate-900"}`}
                          >
                            {product.current_stock || 0}
                          </span>
                          {product.current_stock && product.current_stock < 5 && (
                            <span className="hidden sm:inline-block bg-red-100 text-red-800 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-tighter">
                              Low
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-4 px-4 md:px-6 font-bold text-slate-600 text-xs md:text-sm whitespace-nowrap">
                        Rs {(product.cost_price || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-4 px-4 md:px-6 font-black text-slate-900 text-xs md:text-sm whitespace-nowrap">
                        Rs {(product.selling_price || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-4 px-4 md:px-6">
                        <a
                          href={`/store-inventory/edit/${product.id}`}
                          className="bg-slate-100 hover:bg-black hover:text-white text-black font-black py-2 px-3 md:px-4 rounded-lg transition-all inline-flex items-center gap-2 text-[10px] md:text-xs uppercase"
                        >
                          <ShoppingCart size={14} className="md:size-4" />
                          <span className="hidden md:inline">Edit</span>
                        </a>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="py-12 md:py-20 text-center text-slate-400">
                      <div className="flex flex-col items-center justify-center">
                        <Package size={48} className="text-slate-200 mb-4" />
                        <p className="text-lg font-black uppercase tracking-widest">
                          No Products
                        </p>
                        <p className="font-bold text-sm">
                          Try adjusting your search or store filter.
                        </p>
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
