"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getGRNById } from "@/app/actions/grn-actions";
import {
  Calendar,
  User,
  Truck,
  Package,
  Eye,
  ArrowLeft,
  FileText,
  Image as ImageIcon,
  Download,
  RotateCcw,
} from "lucide-react";
import Link from "next/link";
import DownloadReceiptButton from "@/components/DownloadReceiptButton";

export default function StoreGRNDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [grn, setGrn] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchGRN = async () => {
      try {
        setLoading(true);
        const result = await getGRNById(id);

        if (result.success && result.grn) {
          setGrn(result.grn);
        } else {
          setError(result.error || "Failed to load GRN");
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load GRN");
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      fetchGRN();
    }
  }, [id]);

  if (loading) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <Card>
          <CardContent className="py-12 text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto mb-4"></div>
            <p className="text-black">Loading GRN details...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error || !grn) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle className="text-red-600">Error Loading GRN</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-black mb-4">{error || "GRN not found"}</p>
            <Button className="text-black" asChild>
              <Link href="/store-receive-purchase">
                Back to Receive Purchase
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <div>
          <Button variant="outline" asChild className="mb-4">
            <Link href="/store-receive-purchase">
              <ArrowLeft className="mr-2 h-4 w-4 text-black" />
              Back to Receive Purchase
            </Link>
          </Button>
          <h1 className="text-3xl font-bold text-black">GRN Details</h1>
          <p className="text-black mt-1">View details of Goods Received Note</p>
        </div>
      </div>

      <Card className="mb-6">
        <CardHeader className="border-b">
          <div className="flex justify-between items-start">
            <div>
              <div className="flex items-center gap-3">
                <CardTitle className="text-2xl text-black">
                  GRN: {grn.rp_number}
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
              <div className="flex items-center gap-6 mt-3 text-black">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  <span>
                    Received:{" "}
                    {new Date(
                      grn.received_date || grn.received_at
                    ).toLocaleDateString()}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4" />
                  <span>By: {grn.profiles?.full_name || "Unknown"}</span>
                </div>
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  <span>
                    PO: {grn.purchase_orders?.id?.slice(0, 8) || "N/A"}
                  </span>
                </div>
              </div>
            </div>
            <div className="text-right">
              <div className="flex flex-col items-end gap-2">
                <div className="flex items-center gap-4">
                  <DownloadReceiptButton id={grn.id} type="grn">
                    <button className="px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg text-gray-700 font-medium flex items-center gap-2">
                      <Download className="h-4 w-4" />
                      Download Receipt
                    </button>
                  </DownloadReceiptButton>
                  <div className="flex items-center gap-2">
                    <Truck className="h-4 w-4 text-black" />
                    <span className="text-black">
                      {grn.vehicle_number || "N/A"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4 text-black" />
                    <span className="text-black">{grn.driver_name || "N/A"}</span>
                  </div>
                </div>
                <p className="text-sm text-black mt-2">
                  Created: {new Date(grn.created_at).toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-6">
          {grn.notes && (
            <div className="mb-6 p-4 bg-muted rounded-md">
              <h3 className="font-medium text-black mb-2 flex items-center gap-2">
                <FileText className="h-4 w-4" />
                Notes
              </h3>
              <p className="text-black">{grn.notes}</p>
            </div>
          )}

          {/* Delivery Images */}
          {(grn.driver_image_url || grn.vehicle_image_url) && (
            <div className="mb-6">
              <h3 className="text-lg font-medium text-black mb-3 flex items-center gap-2">
                <ImageIcon className="h-5 w-5" />
                Delivery Images
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {grn.driver_image_url && (
                  <div className="border rounded-lg overflow-hidden">
                    <div className="p-2 bg-muted text-sm font-medium text-black capitalize">
                      Driver Image
                    </div>
                    <img
                      src={grn.driver_image_url}
                      alt="Driver image"
                      className="w-full h-48 object-contain bg-white"
                    />
                  </div>
                )}
                {grn.vehicle_image_url && (
                  <div className="border rounded-lg overflow-hidden">
                    <div className="p-2 bg-muted text-sm font-medium text-black capitalize">
                      Vehicle Image
                    </div>
                    <img
                      src={grn.vehicle_image_url}
                      alt="Vehicle image"
                      className="w-full h-48 object-contain bg-white"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Items Section */}
          <div>
            <h3 className="text-lg font-medium text-black mb-3 flex items-center gap-2">
              <Package className="h-5 w-5" />
              Received Items ({grn.grn_items?.length || 0})
            </h3>

            <div className="border rounded-lg overflow-hidden">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-black uppercase tracking-wider">
                      Product
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-black uppercase tracking-wider">
                      Ordered Qty
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-black uppercase tracking-wider">
                      Received Qty
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-black uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-black uppercase tracking-wider">
                      Type
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-black uppercase tracking-wider">
                      Split Details
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {grn.grn_items && grn.grn_items.length > 0 ? (
                    grn.grn_items.map((item: any) => {
                      const isShortage =
                        item.ordered_qty > 0 &&
                        item.received_qty < item.ordered_qty;
                      const isExcess =
                        item.ordered_qty > 0 &&
                        item.received_qty > item.ordered_qty;

                      return (
                        <tr
                          key={item.id}
                          className={item.is_extra ? "bg-blue-50" : ""}
                        >
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="text-sm font-medium text-black">
                              {item.product_name}
                            </div>
                            {item.notes && (
                              <div className="text-xs text-black italic">
                                {item.notes}
                              </div>
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-black">
                            {item.ordered_qty}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                            {item.received_qty}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm">
                            {isShortage && (
                              <span className="inline-flex items-center gap-1 text-red-600">
                                <span>
                                  Short by{" "}
                                  {item.ordered_qty - item.received_qty}
                                </span>
                              </span>
                            )}
                            {isExcess && (
                              <span className="inline-flex items-center gap-1 text-yellow-600">
                                <span>
                                  Excess by{" "}
                                  {item.received_qty - item.ordered_qty}
                                </span>
                              </span>
                            )}
                            {!isShortage &&
                              !isExcess &&
                              item.ordered_qty > 0 && (
                                <span className="inline-flex items-center gap-1 text-green-600">
                                  <span>Exact Match</span>
                                </span>
                              )}
                            {item.is_extra && (
                              <span className="inline-flex items-center gap-1 text-blue-600">
                                <span>Extra Item</span>
                              </span>
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap ">
                            <Badge
                              className="text-black"
                              variant={item.is_extra ? "secondary" : "outline"}
                            >
                              {item.is_extra ? "Extra" : "Original"}
                            </Badge>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-black">
                            {item.is_split && item.split_locations ? (
                              <div>
                                <div className="font-medium">Split Warehouses:</div>
                                {item.split_locations.map((loc: any, idx: number) => (
                                  <div key={idx} className="text-xs">
                                    {loc.warehouse_name || loc.location}: {loc.qty}
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <span className="text-gray-500">Not split</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-6 py-4 text-center text-sm text-black"
                      >
                        No items recorded for this GRN.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Return Details Section */}
      <Card className="mt-6">
        <CardHeader className="border-b">
          <div className="flex items-center gap-2">
            <RotateCcw className="h-5 w-5" />
            <CardTitle className="text-2xl text-black">Return Details</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="pt-6">
          <ReturnDetailsSection grnId={id} />
        </CardContent>
      </Card>
    </div>
  );
}

// Component to display return details
function ReturnDetailsSection({ grnId }: { grnId: string }) {
  const [returns, setReturns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchReturns = async () => {
      try {
        setLoading(true);
        
        // Import the supabase client
        const { createClient } = await import("@/lib/supabase/client");
        const supabase = createClient();
        
        const {
          data: { user },
        } = await supabase.auth.getUser();
        
        if (!user) {
          setError("Not authenticated");
          return;
        }

        const { data: profile } = await supabase
          .from("profiles")
          .select("store_id")
          .eq("id", user.id)
          .single();

        if (!profile) {
          setError("Profile not found");
          return;
        }

        // First get the GRN to verify it belongs to the user's store
        const { data: grnData, error: grnError } = await supabase
          .from("grns")
          .select("store_id")
          .eq("id", grnId)
          .single();

        if (grnError) {
          setError("Error fetching GRN data: " + grnError.message);
          return;
        }

        if (!grnData || grnData.store_id !== profile.store_id) {
          setError("Access denied or GRN not found");
          return;
        }

        // Fetch returns for this GRN
        const { data, error: returnError } = await supabase
          .from("purchase_returns")
          .select(`
            id, total_return_amount, return_reason, return_notes, status, created_at, updated_at,
            purchase_return_items (
              id, product_name, quantity_returned, unit_cost, item_return_amount
            )
          `)
          .eq("grn_id", grnId)
          .order("created_at", { ascending: false });

        if (returnError) {
          setError("Error fetching returns: " + returnError.message);
          return;
        }

        setReturns(data || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load returns");
      } finally {
        setLoading(false);
      }
    };

    if (grnId) {
      fetchReturns();
    }
  }, [grnId]);

  if (loading) {
    return (
      <div className="py-4 text-center">
        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-gray-900 mx-auto"></div>
        <p className="text-black mt-2">Loading return details...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-4 text-center">
        <p className="text-red-600 text-black">Error loading return details: {error}</p>
      </div>
    );
  }

  if (returns.length === 0) {
    return (
      <div className="py-4 text-center">
        <p className="text-black">No returns recorded for this GRN.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {returns.map((returnRecord) => (
        <div key={returnRecord.id} className="border rounded-lg p-4 bg-gray-50">
          <div className="flex justify-between items-start mb-3">
            <div>
              <h4 className="font-medium text-black">Return #{returnRecord.id.substring(0, 8)}</h4>
              <p className="text-sm text-black">
                Reason: {returnRecord.return_reason} | Date:{" "}
                {new Date(returnRecord.created_at).toLocaleDateString()}
              </p>
            </div>
            <Badge variant="outline" className="text-black">
              {returnRecord.status}
            </Badge>
          </div>
          
          {returnRecord.return_notes && (
            <div className="mb-3 p-2 bg-white rounded text-sm text-black">
              <span className="font-medium">Notes:</span> {returnRecord.return_notes}
            </div>
          )}
          
          <div className="text-sm text-black">
            <span className="font-medium">Total Return Amount:</span> Rs {returnRecord.total_return_amount}
          </div>
          
          {/* Returned Items */}
          {returnRecord.purchase_return_items && returnRecord.purchase_return_items.length > 0 && (
            <div className="mt-3">
              <h5 className="font-medium text-black mb-2">Returned Items:</h5>
              <div className="border rounded overflow-hidden">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-100">
                    <tr>
                      <th className="px-3 py-2 text-left text-xs font-medium text-black uppercase">Product</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-black uppercase">Qty</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-black uppercase">Unit Cost</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-black uppercase">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {returnRecord.purchase_return_items.map((item: any) => (
                      <tr key={item.id}>
                        <td className="px-3 py-2 text-sm text-black">{item.product_name}</td>
                        <td className="px-3 py-2 text-sm text-black">{item.quantity_returned}</td>
                        <td className="px-3 py-2 text-sm text-black">Rs {item.unit_cost}</td>
                        <td className="px-3 py-2 text-sm text-black">Rs {item.item_return_amount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
