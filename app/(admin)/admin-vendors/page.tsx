import { Suspense } from "react";
import { getVendors } from "@/app/actions/admin-vendor-actions";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { SearchVendors } from "./search-form";
import { AdminVendorsTable } from "./vendors-table";

export default async function AdminVendorsPage({
  searchParams,
}: {
  searchParams: Promise<{ query?: string }>;
}) {
  const resolvedSearchParams = await searchParams;
  const supabase = await createClient();

  // Verify user is authenticated and is admin
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  // Get user's profile to check role
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, store_id")
    .eq("id", user.id)
    .single();

  if (profileError || !profile || profile.role !== "admin") {
    redirect("/store-dashboard"); // Redirect non-admins to store dashboard
  }

  const query = resolvedSearchParams.query || "";

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
          <h1 className="text-4xl font-black text-slate-900 uppercase tracking-tighter leading-none">
            Vendors
          </h1>
          <p className="text-slate-600 mt-2">
            Manage your vendor relationships
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
          <Button
            asChild
            className="bg-slate-900 hover:bg-slate-800 text-white px-6 py-3 rounded-xl font-bold uppercase tracking-wide flex-1"
          >
            <Link href="/admin-vendors/create">Add New Vendor</Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="border-2 border-slate-900 text-white-900 px-6 py-3 rounded-xl font-bold uppercase tracking-wide flex-1"
          >
            <Link href="/admin-dashboard">Back to Admin</Link>
          </Button>
        </div>
      </div>

      <div className="mb-6">
        <SearchVendors query={query} />
      </div>

      <AdminVendorsTable query={query} />
    </div>
  );
}
