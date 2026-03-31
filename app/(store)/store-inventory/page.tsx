import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { Product } from "@/types/supabase";
import { Button } from "@/components/ui/button";
import { Plus, AlertCircle } from "lucide-react";
import Link from "next/link";
import InventoryList from "@/src/components/products/InventoryList";

export default async function InventoryPage() {
  // 1. Initialize Supabase Client (Server-side)
  const supabase = await createClient();

  // 2. Check Authentication
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // 3. Get User's Profile to find their Store ID
  const { data: profile } = await supabase
    .from("profiles")
    .select("store_id")
    .eq("id", user.id)
    .single();

  // 4. Handle Case: User has no store assigned
  if (!profile?.store_id) {
    return (
      <div className="p-12 text-center min-h-screen bg-gray-50 flex flex-col justify-center items-center">
        <AlertCircle className="h-12 w-12 text-red-600 mb-4" />
        <h2 className="text-3xl font-black text-red-600 uppercase mb-2">
          Access Denied
        </h2>
        <p className="text-xl font-bold text-gray-500">
          You are not assigned to a store. Please contact an administrator.
        </p>
      </div>
    );
  }

  // 5. Fetch Products (Filtered by Store ID)
  const { data: rawProducts, error } = await supabase
    .from("products")
    .select("*")
    .eq("store_id", profile.store_id) // <--- CRITICAL SECURITY FILTER
    .order("created_at", { ascending: false });

  // 6. Handle Database Errors
  if (error) {
    return (
      <div className="p-8 max-w-7xl mx-auto min-h-screen bg-gray-50">
        <div className="bg-red-50 border-2 border-red-500 rounded-xl p-6 shadow-md">
          <div className="flex items-center gap-4">
            <AlertCircle className="h-8 w-8 text-red-600" strokeWidth={2.5} />
            <div>
              <h3 className="text-lg font-black text-red-900 uppercase">
                Error loading inventory
              </h3>
              <div className="mt-1 text-base font-bold text-red-800">
                {error.message}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const products = (rawProducts || []) as Product[];

  // 7. Calculate Stats for the Dashboard
  const productsWithImages = products.filter((p) => {
    // Check main image_url or nested image URLs in specifications
    if (p.image_url) return true;

    try {
      const specs =
        typeof p.specifications === "string"
          ? JSON.parse(p.specifications)
          : p.specifications;

      // Check for various image URL fields that could exist in specifications
      return !!(
        specs?.front_image_url ||
        specs?.back_image_url ||
        specs?.shiny_finish_image_url ||
        specs?.textured_finish_image_url ||
        specs?.image_url
      );
    } catch (e) {
      return false;
    }
  }).length;

  const productsWithoutImages = products.length - productsWithImages;

  // 8. Render UI
  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto min-h-screen bg-gray-50 uppercase">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 md:mb-10 border-b-2 border-gray-200 pb-4 md:pb-6 gap-6">
        <div>
          <h1 className="text-3xl md:text-5xl font-black text-black uppercase tracking-tighter">
            MY INVENTORY
          </h1>
          <p className="text-black font-bold mt-1 md:mt-2 text-sm md:text-lg">
            Manage your store stock and details.
          </p>
        </div>
        
        <Button
          asChild
          className="w-full md:w-auto bg-blue-600 hover:bg-blue-700 text-white font-black uppercase tracking-wide px-6 md:px-8 py-4 md:py-6 rounded-xl shadow-lg transition-all active:scale-95 text-base md:text-lg"
        >
          <Link href="/store-inventory/add">
            <Plus className="mr-2 h-5 w-5 md:h-6 md:w-6" strokeWidth={3} />
            ADD PRODUCT
          </Link>
        </Button>
      </div>

      {/* Inventory List (Client Component) */}
      <InventoryList initialProducts={products} />

      {/* Summary / Stats Section */}
      <div className="mt-8 md:mt-12 bg-black rounded-2xl shadow-2xl p-4 md:p-8 text-white">
        <h2 className="text-xl md:text-2xl font-black uppercase tracking-tight mb-4 md:mb-6 border-b border-gray-800 pb-2 md:pb-4">
          Inventory Overview
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
          {/* Total Products Card */}
          <div className="bg-gray-900 p-4 md:p-6 rounded-xl border border-gray-800">
            <div className="text-2xl md:text-4xl font-black text-blue-400">
              {products.length}
            </div>
            <div className="text-xs md:text-sm font-bold text-white uppercase tracking-wider mt-1">
              Total Products
            </div>
          </div>

          {/* With Images Card */}
          <div className="bg-gray-900 p-4 md:p-6 rounded-xl border border-gray-800">
            <div className="text-2xl md:text-4xl font-black text-green-400">
              {productsWithImages}
            </div>
            <div className="text-xs md:text-sm font-bold text-white uppercase tracking-wider mt-1">
              With Images
            </div>
          </div>

          {/* Missing Images Card */}
          <div className="bg-gray-900 p-4 md:p-6 rounded-xl border border-gray-800">
            <div className="text-2xl md:text-4xl font-black text-red-400">
              {productsWithoutImages}
            </div>
            <div className="text-xs md:text-sm font-bold text-white uppercase tracking-wider mt-1">
              Missing Images
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}