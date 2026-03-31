"use client";

import { useState } from "react";
import CreditSaleEditModal from "@/components/CreditSaleEditModal";
import {
  DollarSign,
  Package,
  Calendar,
  ReceiptText,
  User,
  CreditCard,
  Banknote,
  Search,
  FileText,
  Printer,
  Eye,
  Edit,
} from "lucide-react";
import Link from "next/link";

/* ================= TYPES ================= */

interface Sale {
  id: string;
  receipt_number: string;
  total_amount: number;
  discount: number;
  final_amount: number;
  payment_type: string;
  created_at: string;
  is_admin_sale: boolean;
  is_credit_sale: boolean;
  is_online_sale: boolean;
  online_sale_image_url: string | null;
  credit_customer_name: string;
  credit_paid: boolean;
  credit_amount_paid: number;
  store_id: string;
  customer: { name: string } | null;
  store: { name: string } | null;
  items: Array<{
    quantity: number;
    unit_price: number;
    item_size: string;
    item_length: string;
    item_width: string;
    item_thickness: string;
    product: { name: string; product_type: string | null };
  }> | null;
}

interface AdminSalesClientProps {
  sales: Sale[];
  searchQuery: string;
}

/* ================= COMPONENT ================= */

export default function AdminSalesClient({
  sales,
  searchQuery,
}: AdminSalesClientProps) {
  const [editingSale, setEditingSale] = useState<Sale | null>(null);
  const [localSales, setLocalSales] = useState<Sale[]>(sales);

  /* ---------- FILTER ---------- */
  const filteredSales = localSales.filter((sale) => {
    if (!searchQuery) return true;
    return (
      sale.receipt_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (sale.credit_customer_name &&
        sale.credit_customer_name
          .toLowerCase()
          .includes(searchQuery.toLowerCase()))
    );
  });

  const creditSalesCount = filteredSales.filter(
    (sale) => sale.is_credit_sale
  ).length;

  /* ---------- MODAL HANDLERS ---------- */
  const handleEditClick = (sale: Sale) => {
    setEditingSale(sale);
  };

  const handleModalClose = () => {
    setEditingSale(null);
  };

  const handleSaleUpdated = (updatedSale: Sale) => {
    setLocalSales((prev) =>
      prev.map((sale) => (sale.id === updatedSale.id ? updatedSale : sale))
    );
    setEditingSale(null);
  };

  /* ================= RENDER ================= */

  return (
    <div className="min-h-screen bg-gray-50 p-3 md:p-8 pb-20 font-sans">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6 md:mb-10 border-b-2 md:border-b-4 border-black pb-4 md:pb-8">
          <div className="flex items-center gap-3 md:gap-4 mb-2">
            <div className="bg-black text-white p-1.5 md:p-2 rounded-none shrink-0">
              <ReceiptText size={24} className="md:size-10" strokeWidth={3} />
            </div>
            <h1 className="text-2xl md:text-5xl font-black text-black uppercase tracking-tighter">
              Sales History
            </h1>
          </div>
          <p className="text-black font-black text-[10px] md:text-lg ml-1 md:ml-16 uppercase tracking-wide">
            Across all stores
          </p>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 md:gap-4 mb-8 md:mb-12">
          <StatCard
            title="Total"
            value={filteredSales.length}
            icon={<Package size={16} className="md:size-5" />}
          />
          <StatCard
            title="Revenue"
            value={`Rs ${filteredSales
              .reduce((sum, s) => sum + (s.final_amount || 0), 0)
              .toLocaleString('en-IN', { maximumFractionDigits: 0 })}`}
            icon={<DollarSign size={16} className="md:size-5" />}
          />
          <StatCard
            title="Discounts"
            value={`Rs ${filteredSales
              .reduce((sum, s) => sum + (s.discount || 0), 0)
              .toLocaleString('en-IN', { maximumFractionDigits: 0 })}`}
            icon={<DollarSign size={16} className="md:size-5" />}
          />
          <StatCard
            title="Average"
            value={`Rs ${(filteredSales.length
                ? (filteredSales.reduce((sum, s) => sum + (s.final_amount || 0), 0) / filteredSales.length)
                : 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`}
            icon={<CreditCard size={16} className="md:size-5" />}
          />
          <StatCard
            title="Credit"
            value={creditSalesCount}
            icon={<CreditCard size={16} className="md:size-5" />}
          />
        </div>

        {/* Search */}
        <div className="bg-white p-4 md:p-6 mb-8 border-2 md:border-4 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] md:shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
          <form action="/admin-sales" method="get">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="relative flex-1">
                <Search
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-black md:size-6"
                  size={20}
                  strokeWidth={3}
                />
                <input
                  type="text"
                  name="query"
                  defaultValue={searchQuery}
                  placeholder="RECEIPT # OR CUSTOMER..."
                  className="w-full pl-12 md:pl-14 pr-4 py-3 md:py-4 border-2 md:border-4 border-black text-black font-black placeholder:text-gray-400 uppercase focus:outline-none text-sm md:text-base"
                />
              </div>
              <button className="bg-black text-white text-base md:text-xl font-black py-3 md:py-4 px-8 uppercase border-2 md:border-4 border-black hover:bg-white hover:text-black transition-all active:translate-y-1">
                Search
              </button>
            </div>
          </form>
        </div>

        {/* Table Container */}
        <div className="border-2 md:border-4 border-black bg-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] md:shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] overflow-hidden">
          <div className="overflow-x-auto scrollbar-hide">
            <table className="w-full text-left border-collapse">
              <thead className="bg-black text-white">
                <tr>
                  <th className="py-4 px-3 md:px-4 font-black uppercase text-[10px] md:text-xs whitespace-nowrap">
                    Receipt #
                  </th>
                  <th className="py-4 px-3 md:px-4 font-black uppercase text-[10px] md:text-xs hidden md:table-cell whitespace-nowrap">
                    Store
                  </th>
                  <th className="py-4 px-3 md:px-4 font-black uppercase text-[10px] md:text-xs hidden lg:table-cell whitespace-nowrap">
                    Date
                  </th>
                  <th className="py-4 px-3 md:px-4 font-black uppercase text-[10px] md:text-xs whitespace-nowrap">
                    Customer
                  </th>
                  <th className="py-4 px-3 md:px-4 font-black uppercase text-[10px] md:text-xs hidden sm:table-cell whitespace-nowrap">
                    Type
                  </th>
                  <th className="py-4 px-3 md:px-4 font-black uppercase text-[10px] md:text-xs whitespace-nowrap">
                    Amount
                  </th>
                  <th className="py-4 px-3 md:px-4 font-black uppercase text-[10px] md:text-xs text-center sticky right-0 bg-black min-w-[120px]">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y-2 md:divide-y-4 divide-black">
                {filteredSales.map((sale) => (
                  <tr
                    key={sale.id}
                    className="hover:bg-slate-50 transition-colors"
                  >
                    <td className="py-3 px-3 md:px-4 font-black text-black text-[10px] md:text-sm whitespace-nowrap">
                      {sale.receipt_number}
                    </td>

                    <td className="py-3 px-3 md:px-4 font-bold text-slate-500 text-[10px] md:text-sm hidden md:table-cell whitespace-nowrap">
                      {sale.store?.name || "N/A"}
                    </td>

                    <td className="text-slate-500 py-3 px-3 md:px-4 text-[10px] md:text-sm hidden lg:table-cell whitespace-nowrap">
                      <div className="flex items-center gap-1 font-bold">
                        <Calendar size={12} className="md:size-3.5" />
                        {new Date(sale.created_at).toLocaleDateString()}
                      </div>
                    </td>

                    <td className="py-3 px-3 md:px-4">
                      <div className="text-[10px] md:text-sm font-black text-slate-900 truncate max-w-[80px] md:max-w-[120px]">
                        {sale.customer?.name ||
                          sale.credit_customer_name ||
                          "Guest"}
                      </div>
                    </td>

                    <td className="py-3 px-3 md:px-4 hidden sm:table-cell">
                      {sale.is_credit_sale ? (
                        <span
                          className={`text-[8px] md:text-[10px] font-black px-1.5 md:px-2 py-0.5 md:py-1 border-2 border-black uppercase ${
                            sale.credit_paid ? "bg-green-400" : "bg-red-400"
                          }`}
                        >
                          {sale.credit_paid ? "Paid" : "Credit"}
                        </span>
                      ) : (
                        <span className="text-black text-[8px] md:text-[10px] font-black px-1.5 md:px-2 py-0.5 md:py-1 border-2 border-black bg-slate-100 uppercase">
                          Cash
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-3 md:px-4 font-black text-black text-[10px] md:text-sm whitespace-nowrap">
                      Rs {sale.final_amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                    </td>

                    {/* ACTION BUTTONS: Sticky for visibility */}
                    <td className="py-3 px-2 md:px-4 sticky right-0 bg-white border-l-2 border-black">
                      <div className="flex items-center justify-center gap-1 md:gap-2">
                        <Link
                          href={`/admin-sales/view/${sale.id}`}
                          className="p-1.5 md:p-2 bg-black text-white hover:bg-slate-800 border-2 border-black transition-colors"
                          title="View"
                        >
                          <Eye size={14} className="md:size-[18px]" strokeWidth={3} />
                        </Link>

                        <Link
                          href={`/admin-sales/print/${sale.id}`}
                          className="p-1.5 md:p-2 bg-blue-600 text-white hover:bg-blue-700 border-2 border-black transition-colors"
                          title="Print"
                        >
                          <Printer size={14} className="md:size-[18px]" strokeWidth={3} />
                        </Link>

                        {sale.is_credit_sale ? (
                          <button
                            onClick={() => handleEditClick(sale)}
                            className="p-1.5 md:p-2 bg-yellow-400 text-black hover:bg-yellow-500 border-2 border-black transition-colors"
                            title="Edit Credit"
                          >
                            <FileText size={14} className="md:size-[18px]" strokeWidth={3} />
                          </button>
                        ) : (
                          <Link
                            href={`/admin-sales/edit/${sale.id}`}
                            className="p-1.5 md:p-2 bg-emerald-500 text-white hover:bg-emerald-600 border-2 border-black transition-colors"
                            title="Edit"
                          >
                            <Edit size={14} className="md:size-[18px]" strokeWidth={3} />
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal */}
        {editingSale && (
          <CreditSaleEditModal
            sale={editingSale}
            isOpen={true}
            onClose={handleModalClose}
            onUpdated={() => handleSaleUpdated(editingSale!)}
          />
        )}
      </div>
    </div>
  );
}

/* ================= STAT CARD ================= */

function StatCard({
  title,
  value,
  icon,
}: {
  title: string;
  value: string | number;
  icon: React.ReactNode;
}) {
  return (
    <div className="bg-white p-3 md:p-4 border-2 md:border-4 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] md:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[8px] md:text-[10px] font-black uppercase text-slate-400 tracking-wider leading-none mb-1 truncate">
            {title}
          </p>
          <p className="text-sm md:text-xl font-black text-black leading-none truncate">{value}</p>
        </div>
        <div className="bg-black text-white p-1.5 md:p-2 shrink-0">{icon}</div>
      </div>
    </div>
  );
}
