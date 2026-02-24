"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar, Package, Download, Truck, User, Image, Plus, Minus, CheckCircle2, FileText, Search } from "lucide-react";
import DownloadReceiptButton from "@/components/DownloadReceiptButton";
import Link from "next/link";
import { Input } from "@/components/ui/input";

export default function AdminGRNList({ initialGrns }: { initialGrns: any[] }) {
    const [searchTerm, setSearchTerm] = useState("");

    const filteredGrns = initialGrns.filter((grn: any) => {
        const query = searchTerm.toLowerCase();
        return (
            grn.rp_number?.toLowerCase().includes(query) ||
            grn.driver_name?.toLowerCase().includes(query) ||
            grn.vehicle_number?.toLowerCase().includes(query) ||
            grn.purchase_orders?.id?.toLowerCase().includes(query)
        );
    });

    return (
        <>
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-3xl font-bold text-black">
                        Goods Received Notes (GRNs)
                    </h1>
                    <p className="text-black mt-1">
                        Manage and review received purchase orders
                    </p>
                </div>
                <div className="flex items-center gap-4">
                    <div className="relative max-w-sm w-full min-w-[300px]">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                        <Input
                            placeholder="Search GRNs (e.g. 1[20/02/2026]...)"
                            className="pl-9 bg-white border-gray-300 text-black"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                    <Button asChild className="gap-2 text-white shrink-0">
                        <Link href="/admin-grn/create">
                            <Plus className="h-4 w-4" />
                            Receive Purchase
                        </Link>
                    </Button>
                </div>
            </div>

            {filteredGrns.length === 0 ? (
                <Card>
                    <CardContent className="py-12 text-center">
                        <Package className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                        <h3 className="text-xl font-semibold mb-2">No GRNs Found</h3>
                        <p className="text-black mb-4">
                            We couldn't find any Goods Received Notes matching your search.
                        </p>
                        {initialGrns.length === 0 && (
                            <Button asChild>
                                <Link href="/admin-grn/create">Create Your First GRN</Link>
                            </Button>
                        )}
                    </CardContent>
                </Card>
            ) : (
                <div className="space-y-6">
                    {filteredGrns.map((grn) => (
                        <Card key={grn.id}>
                            <CardHeader className="border-b">
                                <div className="flex justify-between items-start">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <CardTitle className="text-xl text-black">
                                                GRN #{grn.rp_number}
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
                                                {new Date(
                                                    grn.received_date || grn.received_at
                                                ).toLocaleDateString()}
                                            </div>
                                            <div className="flex items-center gap-1 text-black">
                                                <User className="h-4 w-4 text-black" />
                                                {grn.profiles?.full_name || "Unknown User"}
                                            </div>
                                            <div className="flex items-center gap-1">
                                                <FileText className="h-4 w-4 text-black" />
                                                PO: {grn.purchase_orders?.id?.slice(0, 8) || "N/A"}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <div className="flex flex-col items-end gap-2">
                                            <div className="flex items-center gap-2">
                                                <DownloadReceiptButton id={grn.id} type="grn">
                                                    <button className="px-3 py-1 bg-gray-100 hover:bg-gray-200 rounded text-xs text-gray-700 font-medium flex items-center gap-1">
                                                        <Download className="h-3 w-3" />
                                                        Receipt
                                                    </button>
                                                </DownloadReceiptButton>
                                                <div className="flex items-center gap-1">
                                                    <Truck className="h-4 w-4 text-muted-foreground text-black" />
                                                    <span className="text-sm text-black">
                                                        {grn.vehicle_number || "N/A"}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-1">
                                                    <User className="h-4 w-4 text-muted-foreground text-black" />
                                                    <span className="text-sm text-black">
                                                        {grn.driver_name || "N/A"}
                                                    </span>
                                                </div>
                                            </div>
                                            <p className="text-sm text-black mt-1">
                                                Created: {new Date(grn.created_at).toLocaleString()}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                                {grn.notes && (
                                    <div className="mt-3 p-3 bg-muted rounded-md">
                                        <p className="text-sm text-black">
                                            <strong>Notes:</strong> {grn.notes}
                                        </p>
                                    </div>
                                )}
                            </CardHeader>

                            <CardContent className="pt-6">
                                {/* Images Section */}
                                <div className="mb-6">
                                    <h3 className="text-lg font-medium text-black mb-3 flex items-center gap-2">
                                        <Image className="h-5 w-5" />
                                        Delivery Images
                                    </h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        {grn.driver_image_url || grn.vehicle_image_url ? (
                                            <>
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
                                            </>
                                        ) : (
                                            <p className="text-black col-span-2">
                                                No images uploaded for this GRN.
                                            </p>
                                        )}
                                    </div>
                                </div>

                                {/* Items Comparison Section */}
                                <div>
                                    <h3 className="text-lg font-medium text-black mb-3 flex items-center gap-2">
                                        <Package className="h-5 w-5" />
                                        Item Comparison
                                    </h3>

                                    <div className="overflow-x-auto">
                                        <table className="min-w-full divide-y divide-gray-200">
                                            <thead className="bg-gray-50">
                                                <tr>
                                                    <th className="px-6 py-3 text-left text-xs font-medium text-black uppercase tracking-wider">
                                                        Product
                                                    </th>
                                                    <th className="px-6 py-3 text-left text-xs font-medium text-black uppercase tracking-wider">
                                                        Ordered
                                                    </th>
                                                    <th className="px-6 py-3 text-left text-xs font-medium text-black uppercase tracking-wider">
                                                        Received
                                                    </th>
                                                    <th className="px-6 py-3 text-left text-xs font-medium text-black uppercase tracking-wider">
                                                        Vendor
                                                    </th>
                                                    <th className="px-6 py-3 text-left text-xs font-medium text-black uppercase tracking-wider">
                                                        Price
                                                    </th>
                                                    <th className="px-6 py-3 text-left text-xs font-medium text-black uppercase tracking-wider">
                                                        Payment Due
                                                    </th>
                                                    <th className="px-6 py-3 text-left text-xs font-medium text-black uppercase tracking-wider">
                                                        Status
                                                    </th>
                                                    <th className="px-6 py-3 text-left text-xs font-medium text-black uppercase tracking-wider">
                                                        Type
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
                                                                className={
                                                                    item.is_extra
                                                                        ? "bg-blue-50"
                                                                        : isShortage
                                                                            ? "bg-red-50"
                                                                            : isExcess
                                                                                ? "bg-yellow-50"
                                                                                : ""
                                                                }
                                                            >
                                                                <td className="px-6 py-4 whitespace-nowrap">
                                                                    <div className="flex items-center">
                                                                        {item.product_image_url ? (
                                                                            <img
                                                                                src={item.product_image_url}
                                                                                alt={item.product_name}
                                                                                className="h-10 w-10 rounded-md mr-3 object-cover"
                                                                            />
                                                                        ) : (
                                                                            <div className="h-10 w-10 rounded-md mr-3 bg-gray-200 flex items-center justify-center">
                                                                                <Package className="h-5 w-5 text-gray-500" />
                                                                            </div>
                                                                        )}
                                                                        <div>
                                                                            <div className="text-sm font-medium text-gray-900">
                                                                                {item.product_name}
                                                                            </div>
                                                                            {item.vendor_name && (
                                                                                <div className="text-xs text-blue-600 font-medium">
                                                                                    Vendor: {item.vendor_name}
                                                                                </div>
                                                                            )}
                                                                            {item.notes && (
                                                                                <div className="text-xs text-muted-foreground italic">
                                                                                    {item.notes}
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                </td>
                                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-black">
                                                                    {item.ordered_qty}
                                                                </td>
                                                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                                                                    {item.received_qty}
                                                                </td>
                                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-black">
                                                                    {item.vendor_name || "—"}
                                                                </td>
                                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-black">
                                                                    {item.vendor_price ? `Rs. ${item.vendor_price}` : "—"}
                                                                </td>
                                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-black">
                                                                    {item.payment_due_date ? new Date(item.payment_due_date).toLocaleDateString() : "—"}
                                                                </td>
                                                                <td className="px-6 py-4 whitespace-nowrap">
                                                                    {isShortage && (
                                                                        <div className="flex items-center text-red-600">
                                                                            <Minus className="h-4 w-4 mr-1" />
                                                                            Short by{" "}
                                                                            {item.ordered_qty - item.received_qty}
                                                                        </div>
                                                                    )}
                                                                    {isExcess && (
                                                                        <div className="flex items-center text-yellow-600">
                                                                            <Plus className="h-4 w-4 mr-1" />
                                                                            Excess by{" "}
                                                                            {item.received_qty - item.ordered_qty}
                                                                        </div>
                                                                    )}
                                                                    {!isShortage &&
                                                                        !isExcess &&
                                                                        item.ordered_qty > 0 && (
                                                                            <div className="flex items-center text-green-600">
                                                                                <CheckCircle2 className="h-4 w-4 mr-1" />
                                                                                Exact
                                                                            </div>
                                                                        )}
                                                                    {item.is_extra && (
                                                                        <div className="flex items-center text-blue-600">
                                                                            <Plus className="h-4 w-4 mr-1" />
                                                                            Extra Item
                                                                        </div>
                                                                    )}
                                                                </td>
                                                                <td className="px-6 py-4 whitespace-nowrap">
                                                                    <Badge
                                                                        variant={
                                                                            item.is_extra ? "secondary" : "outline"
                                                                        }
                                                                        className="text-black"
                                                                    >
                                                                        {item.is_extra ? "Extra" : "Original"}
                                                                    </Badge>
                                                                </td>
                                                            </tr>
                                                        );
                                                    })
                                                ) : (
                                                    <tr>
                                                        <td
                                                            colSpan={8}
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
                    ))}
                </div>
            )}
        </>
    );
}
