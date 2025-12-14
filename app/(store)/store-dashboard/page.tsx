import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export default async function StoreDashboard() {
  const supabase = await createClient();

  // 1. Verify User
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // 2. Get User's Assigned Store
  const { data: profile } = await supabase
    .from("profiles")
    .select("*, stores(name, location)")
    .eq("id", user.id)
    .single();

  if (!profile?.store_id) {
    return (
      <div className="p-10 text-red-600 bg-red-50 border border-red-200 rounded">
        <h2 className="text-xl font-bold">No Store Assigned</h2>
        <p>
          Please contact your Administrator to assign you to a store location.
        </p>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-3xl font-bold text-gray-900 mb-2">
        {/* @ts-ignore - Bypass TS join type check */}
        {profile.stores?.name}
      </h1>
      <p className="text-gray-500 mb-8">
        {/* @ts-ignore */}
        Location: {profile.stores?.location}
      </p>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Card 1: Inventory Status */}
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <h3 className="text-gray-500 text-sm font-medium uppercase">
            Current Stock
          </h3>
          <p className="text-3xl font-bold text-gray-900 mt-2">-- Items</p>
        </div>

        {/* Card 2: Sales Today */}
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <h3 className="text-gray-500 text-sm font-medium uppercase">
            Sales Today
          </h3>
          <p className="text-3xl font-bold text-green-600 mt-2">$0.00</p>
        </div>

        {/* Card 3: Pending Requests */}
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <h3 className="text-gray-500 text-sm font-medium uppercase">
            Pending POs
          </h3>
          <p className="text-3xl font-bold text-indigo-600 mt-2">0</p>
        </div>
      </div>
    </div>
  );
}
