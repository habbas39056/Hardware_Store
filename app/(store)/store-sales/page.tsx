import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import SalesTerminal from "./client";
import { ShoppingCart } from "lucide-react";

export default async function StoreSalesPage() {
  const supabase = await createClient();

  // 1. Verify User
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // 2. Get User's Store ID
  const { data: profile } = await supabase
    .from("profiles")
    .select("store_id")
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

  // 3. Fetch Products
  const { data: products } = await supabase
    .from("products")
    .select("id, name, selling_price, current_stock, store_id")
    .eq("store_id", profile.store_id)
    .order("name");

  return (
    <div className="h-screen flex flex-col bg-gray-50 overflow-hidden">
      {/* Header Section */}
      <div className="px-8 py-6 bg-white border-b-2 border-gray-200 shrink-0 flex items-center gap-4 shadow-sm z-10">
        <div className="bg-black p-3 rounded-lg">
          <ShoppingCart className="w-8 h-8 text-white" strokeWidth={3} />
        </div>
        <div>
          <h1 className="text-4xl font-black text-black uppercase tracking-tighter leading-none">
            Point of Sale
          </h1>
          <p className="text-sm font-extrabold text-gray-400 uppercase tracking-widest mt-1">
            New Transaction Terminal
          </p>
        </div>
      </div>

      {/* Main Terminal Area */}
      <div className="flex-1 overflow-hidden p-6 relative">
        <SalesTerminal products={products || []} storeId={profile.store_id} />
      </div>
    </div>
  );
}
