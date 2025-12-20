import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { Product } from "@/types/supabase";
import Link from "next/link";
import { Eye, EyeOff, AlertCircle, Image as ImageIcon, Upload } from "lucide-react";

interface ProductWithStore extends Product {
  stores?: {
    name: string;
  };
}

export default async function AdminImageManagementPage({
  searchParams,
}: {
  searchParams?: {
    query?: string;
  };
}) {
  const query = searchParams?.query || "";

  // Check if user is admin
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profileError || !profile || profile.role !== "admin") {
    redirect("/"); // Redirect non-admins appropriately
  }

  // Fetch products with image status
  let productsQuery = supabase
    .from("products")
    .select(`
      id,
      name,
      sku,
      image_url,
      created_at,
      stores (name)
    `)
    .order("created_at", { ascending: false });

  // Apply search filter if query exists
  if (query) {
    productsQuery = productsQuery.or(`name.ilike.%${query}%,sku.ilike.%${query}%`);
  }

  const { data: products, error } = await productsQuery;

  if (error) {
    console.error("Error fetching products:", error);
    return (
      <div className="p-6 text-red-600">
        <h1 className="text-2xl font-bold">Error</h1>
        <p>Failed to load products: {error.message}</p>
      </div>
    );
  }

  // Calculate image statistics
  const totalProducts = products?.length || 0;
  const productsWithImage = products?.filter(p => p.image_url)?.length || 0;
  const productsWithoutImages = products?.filter(p => !p.image_url)?.length || 0;

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-800">Product Image Management</h1>
        <Link
          href="/(admin)/admin-products"
          className="flex items-center gap-2 bg-gray-600 text-white px-4 py-2 rounded hover:bg-gray-700 transition"
        >
          <Eye size={18} />
          View All Products
        </Link>
      </div>

      {/* Image Statistics Overview */}
      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <h2 className="text-lg font-semibold mb-4">Image Statistics</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-blue-50 p-4 rounded-lg">
            <div className="text-2xl font-bold">{totalProducts}</div>
            <div className="text-sm text-gray-600">Total Products</div>
          </div>
          <div className="bg-green-50 p-4 rounded-lg">
            <div className="text-2xl font-bold">{productsWithImage}</div>
            <div className="text-sm text-gray-600">With Images</div>
          </div>
          <div className="bg-red-50 p-4 rounded-lg">
            <div className="text-2xl font-bold">{productsWithoutImages}</div>
            <div className="text-sm text-gray-600">No Images</div>
          </div>
        </div>
      </div>

      {/* Search Form */}
      <div className="bg-white rounded-lg shadow overflow-hidden mb-6">
        <form className="p-4 border-b">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                <svg className="w-4 h-4 text-gray-500" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 20 20">
                  <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="m19 19-4-4m0-7A7 7 0 1 1 1 8a7 7 0 0 1 14 0Z"/>
                </svg>
              </div>
              <input
                type="text"
                name="query"
                placeholder="Search products by name or SKU..."
                defaultValue={query}
                className="block w-full p-2 pl-10 text-sm text-gray-900 border border-gray-300 rounded-lg bg-gray-50 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition"
            >
              Search
            </button>
            {query && (
              <a
                href="/(admin)/admin-products/images"
                className="px-4 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300 transition"
              >
                Clear
              </a>
            )}
          </div>
        </form>
      </div>

      {/* Products with Images */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Product</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Store</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">SKU</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Image Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {products && products.length > 0 ? (
                products.map((product: ProductWithStore) => {
                  const hasImage = !!product.image_url;

                  let statusText = "No Image";
                  let statusColor = "bg-red-100 text-red-800";

                  if (hasImage) {
                    statusText = "Has Image";
                    statusColor = "bg-green-100 text-green-800";
                  }

                  return (
                    <tr key={product.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">{product.name}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {product.stores?.name || "Unknown Store"}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {product.sku || "-"}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${statusColor}`}>
                          {statusText}
                        </span>
                        <div className="flex items-center space-x-2 mt-1">
                          {hasImage ? (
                            <div className="flex items-center text-green-600">
                              <Eye className="h-4 w-4 mr-1" />
                              <span className="text-xs">Image</span>
                            </div>
                          ) : (
                            <div className="flex items-center text-gray-400">
                              <EyeOff className="h-4 w-4 mr-1" />
                              <span className="text-xs">No Image</span>
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        <Link
                          href={`/(admin)/admin-products/edit/${product.id}`}
                          className="text-blue-600 hover:text-blue-900 flex items-center"
                        >
                          <Upload className="mr-1 h-4 w-4" />
                          Edit
                        </Link>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} className="px-6 py-4 text-center text-sm text-gray-500">
                    No products found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}