import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import SalesTerminal from "./client";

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
    return <div className="p-10">Error: You are not assigned to a store.</div>;
  }

  // 3. Fetch Products (✅ FIXED: Added store_id to the list)
  const { data: products } = await supabase
    .from("products")
    .select("id, name, selling_price, current_stock, store_id") // 👈 Added store_id here
    .eq("store_id", profile.store_id)
    .order("name");

  return (
    <div className="p-6 h-screen overflow-hidden">
      <h1 className="text-2xl font-bold mb-6">New Sale</h1>
      <SalesTerminal products={products || []} storeId={profile.store_id} />
    </div>
  );
}
