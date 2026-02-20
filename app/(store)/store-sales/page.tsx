import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import EnhancedSizeModalClient from "@/src/components/products/EnhancedSizeModalClient";
import { ShoppingCart } from "lucide-react";

export default async function StoreSalesPage() {
  const supabase = await createClient();

  // 1. Verify User
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // 2. Get User's Profile and Role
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

  // 3. Fetch Stores for admin (if admin, they can select which store to create sales for)
  let stores: any[] = [];
  if (profile?.role === 'admin') {
    const { data: storesData, error: storesError } = await supabase
      .from("stores")
      .select("id, name")
      .order("name");

    if (storesError) {
      console.error("Error fetching stores:", storesError);
    } else {
      stores = storesData || [];
    }
  }

  // 4. Fetch Products - Both store users and admins assigned to a store see only their store's products
  let productsQuery = supabase
    .from("products")
    .select(`
      id,
      name,
      sku,
      cost_price,
      selling_price,
      current_stock,
      image_url,
      product_type,
      company,
      company_code,
      code,
      category,
      warehouse,
      specifications,
      created_at,
      store_id
    `)
    .order("name");

  // Both store users and admins assigned to a store can only see their store's products
  if (profile?.store_id) {
    productsQuery = productsQuery.eq("store_id", profile.store_id);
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

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-gray-50 lg:overflow-hidden">
      {/* Header Section */}
      <div className="px-8 py-6 bg-white border-b-2 border-gray-200 shrink-0 flex items-center gap-4 shadow-sm z-10">
        <div className="bg-black p-3 rounded-lg">
          <ShoppingCart className="w-8 h-8 text-white" strokeWidth={3} />
        </div>
        <div>
          <h1 className="text-4xl font-black text-black uppercase tracking-tighter leading-none">
            Point of Sale
          </h1>
          <p className="text-sm font-extrabold text-black uppercase tracking-widest mt-1">
            New Transaction Terminal
          </p>
        </div>
      </div>

      {/* Main Terminal Area */}
      <div className="flex-1 lg:overflow-hidden p-4 sm:p-6 relative min-h-[calc(100vh-200px)]">
        <EnhancedSizeModalClient
          products={products || []}
          storeId={profile?.store_id}
          stores={stores}
        />
      </div>
    </div>
  );
}