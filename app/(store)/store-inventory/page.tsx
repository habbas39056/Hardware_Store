import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import Image from "next/image";
import { Plus } from "lucide-react";

export default async function InventoryPage() {
  const supabase = await createClient();

  // 1. Get User's Store ID
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("store_id")
    .eq("id", user?.id)
    .single();

  // 2. Fetch Products for this Store
  const { data: products } = await supabase
    .from("products")
    .select("*")
    .eq("store_id", profile?.store_id)
    .order("created_at", { ascending: false });

  return (
    <div className="p-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold">My Inventory</h1>
        <Link
          href="/store-inventory/add"
          className="bg-blue-600 text-white px-4 py-2 rounded flex items-center gap-2 hover:bg-blue-700"
        >
          <Plus size={20} /> Add Product
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-6">
        {products?.map((product) => (
          <div
            key={product.id}
            className="bg-white rounded-lg shadow overflow-hidden group"
          >
            {/* Image Area */}
            <div className="relative h-48 w-full bg-gray-100">
              {product.image_url ? (
                <Image
                  src={product.image_url}
                  alt={product.name}
                  fill
                  className="object-cover"
                />
              ) : (
                <div className="flex items-center justify-center h-full text-gray-400">
                  No Image
                </div>
              )}
            </div>

            {/* Details */}
            <div className="p-4">
              <h3 className="font-bold text-lg truncate">{product.name}</h3>
              <div className="flex justify-between items-center mt-2">
                <span className="text-gray-600">
                  Stock: {product.current_stock}
                </span>
                <span className="font-bold text-green-600">
                  ${product.selling_price}
                </span>
              </div>
            </div>
          </div>
        ))}

        {products?.length === 0 && (
          <div className="col-span-full text-center py-12 text-gray-500">
            No products found. Click "Add Product" to start.
          </div>
        )}
      </div>
    </div>
  );
}
