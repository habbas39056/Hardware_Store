import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { CreateCustomerForm } from "./create-form";

export default async function CreateCustomerPage() {
  const supabase = await createClient();

  // Verify user is authenticated
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  // Get user's store ID
  const { data: profile } = await supabase
    .from("profiles")
    .select("store_id")
    .eq("id", user.id)
    .single();

  if (!profile?.store_id) {
    redirect("/login"); // Or handle this case appropriately
  }

  const storeId = profile.store_id;

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-4xl font-black text-slate-900 uppercase tracking-tighter leading-none">
          Create New Customer
        </h1>
        <p className="text-slate-600 mt-2">Add a new customer to your store</p>
      </div>

      <div className="bg-white rounded-3xl border-2 border-slate-100 p-6 shadow-sm">
        <CreateCustomerForm storeId={storeId} />
      </div>
    </div>
  );
}