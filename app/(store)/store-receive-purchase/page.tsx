import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { PurchaseOrder, PurchaseOrderItem } from "@/types/supabase";
import Link from "next/link";
import {
  Package,
  PackageCheck,
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  User,
  Store,
  Calendar,
  Eye,
  Edit,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  getPendingPOsForGRN,
  getGRNsForStore,
} from "@/app/actions/grn-actions";
import NewReceivePurchaseForm from "@/components/grn/NewReceivePurchaseForm";

// Define interfaces to match the query result
interface PurchaseOrderItemWithImages extends PurchaseOrderItem {
  image_url?: string | null;
}

interface PurchaseOrderWithItems extends PurchaseOrder {
  purchase_order_items: PurchaseOrderItemWithImages[];
  profiles: {
    full_name: string | null;
  } | null;
}

export default async function StoreReceivePurchasePage() {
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

  // 2. Fetch POs that can be received
  const result = await getPendingPOsForGRN();

  if (!result.success) {
    return (
      <div className="p-6 max-w-7xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle className="text-red-600">
              Error Loading Purchase Orders
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p>{result.error}</p>
            <Button asChild className="mt-4">
              <Link href="/store/receive-purchase">Retry</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const purchaseOrders: PurchaseOrderWithItems[] = result.purchaseOrders || [];

  // Fetch recent GRNs for display in the "Recent Goods Received Notes" section
  const grnsResult = await getGRNsForStore(false);
  const grns = grnsResult.success && grnsResult.grns ? grnsResult.grns : [];

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold text-black">
            Receive Purchase Orders
          </h1>
          <p className="text-black mt-1">
            Select a purchase order to receive goods and create a GRN
          </p>
        </div>
      </div>

      {/* Active POs for receiving */}
      <div className="mb-8">
        <h2 className="text-2xl font-semibold text-black mb-4 flex items-center gap-2">
          <Package className="h-6 w-6" />
          Available Purchase Orders
        </h2>

        {purchaseOrders.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Package className="mx-auto h-12 w-12 text-black mb-4" />
              <h3 className="text-xl font-semibold mb-2 text-black">
                No Pending Orders
              </h3>
              <p className="text-black mb-4">
                There are no purchase orders available for receiving at this
                time.
              </p>
              <Button className="text-black" asChild>
                <Link href="/store/po">View All Purchase Orders</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {purchaseOrders.map((po) => (
              <Card key={po.id} className="hover:shadow-md transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex justify-between items-start">
                    <CardTitle className="text-lg text-black">
                      PO: {po.po_number || po.id.slice(0, 8)}
                    </CardTitle>
                    <Badge
                      className="text-black"
                      variant={
                        po.status === "admin_reviewed"
                          ? "default"
                          : po.status === "shipped"
                          ? "secondary"
                          : po.status === "partial_received"
                          ? "outline"
                          : po.status === "completed"
                          ? "secondary"
                          : "outline"
                      }
                    >
                      {po.status.replace("_", " ").toUpperCase()}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-black">
                    <Calendar className="h-4 w-4" />
                    {new Date(po.created_at).toLocaleDateString()}
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-black">Items:</span>
                      <span className="text-sm font-medium">
                        {po.purchase_order_items?.length || 0}
                      </span>
                    </div>

                    {po.admin_note && (
                      <div className="mt-3 p-2 bg-muted rounded-md text-sm text-black">
                        <p className="font-medium">Admin Note:</p>
                        <p>{po.admin_note}</p>
                      </div>
                    )}

                    <div className="flex gap-2 pt-2">
                      <Button asChild size="sm" className="flex-1">
                        <Link
                          href={`/store-receive-purchase/${po.id}`}
                          className="text-black"
                        >
                          <PackageCheck className="mr-2 h-4 w-4 text-black" />
                          Receive
                        </Link>
                      </Button>
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/pos/${po.id}`}>
                          <Eye className="mr-2 h-4 w-4 text-black" />
                          View
                        </Link>
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Recent GRNs */}
      <div>
        <h2 className="text-2xl font-semibold text-black mb-4 flex items-center gap-2">
          <PackageCheck className="h-6 w-6" />
          Recent Goods Received Notes
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {grns.length === 0 ? (
            <Card className="col-span-full">
              <CardContent className="py-8 text-center text-black">
                <PackageCheck className="mx-auto h-12 w-12 text-black mb-4" />
                <p className="text-black">
                  No GRNs created yet. Start by receiving a purchase order
                  above.
                </p>
              </CardContent>
            </Card>
          ) : (
            grns.map((grn) => (
              <Card key={grn.id} className="hover:shadow-md transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex justify-between items-start">
                    <CardTitle className="text-lg text-black">
                      GRN: {grn.rp_number.slice(0, 8)}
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
                        {grn.purchase_orders?.id?.slice(0, 8) || "N/A"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-black">Items:</span>
                      <span className="text-sm font-medium text-black">
                        {grn.grn_items?.length || 0}
                      </span>
                    </div>
                    {grn.notes && (
                      <div className="mt-2 p-2 bg-muted rounded-md text-sm">
                        <p className="font-medium text-black">Notes:</p>
                        <p className="truncate text-black" title={grn.notes}>
                          {grn.notes}
                        </p>
                      </div>
                    )}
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
      </div>
    </div>
  );
}
