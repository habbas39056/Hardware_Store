import { Suspense } from "react";
import { getCustomers } from "@/app/actions/customer-actions";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { SearchCustomers } from "./search-form";
import { CustomersTable } from "./customers-table";
import { Customer } from "@/types/supabase";

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<{
    query?: string;
  }>;
}) {
  const resolvedSearchParams = await searchParams;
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
  const query = resolvedSearchParams.query ?? "";

  let customers: Customer[] = [];
  try {
    customers = await getCustomers(storeId);

    if (query) {
      // Filter customers based on search query
      customers = customers.filter(customer =>
        customer.name.toLowerCase().includes(query.toLowerCase()) ||
        (customer.email && customer.email.toLowerCase().includes(query.toLowerCase())) ||
        (customer.phone && customer.phone.includes(query))
      );
    }
  } catch (error) {
    console.error("Error fetching customers:", error);
  }

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
          <h1 className="text-4xl font-black text-slate-900 uppercase tracking-tighter leading-none">
            Customers
          </h1>
          <p className="text-slate-600 mt-2">Manage your customer relationships</p>
        </div>
        <Button asChild className="bg-slate-900 hover:bg-slate-800 text-white px-6 py-3 rounded-xl font-bold uppercase tracking-wide">
          <Link href="/customers/create">Add New Customer</Link>
        </Button>
      </div>

      <div className="bg-white rounded-3xl border-2 border-slate-100 p-6 shadow-sm">
        <SearchCustomers query={query} />

        <Suspense fallback={
          <div className="flex justify-center items-center py-10">
            <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          </div>
        }>
          <CustomersTable customers={customers} />
        </Suspense>
      </div>
    </div>
  );
}