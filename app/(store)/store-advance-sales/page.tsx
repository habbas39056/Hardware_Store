"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { Package, Search, Eye, Calendar, Clock, CheckCircle } from "lucide-react";
import Link from "next/link";

interface AdvanceSale {
  id: string;
  receipt_number: string;
  total_amount: number;
  final_amount: number;
  customer_name: string;
  created_at: string;
  expected_delivery_date: string | null;
  advance_remaining_balance: number;
  advance_completed: boolean;
  advance_completed_at: string | null;
  store_name: string;
}

export default function StoreAdvanceSalesPage() {
  const [advanceSales, setAdvanceSales] = useState<AdvanceSale[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | "pending" | "completed">("all");

  const supabase = createClient();

  useEffect(() => {
    fetchAdvanceSales();
  }, []);

  const fetchAdvanceSales = async () => {
    setLoading(true);

    try {
      const { data, error } = await supabase
        .from("advance_sales_view")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching advance sales:", error);
      } else {
        setAdvanceSales(data || []);
      }
    } catch (err) {
      console.error("Unexpected error:", err);
    } finally {
      setLoading(false);
    }
  };

  const filteredSales = advanceSales.filter(sale => {
    const matchesSearch = sale.customer_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         sale.receipt_number.toLowerCase().includes(searchTerm.toLowerCase());

    if (filterStatus === "pending") {
      return matchesSearch && !sale.advance_completed;
    } else if (filterStatus === "completed") {
      return matchesSearch && sale.advance_completed;
    }
    return matchesSearch;
  });

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-4 mb-2">
            <div className="bg-black p-3 rounded-none">
              <Package className="w-8 h-8 text-white" strokeWidth={3} />
            </div>
            <div>
              <h1 className="text-4xl font-black text-slate-900 uppercase tracking-tighter leading-none">
                Advance Sales
              </h1>
              <p className="text-slate-700 font-bold ml-12 uppercase tracking-wide">
                Manage advance orders for out-of-stock items
              </p>
            </div>
          </div>
        </div>

        {/* Filters and Search */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border-2 border-gray-200 mb-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-500" />
              <input
                type="text"
                placeholder="Search by customer name or receipt #..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-12 pr-4 py-3 border-2 border-gray-200 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-black bg-white"
              />
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setFilterStatus("all")}
                className={`px-4 py-3 rounded-xl font-bold uppercase ${
                  filterStatus === "all"
                    ? "bg-black text-white"
                    : "bg-gray-200 text-black hover:bg-gray-300"
                }`}
              >
                All
              </button>
              <button
                onClick={() => setFilterStatus("pending")}
                className={`px-4 py-3 rounded-xl font-bold uppercase ${
                  filterStatus === "pending"
                    ? "bg-yellow-400 text-black"
                    : "bg-gray-200 text-black hover:bg-gray-300"
                }`}
              >
                Pending
              </button>
              <button
                onClick={() => setFilterStatus("completed")}
                className={`px-4 py-3 rounded-xl font-bold uppercase ${
                  filterStatus === "completed"
                    ? "bg-green-600 text-white"
                    : "bg-gray-200 text-black hover:bg-gray-300"
                }`}
              >
                Completed
              </button>
            </div>
          </div>
        </div>

        {/* Sales List */}
        {loading ? (
          <div className="bg-white p-12 rounded-2xl shadow-sm border-2 border-gray-200 text-center">
            <Clock className="h-12 w-12 mx-auto text-gray-400 animate-spin" />
            <p className="mt-4 text-lg font-bold text-gray-700 uppercase">Loading advance sales...</p>
          </div>
        ) : filteredSales.length === 0 ? (
          <div className="bg-white p-12 rounded-2xl shadow-sm border-2 border-gray-200 text-center">
            <Package className="h-16 w-16 mx-auto text-gray-400" />
            <p className="mt-4 text-xl font-bold text-gray-700 uppercase">
              {searchTerm || filterStatus !== "all"
                ? "No matching advance sales found"
                : "No advance sales yet"}
            </p>
            <p className="mt-2 text-gray-500 uppercase">
              {searchTerm || filterStatus !== "all"
                ? "Try adjusting your search or filter criteria"
                : "Customers can place advance orders when items are out of stock"}
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl shadow-sm border-2 border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-100">
                  <tr>
                    <th className="py-4 px-6 text-left font-black text-black uppercase text-sm">Receipt #</th>
                    <th className="py-4 px-6 text-left font-black text-black uppercase text-sm">Customer</th>
                    <th className="py-4 px-6 text-left font-black text-black uppercase text-sm">Store</th>
                    <th className="py-4 px-6 text-right font-black text-black uppercase text-sm">Amount</th>
                    <th className="py-4 px-6 text-center font-black text-black uppercase text-sm">Expected Delivery</th>
                    <th className="py-4 px-6 text-center font-black text-black uppercase text-sm">Completed At</th>
                    <th className="py-4 px-6 text-center font-black text-black uppercase text-sm">Status</th>
                    <th className="py-4 px-6 text-center font-black text-black uppercase text-sm">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filteredSales.map((sale) => (
                    <tr key={sale.id} className="hover:bg-gray-50">
                      <td className="py-4 px-6 font-black text-black">{sale.receipt_number}</td>
                      <td className="py-4 px-6 text-black">{sale.customer_name}</td>
                      <td className="py-4 px-6 text-black">{sale.store_name}</td>
                      <td className="py-4 px-6 text-right font-black text-black">Rs {sale.final_amount.toFixed(2)}</td>
                      <td className="py-4 px-6 text-center">
                        {sale.expected_delivery_date ? (
                          <div className="flex items-center justify-center gap-2">
                            <Calendar className="h-4 w-4 text-gray-500" />
                            <span className="text-black">{formatDate(sale.expected_delivery_date)}</span>
                          </div>
                        ) : (
                          <span className="text-gray-500 italic">Not set</span>
                        )}
                      </td>
                      <td className="py-4 px-6 text-center">
                        {sale.advance_completed_at ? (
                          <div className="flex items-center justify-center gap-2">
                            <CheckCircle className="h-4 w-4 text-green-500" />
                            <span className="text-black">{formatDate(sale.advance_completed_at)}</span>
                          </div>
                        ) : (
                          <span className="text-gray-500 italic">-</span>
                        )}
                      </td>
                      <td className="py-4 px-6 text-center">
                        <span
                          className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-black uppercase ${
                            sale.advance_completed
                              ? "bg-green-100 text-green-800"
                              : "bg-yellow-100 text-yellow-800"
                          }`}
                        >
                          {sale.advance_completed ? (
                            <>
                              <CheckCircle className="h-3 w-3" />
                              Completed
                            </>
                          ) : (
                            "Pending"
                          )}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-center">
                        <Link
                          href={`/store-sales/edit/${sale.id}`}
                          className="inline-flex items-center gap-2 bg-black hover:bg-gray-800 text-white font-bold py-2 px-4 rounded-lg transition-colors"
                        >
                          <Eye size={16} />
                          View/Edit
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}