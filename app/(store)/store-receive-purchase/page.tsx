import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { getGRNsForStore } from "@/app/actions/grn-actions";
import NewReceivePurchaseForm from "@/components/grn/NewReceivePurchaseForm";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PackageCheck, Calendar, Eye } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import SearchBar from "./SearchBar";

export default async function StoreReceivePurchasePage(props: { searchParams?: Promise<{ [key: string]: string | string[] | undefined }> }) {
  // Try to await searchParams to be safe in newer Next.js versions
  const searchParams = typeof props.searchParams?.then === 'function' ? await props.searchParams : (props.searchParams as any);
  const searchString = typeof searchParams?.search === 'string' ? searchParams.search : '';
  const supabase = await createClient();

  // 1. Auth Check
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, store_id")
    .eq("id", user.id)
    .single();

  if (!profile || (profile.role !== "store_user" && profile.role !== "admin")) {
    redirect("/");
  }

  // Fetch recent GRNs for display (Store Only)
  const grnsResult = await getGRNsForStore(false, 'store_only');
  let grns = grnsResult.success && grnsResult.grns ? grnsResult.grns : [];

  const searchQuery = searchString.toLowerCase();
  if (searchQuery) {
    grns = grns.filter((grn: any) =>
      grn.rp_number?.toLowerCase().includes(searchQuery) ||
      grn.driver_name?.toLowerCase().includes(searchQuery) ||
      grn.vehicle_number?.toLowerCase().includes(searchQuery)
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-8">

      {/* 1. New GRN Creation Form (Item Centric) */}
      <section>
        <NewReceivePurchaseForm />
      </section>

      {/* 2. Recent GRNs History */}
      <section>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
          <h2 className="text-2xl font-semibold text-black flex items-center gap-2">
            <PackageCheck className="h-6 w-6" />
            Recent Goods Received Notes
          </h2>
          <SearchBar />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {grns.length === 0 ? (
            <Card className="col-span-full">
              <CardContent className="py-8 text-center text-black">
                <PackageCheck className="mx-auto h-12 w-12 text-black mb-4" />
                <p className="text-black">
                  No GRNs created yet. Start by receiving items above.
                </p>
              </CardContent>
            </Card>
          ) : (
            grns.map((grn) => (
              <Card key={grn.id} className="hover:shadow-md transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex justify-between items-start">
                    <CardTitle className="text-lg text-black">
                      GRN: {grn.rp_number.slice(0, 15)}...
                    </CardTitle>
                    <Badge
                      className="text-black"
                      variant={
                        grn.status === "received"
                          ? "default"
                          : grn.status === "partial"
                            ? "secondary"
                            : grn.status === "completed"
                              ? "default"
                              : "outline"
                      }
                    >
                      {grn.status.replace("_", " ").toUpperCase()}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-black">
                    <Calendar className="h-4 w-4" />
                    {new Date(
                      grn.received_date || grn.received_at || grn.created_at
                    ).toLocaleDateString()}
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-black">PO ID:</span>
                      <span className="text-sm font-medium text-black">
                        {grn.purchase_orders?.id?.slice(0, 8) || "Mixed/N/A"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-black">Items:</span>
                      <span className="text-sm font-medium text-black">
                        {grn.grn_items?.length || 0}
                      </span>
                    </div>
                    <div className="flex gap-2 pt-2">
                      <Button asChild size="sm" className="flex-1 text-black">
                        <Link href={`/store-grn/${grn.id}`}>
                          <Eye className="mr-2 h-4 w-4" />
                          View Details
                        </Link>
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
