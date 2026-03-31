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
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-8 gap-6 border-b-2 border-slate-100 pb-6 md:pb-8">
                <div className="flex items-center gap-3 md:gap-4">
                    <div className="bg-black text-white p-2 rounded-2xl shrink-0">
                        <FileText size={32} className="md:size-12" strokeWidth={3} />
                    </div>
                    <div>
                        <h1 className="text-3xl md:text-5xl font-black text-black uppercase tracking-tight leading-none">
                            Received Notes
                        </h1>
                        <p className="text-slate-400 font-bold mt-1 text-sm md:text-lg uppercase tracking-wide">
                            Goods Receipt History
                        </p>
                    </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto">
                    <div className="relative flex-1 sm:w-80">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 md:size-5 size-4 text-slate-400" strokeWidth={3} />
                        <Input
                            placeholder="SEARCH BY RP # OR DRIVER..."
                            className="w-full pl-12 pr-4 py-3 md:py-6 border-2 border-slate-100 rounded-xl focus:border-black outline-none font-black text-sm md:text-base uppercase tracking-wide bg-white placeholder:text-slate-400"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                    <Button asChild className="bg-black hover:bg-slate-800 text-white px-6 py-3 md:py-6 rounded-xl font-black uppercase tracking-widest text-xs shrink-0 shadow-lg">
                        <Link href="/admin-grn/create">
                            <Plus className="h-4 w-4 mr-2" strokeWidth={3} />
                            Receive Order
                        </Link>
                    </Button>
                </div>
            </div>

            {filteredGrns.length === 0 ? (
                <div className="bg-white rounded-3xl border-2 border-slate-100 p-20 text-center">
                    <Package className="mx-auto h-16 w-16 text-slate-100 mb-4" strokeWidth={3} />
                    <h3 className="text-xl font-black text-slate-900 uppercase tracking-tight mb-2">No Records Found</h3>
                    {initialGrns.length === 0 && (
                        <Button asChild className="bg-black text-white mt-4">
                            <Link href="/admin-grn/create">Create First GRN</Link>
                        </Button>
                    )}
                </div>
            ) : (
                <div className="space-y-6 md:space-y-10">
                    {filteredGrns.map((grn) => (
                        <div key={grn.id} className="bg-white rounded-3xl border-2 border-slate-100 shadow-sm overflow-hidden transition-all hover:border-slate-300">
                             <div className="border-b-2 border-slate-50 p-4 md:p-6 bg-slate-50/50">
                                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                                    <div className="flex flex-col gap-2">
                                        <div className="flex items-center gap-2">
                                            <span className="text-lg md:text-2xl font-black text-slate-900 tracking-tighter">
                                                GRN #{grn.rp_number}
                                            </span>
                                            <span className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest border-2 ${
                                                grn.status === "received" ? "bg-green-50 border-green-100 text-green-700" :
                                                grn.status === "partial" ? "bg-orange-50 border-orange-100 text-orange-700" :
                                                "bg-blue-50 border-blue-100 text-blue-700"
                                            }`}>
                                                {grn.status.replace("_", " ")}
                                            </span>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] md:text-xs font-bold text-slate-400 uppercase tracking-widest">
                                            <div className="flex items-center gap-2">
                                                <Calendar size={14} className="text-slate-300" />
                                                {new Date(grn.received_date || grn.received_at).toLocaleDateString()}
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <User size={14} className="text-slate-300" />
                                                {grn.profiles?.full_name || "Unknown"}
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <FileText size={14} className="text-slate-300" />
                                                PO: {grn.purchase_orders?.id?.slice(0, 8) || "N/A"}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                                        <DownloadReceiptButton id={grn.id} type="grn">
                                            <button className="px-4 py-2 bg-black text-white rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 hover:bg-slate-800 transition-all">
                                                <Download size={14} strokeWidth={3} />
                                                Receipt
                                            </button>
                                        </DownloadReceiptButton>
                                        <div className="bg-white border-2 border-slate-100 px-3 py-2 rounded-xl flex items-center gap-4">
                                            <div className="flex items-center gap-1.5 min-w-0">
                                                <Truck size={14} className="text-slate-300 shrink-0" />
                                                <span className="text-[10px] font-black text-slate-600 truncate">{grn.vehicle_number || "NO VEHICLE"}</span>
                                            </div>
                                            <div className="w-px h-4 bg-slate-100" />
                                            <div className="flex items-center gap-1.5 min-w-0">
                                                <User size={14} className="text-slate-300 shrink-0" />
                                                <span className="text-[10px] font-black text-slate-600 truncate">{grn.driver_name || "NO DRIVER"}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {grn.notes && (
                                    <div className="mt-4 p-3 bg-white border-2 border-slate-100 rounded-2xl">
                                        <p className="text-[10px] md:text-xs font-bold text-slate-500 uppercase tracking-wide">
                                            Notes: <span className="text-slate-900 ml-1 italic normal-case font-medium">{grn.notes}</span>
                                        </p>
                                    </div>
                                )}
                            </div>

                            <div className="p-4 md:p-6 space-y-8">
                                {/* Images */}
                                {(grn.driver_image_url || grn.vehicle_image_url) && (
                                    <div>
                                        <h3 className="text-xs md:text-sm font-black text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                                            <Image size={18} className="text-slate-300" />
                                            Arrival Evidence
                                        </h3>
                                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
                                            {grn.driver_image_url && (
                                                <div className="group relative aspect-square rounded-2xl overflow-hidden border-2 border-slate-100 bg-slate-50">
                                                    <img src={grn.driver_image_url} alt="Driver" className="w-full h-full object-cover" />
                                                    <div className="absolute inset-x-0 bottom-0 bg-black/60 p-2 text-[8px] font-black text-white text-center uppercase tracking-tighter">Driver</div>
                                                </div>
                                            )}
                                            {grn.vehicle_image_url && (
                                                <div className="group relative aspect-square rounded-2xl overflow-hidden border-2 border-slate-100 bg-slate-50">
                                                    <img src={grn.vehicle_image_url} alt="Vehicle" className="w-full h-full object-cover" />
                                                    <div className="absolute inset-x-0 bottom-0 bg-black/60 p-2 text-[8px] font-black text-white text-center uppercase tracking-tighter">Vehicle</div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {/* Table */}
                                <div>
                                    <h3 className="text-xs md:text-sm font-black text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                                        <Package size={18} className="text-slate-300" />
                                        Inventory Check
                                    </h3>
                                    <div className="overflow-x-auto scrollbar-hide -mx-4 md:mx-0">
                                        <table className="min-w-full text-left">
                                            <thead>
                                                <tr className="border-b-2 border-slate-100 bg-slate-50">
                                                    <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Product Info</th>
                                                    <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Qty Sent</th>
                                                    <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Qty Rcvd</th>
                                                    <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest hidden lg:table-cell">Vendor</th>
                                                    <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Status</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {grn.grn_items?.map((item: any) => {
                                                    const isShortage = item.ordered_qty > 0 && item.received_qty < item.ordered_qty;
                                                    const isExcess = item.ordered_qty > 0 && item.received_qty > item.ordered_qty;

                                                    return (
                                                        <tr key={item.id} className={`${item.is_extra ? "bg-blue-50/30" : ""}`}>
                                                            <td className="py-4 px-4">
                                                                <div className="flex items-center gap-3">
                                                                    <div className="h-10 w-10 md:h-12 md:w-12 rounded-xl bg-slate-100 border-2 border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                                                                        {item.product_image_url ? (
                                                                            <img src={item.product_image_url} alt="" className="w-full h-full object-cover" />
                                                                        ) : (
                                                                            <Package size={16} className="text-slate-300" />
                                                                        )}
                                                                    </div>
                                                                    <div className="min-w-0">
                                                                        <div className="text-sm font-black text-slate-900 uppercase tracking-tight truncate max-w-[120px] md:max-w-none">
                                                                            {item.product_name}
                                                                        </div>
                                                                        <div className="block lg:hidden text-[9px] font-bold text-slate-400 uppercase mt-0.5">
                                                                            {item.vendor_name || 'Generic Vendor'}
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </td>
                                                            <td className="py-4 px-4 text-center font-bold text-slate-400 text-sm">{item.ordered_qty}</td>
                                                            <td className="py-4 px-4 text-center">
                                                                <span className={`text-base md:text-xl font-black ${isShortage ? "text-red-500" : isExcess ? "text-orange-500" : "text-emerald-500"}`}>
                                                                    {item.received_qty}
                                                                </span>
                                                            </td>
                                                            <td className="py-4 px-4 hidden lg:table-cell">
                                                                <div className="text-xs font-black text-slate-900 uppercase">{item.vendor_name || "—"}</div>
                                                                <div className="text-[10px] font-bold text-slate-400">Rs {item.vendor_price?.toLocaleString() || "0"}</div>
                                                            </td>
                                                            <td className="py-4 px-4">
                                                                {isShortage ? (
                                                                    <span className="px-2 py-0.5 md:py-1 bg-red-50 text-red-600 rounded-lg text-[8px] md:text-[10px] font-black uppercase tracking-widest border border-red-100">Short -{item.ordered_qty - item.received_qty}</span>
                                                                ) : isExcess ? (
                                                                    <span className="px-2 py-0.5 md:py-1 bg-orange-50 text-orange-600 rounded-lg text-[8px] md:text-[10px] font-black uppercase tracking-widest border border-orange-100">Excess +{item.received_qty - item.ordered_qty}</span>
                                                                ) : (
                                                                    <span className="px-2 py-0.5 md:py-1 bg-emerald-50 text-emerald-600 rounded-lg text-[8px] md:text-[10px] font-black uppercase tracking-widest border border-emerald-100">Matched</span>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </>
    );
}
