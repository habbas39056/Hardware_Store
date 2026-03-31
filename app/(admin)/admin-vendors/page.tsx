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
    <div className="p-4 md:p-8 max-w-7xl mx-auto">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-6 md:mb-8 gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-black text-slate-900 uppercase tracking-tighter leading-none">
            Vendors
          </h1>
          <p className="text-slate-500 mt-2 font-bold uppercase text-[10px] tracking-widest">
            Manage your vendor relationships
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto">
          <Button
            asChild
            className="bg-black hover:bg-slate-800 text-white px-6 py-3 md:py-4 rounded-xl font-black uppercase tracking-widest flex-1 sm:flex-none text-xs"
          >
            <Link href="/admin-vendors/create">Add New Vendor</Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="border-2 border-black text-black px-6 py-3 md:py-4 rounded-xl font-black uppercase tracking-widest flex-1 sm:flex-none text-xs hover:bg-slate-50"
          >
            <Link href="/admin-dashboard">Back to Admin</Link>
          </Button>
        </div>
      </div>

      <div className="mb-6 md:mb-8">
        <SearchVendors query={query} />
      </div>

      <AdminVendorsTable query={query} />
    </div>
  );
}
