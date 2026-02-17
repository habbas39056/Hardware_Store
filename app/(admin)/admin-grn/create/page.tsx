import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import AdminReceivePurchaseForm from "@/components/grn/AdminReceivePurchaseForm";
import { getGRNsForStore } from "@/app/actions/grn-actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Calendar, Eye, PackageCheck, Download, Truck, User, Image, Plus, Minus, CheckCircle2 } from "lucide-react";
import DownloadReceiptButton from "@/components/DownloadReceiptButton";

export default async function AdminCreateGRNPage() {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) redirect("/login");

    const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

    if (!profile || profile.role !== "admin") {
        redirect("/");
    }

    // Fetch recent Admin GRNs
    const grnsResult = await getGRNsForStore(true, 'admin_only');
    const grns = grnsResult.success && grnsResult.grns ? grnsResult.grns : [];

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-8">
            <section>
                <AdminReceivePurchaseForm />
            </section>

            <section>
                <h2 className="text-2xl font-semibold text-black mb-4 flex items-center gap-2">
                    <PackageCheck className="h-6 w-6" />
                    Recent Admin GRNs
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {grns.length === 0 ? (
                        <Card className="col-span-full">
                            <CardContent className="py-8 text-center text-black">
                                <PackageCheck className="mx-auto h-12 w-12 text-black mb-4" />
                                <p className="text-black">
                                    No Admin GRNs created yet.
                                </p>
                            </CardContent>
                        </Card>
                    ) : (
                        grns.map((grn: any) => (
                            <Card key={grn.id} className="hover:shadow-md transition-shadow">
                                <CardHeader className="pb-3 border-b">
                                    <div className="flex justify-between items-start">
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <CardTitle className="text-xl text-black">
                                                    {grn.rp_number}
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
                                            <div className="flex items-center gap-4 mt-2 text-sm text-black">
                                                <div className="flex items-center gap-1">
                                                    <Calendar className="h-4 w-4" />
                                                    {new Date(grn.received_date || grn.created_at).toLocaleDateString()}
                                                </div>
                                                <div className="flex items-center gap-1">
                                                    <User className="h-4 w-4" />
                                                    {grn.profiles?.full_name || "Unknown User"}
                                                </div>
                                            </div>
                                        </div>
                                        <div className="text-right space-y-1">
                                            <div className="text-sm font-medium text-black">
                                                Vendor: <span className="font-bold">{grn.vendors?.name || "Unknown"}</span>
                                            </div>
                                            {grn.payment_due_date && (
                                                <div className="text-sm text-red-600">
                                                    Due: {new Date(grn.payment_due_date).toLocaleDateString()}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </CardHeader>
                                <CardContent className="pt-6">
                                    {/* Images Section */}
                                    {(grn.driver_image_url || grn.vehicle_image_url) && (
                                        <div className="mb-6">
                                            <h3 className="text-lg font-medium text-black mb-3 flex items-center gap-2">
                                                <Image className="h-5 w-5" />
                                                Delivery Images
                                            </h3>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                {grn.driver_image_url && (
                                                    <div className="border rounded-lg overflow-hidden">
                                                        <div className="p-2 bg-muted text-sm font-medium text-black capitalize">Driver Image</div>
                                                        <img src={grn.driver_image_url} alt="Driver" className="w-full h-48 object-contain bg-white" />
                                                    </div>
                                                )}
                                                {grn.vehicle_image_url && (
                                                    <div className="border rounded-lg overflow-hidden">
                                                        <div className="p-2 bg-muted text-sm font-medium text-black capitalize">Vehicle Image</div>
                                                        <img src={grn.vehicle_image_url} alt="Vehicle" className="w-full h-48 object-contain bg-white" />
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    {/* Items Table */}
                                    <div>
                                        <h3 className="text-lg font-medium text-black mb-3 flex items-center gap-2">
                                            <PackageCheck className="h-5 w-5" />
                                            Received Items
                                        </h3>
                                        <div className="overflow-x-auto border rounded-md">
                                            <table className="min-w-full divide-y divide-gray-200">
                                                <thead className="bg-gray-50">
                                                    <tr>
                                                        <th className="px-6 py-3 text-left text-xs font-medium text-black uppercase">Product</th>
                                                        <th className="px-6 py-3 text-left text-xs font-medium text-black uppercase">Ordered</th>
                                                        <th className="px-6 py-3 text-left text-xs font-medium text-black uppercase">Received</th>
                                                        <th className="px-6 py-3 text-left text-xs font-medium text-black uppercase">Vendor Price</th>
                                                        <th className="px-6 py-3 text-left text-xs font-medium text-black uppercase">Total</th>
                                                        <th className="px-6 py-3 text-left text-xs font-medium text-black uppercase">Status</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="bg-white divide-y divide-gray-200">
                                                    {grn.grn_items && grn.grn_items.map((item: any) => {
                                                        const isShortage = item.ordered_qty > 0 && item.received_qty < item.ordered_qty;
                                                        const isExcess = item.ordered_qty > 0 && item.received_qty > item.ordered_qty;
                                                        return (
                                                            <tr key={item.id} className={item.is_extra ? "bg-blue-50" : ""}>
                                                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                                                                    {item.product_name}
                                                                    {item.is_extra && <Badge variant="secondary" className="ml-2">Extra</Badge>}
                                                                </td>
                                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{item.ordered_qty}</td>
                                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-bold">{item.received_qty}</td>
                                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                                                    {new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR' }).format(item.vendor_price || 0)}
                                                                </td>
                                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-semibold">
                                                                    {new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR' }).format((item.vendor_price || 0) * item.received_qty)}
                                                                </td>
                                                                <td className="px-6 py-4 whitespace-nowrap">
                                                                    {isShortage && <span className="text-red-600 flex items-center text-xs"><Minus className="h-3 w-3 mr-1" /> Short</span>}
                                                                    {isExcess && <span className="text-yellow-600 flex items-center text-xs"><Plus className="h-3 w-3 mr-1" /> Excess</span>}
                                                                    {!isShortage && !isExcess && item.ordered_qty > 0 && <span className="text-green-600 flex items-center text-xs"><CheckCircle2 className="h-3 w-3 mr-1" /> Exact</span>}
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>

                                    {/* Footer / Actions */}
                                    <div className="mt-6 flex justify-between items-end border-t pt-4">
                                        <div className="text-sm text-muted-foreground">
                                            <div className="flex items-center gap-2"><User className="h-3 w-3 text-black" /> Driver: {grn.driver_name || "N/A"}</div>
                                            <div className="flex items-center gap-2"><Truck className="h-3 w-3 text-black" /> Vehicle: {grn.vehicle_number || "N/A"}</div>
                                        </div>
                                        <div className="flex flex-col items-end gap-2">
                                            <div className="text-lg font-bold text-green-700">
                                                Total: {new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR' }).format(grn.total_vendor_price || 0)}
                                            </div>
                                            <DownloadReceiptButton id={grn.id} type="grn">
                                                <Button variant="outline" size="sm" className="gap-2 text-black">
                                                    <Download className="h-4 w-4" /> Print Receipt
                                                </Button>
                                            </DownloadReceiptButton>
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
