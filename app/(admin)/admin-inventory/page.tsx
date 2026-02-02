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
    <div className="min-h-screen bg-gray-50 p-8 pb-20">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-10">
          <div className="flex items-center gap-3 mb-2">
            <Package className="text-black" size={36} strokeWidth={3} />
            <h1 className="text-4xl font-black text-slate-900 uppercase tracking-tight leading-none">
              Admin Inventory
            </h1>
          </div>
          <p className="text-black font-bold ml-12">
            Manage inventory for specific stores
          </p>
        </div>

        {/* Store Selection */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border-2 border-gray-200 mb-8">
          <form
            action="/admin-inventory"
            method="get"
            className="flex flex-col md:flex-row gap-4"
          >
            <div className="flex-1">
              <label className="block text-sm font-bold uppercase text-black mb-2">
                Select Store
              </label>
              <select
                name="storeId"
                defaultValue={targetStoreId || ""}
                className="w-full px-4 py-4 border-2 border-gray-200 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-black bg-white cursor-pointer"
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
                className="bg-black hover:bg-gray-800 text-white font-bold py-4 px-6 rounded-xl uppercase tracking-wider transition-colors"
              >
                Select
              </button>
            </div>
          </form>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white p-6 rounded-2xl shadow-sm border-2 border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-black font-bold uppercase text-sm">
                  Total Products
                </p>
                <p className="text-3xl font-black text-black mt-1">
                  {totalProducts}
                </p>
              </div>
              <div className="bg-blue-100 p-3 rounded-lg">
                <Package className="text-blue-600" size={24} strokeWidth={3} />
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-sm border-2 border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-black font-bold uppercase text-sm">
                  Total Stock
                </p>
                <p className="text-3xl font-black text-black mt-1">
                  {totalStock}
                </p>
              </div>
              <div className="bg-green-100 p-3 rounded-lg">
                <TrendingUp
                  className="text-green-600"
                  size={24}
                  strokeWidth={3}
                />
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-sm border-2 border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-black font-bold uppercase text-sm">
                  Low Stock Items
                </p>
                <p className="text-3xl font-black text-black mt-1">
                  {lowStockProducts}
                </p>
              </div>
              <div className="bg-red-100 p-3 rounded-lg">
                <TrendingDown
                  className="text-red-600"
                  size={24}
                  strokeWidth={3}
                />
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-sm border-2 border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-black font-bold uppercase text-sm">
                  Inventory Value
                </p>
                <p className="text-3xl font-black text-black mt-1">
                  Rs {totalInventoryValue.toFixed(2)}
                </p>
              </div>
              <div className="bg-purple-100 p-3 rounded-lg">
                <DollarSign
                  className="text-purple-600"
                  size={24}
                  strokeWidth={3}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Search and Filters */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border-2 border-gray-200 mb-8">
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
                  className="w-full pl-12 pr-4 py-4 border-2 border-gray-200 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-lg uppercase tracking-wide placeholder:text-gray-400 text-black"
                />
              </div>
              <button
                type="submit"
                className="bg-black hover:bg-slate-800 text-white font-black py-4 px-6 rounded-xl uppercase tracking-wider transition-colors"
              >
                Search
              </button>
            </div>
          </form>
        </div>

        {/* Products Table */}
        <div className="bg-white rounded-2xl shadow-sm border-2 border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b-2 border-gray-200">
                <tr>
                  <th className="py-4 px-6 text-left font-black text-sm uppercase text-black tracking-wider">
                    Product
                  </th>
                  <th className="py-4 px-6 text-left font-black text-sm uppercase text-black tracking-wider">
                    Stock
                  </th>
                  <th className="py-4 px-6 text-left font-black text-sm uppercase text-black tracking-wider">
                    Cost Price
                  </th>
                  <th className="py-4 px-6 text-left font-black text-sm uppercase text-black tracking-wider">
                    Selling Price
                  </th>
                  <th className="py-4 px-6 text-left font-black text-sm uppercase text-black tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {products && products.length > 0 ? (
                  products.map((product) => (
                    <tr
                      key={product.id}
                      className="hover:bg-gray-50 transition-colors"
                    >
                      <td className="py-4 px-6 font-bold text-black uppercase">
                        {product.name}
                      </td>
                      <td className="py-4 px-6">
                        <span
                          className={`font-black text-lg ${product.current_stock && product.current_stock < 5 ? "text-red-600" : "text-black"}`}
                        >
                          {product.current_stock || 0}
                        </span>
                        {product.current_stock && product.current_stock < 5 && (
                          <span className="ml-2 bg-red-100 text-red-800 px-2 py-1 rounded-full text-xs font-bold uppercase">
                            Low Stock
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-6 font-bold text-black">
                        Rs {(product.cost_price || 0).toFixed(2)}
                      </td>
                      <td className="py-4 px-6 font-bold text-black">
                        Rs {(product.selling_price || 0).toFixed(2)}
                      </td>
                      <td className="py-4 px-6">
                        <a
                          href={`/store-inventory/edit/${product.id}`}
                          className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-lg transition-colors inline-flex items-center gap-2"
                        >
                          <ShoppingCart size={16} />
                          Edit
                        </a>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-gray-500">
                      <div className="flex flex-col items-center justify-center">
                        <Package size={48} className="text-gray-300 mb-4" />
                        <p className="text-xl font-bold uppercase">
                          No Products Found
                        </p>
                        <p className="font-medium">
                          No products have been added yet for this store.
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
