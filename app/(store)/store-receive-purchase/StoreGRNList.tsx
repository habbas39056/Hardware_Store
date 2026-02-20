"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PackageCheck, Calendar, Eye, Search } from "lucide-react";
import Link from "next/link";
import { Input } from "@/components/ui/input";

export default function StoreGRNList({ initialGrns }: { initialGrns: any[] }) {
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
        <section>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                <h2 className="text-2xl font-semibold text-black flex items-center gap-2">
                    <PackageCheck className="h-6 w-6" />
                    Recent Goods Received Notes
                </h2>
                <div className="relative max-w-sm w-full">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                    <Input
                        placeholder="Search GRNs (e.g. 1[20/02/2026]...)"
                        className="pl-9 bg-white border-gray-300 text-black"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredGrns.length === 0 ? (
                    <Card className="col-span-full">
                        <CardContent className="py-8 text-center text-black">
                            <PackageCheck className="mx-auto h-12 w-12 text-black mb-4" />
                            <p className="text-black">
                                No GRNs found.
                            </p>
                        </CardContent>
                    </Card>
                ) : (
                    filteredGrns.map((grn) => (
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
    );
}
