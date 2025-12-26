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
  Search,
  FileText,
} from "lucide-react";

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
  credit_customer_name: string;
  credit_paid: boolean;
  credit_amount_paid: number;
  customer: { name: string } | null;
  store: { name: string } | null;
  items: Array<{
    quantity: number;
    unit_price: number;
    product: { name: string };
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
    // Background allows high contrast
    <div className="min-h-screen bg-white p-8 pb-20 font-sans">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-10 border-b-4 border-black pb-8">
          <div className="flex items-center gap-4 mb-2">
            <div className="bg-black text-white p-2 rounded-none">
              <ReceiptText size={40} strokeWidth={3} />
            </div>
            <h1 className="text-5xl font-black text-black uppercase tracking-tighter">
              Sales Dashboard
            </h1>
          </div>
          <p className="text-black font-black text-lg ml-16 uppercase tracking-wide">
            View all sales across all stores
          </p>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-6 mb-12">
          <StatCard
            title="Total Sales"
            value={filteredSales.length}
            icon={<Package size={24} />}
          />
          <StatCard
            title="Total Revenue"
            value={`Rs ${filteredSales
              .reduce((sum, sale) => sum + (sale.final_amount || 0), 0)
              .toFixed(2)}`}
            icon={<DollarSign size={24} />}
          />
          <StatCard
            title="Total Discounts"
            value={`Rs ${filteredSales
              .reduce((sum, sale) => sum + (sale.discount || 0), 0)
              .toFixed(2)}`}
            icon={<DollarSign size={24} />}
          />
          <StatCard
            title="Avg. Sale"
            value={`Rs ${
              filteredSales.length
                ? (
                    filteredSales.reduce(
                      (sum, sale) => sum + (sale.final_amount || 0),
                      0
                    ) / filteredSales.length
                  ).toFixed(2)
                : "0.00"
            }`}
            icon={<CreditCard size={24} />}
          />
          <StatCard
            title="Credit Sales"
            value={creditSalesCount}
            icon={<CreditCard size={24} />}
          />
        </div>

        {/* Search */}
        <div className="bg-white p-6 mb-8 border-4 border-black shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
          <form action="/admin-sales" method="get">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="relative flex-1">
                <Search
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-black"
                  size={24}
                  strokeWidth={3}
                />
                <input
                  type="text"
                  name="query"
                  defaultValue={searchQuery}
                  placeholder="SEARCH RECEIPT # OR CREDIT CUSTOMER..."
                  className="w-full pl-14 pr-4 py-4 border-4 border-black text-black font-black placeholder:text-gray-500 uppercase focus:outline-none focus:ring-4 focus:ring-black/20"
                />
              </div>
              <button className="bg-black text-white text-xl font-black py-4 px-8 uppercase border-4 border-black hover:bg-white hover:text-black transition-colors shadow-[4px_4px_0px_0px_rgba(0,0,0,0.2)]">
                Search
              </button>
            </div>
          </form>
        </div>

        {/* Table */}
        <div className="border-4 border-black overflow-hidden shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
          <div className="overflow-x-auto">
            <table className="w-full bg-white">
              <thead className="bg-black border-b-4 border-black">
                <tr>
                  {[
                    "Receipt #",
                    "Store",
                    "Date",
                    "Customer",
                    "Status",
                    "Items",
                    "Total",
                    "Discount",
                    "Final",
                    "Type",
                    "Admin",
                    "Action",
                  ].map((h) => (
                    <th
                      key={h}
                      className="py-5 px-6 text-left text-white font-black text-sm uppercase tracking-wider"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y-4 divide-black">
                {filteredSales.map((sale) => (
                  <tr
                    key={sale.id}
                    className="hover:bg-gray-100 transition-colors"
                  >
                    <td className="py-4 px-6 font-black text-black uppercase">
                      {sale.receipt_number}
                    </td>

                    <td className="py-4 px-6 font-bold text-black">
                      {sale.store?.name || "N/A"}
                    </td>

                    <td className="py-4 px-6">
                      <div className="flex items-center gap-2 font-bold text-black">
                        <Calendar size={18} strokeWidth={3} />
                        {new Date(sale.created_at).toLocaleDateString()}
                      </div>
                    </td>

                    <td className="py-4 px-6">
                      <div className="flex items-center gap-2 font-bold text-black">
                        <User size={18} strokeWidth={3} />
                        {sale.customer?.name || "N/A"}
                      </div>
                    </td>

                    <td className="py-4 px-6">
                      {sale.is_credit_sale ? (
                        <div className="space-y-1">
                          <span className="inline-block border-2 border-black bg-white px-2 py-0.5 text-xs font-black uppercase text-black">
                            Credit
                          </span>
                          <span className="text-xs font-black block text-black uppercase">
                            {sale.credit_customer_name}
                          </span>
                          <span className="text-xs font-black block uppercase">
                            {sale.credit_paid ? (
                              <span className="text-black bg-green-200 px-1 border border-black">
                                PAID
                              </span>
                            ) : (
                              <span className="text-black bg-red-200 px-1 border border-black">
                                UNPAID
                              </span>
                            )}
                          </span>
                        </div>
                      ) : (
                        <span className="font-bold text-black uppercase">
                          Cash
                        </span>
                      )}
                    </td>

                    <td className="py-4 px-6 text-black font-bold">
                      {sale.items?.slice(0, 2).map((item, i) => (
                        <div key={i} className="text-sm">
                          {item.product.name} ({item.quantity})
                        </div>
                      ))}
                    </td>

                    <td className="py-4 px-6 font-bold text-black">
                      Rs {sale.total_amount.toFixed(2)}
                    </td>

                    <td className="py-4 px-6 font-black text-black">
                      {/* Kept negative sign, removed red color */}
                      {sale.discount > 0
                        ? `-${sale.discount.toFixed(2)}`
                        : "0.00"}
                    </td>

                    <td className="py-4 px-6 font-black text-black text-lg">
                      Rs {sale.final_amount.toFixed(2)}
                    </td>

                    <td className="py-4 px-6 font-black uppercase text-black">
                      {sale.payment_type}
                    </td>

                    <td className="py-4 px-6 font-bold text-black uppercase">
                      {sale.is_admin_sale ? "Yes" : "No"}
                    </td>

                    <td className="py-4 px-6">
                      {sale.is_credit_sale && (
                        <button
                          onClick={() => handleEditClick(sale)}
                          className="bg-black text-white hover:bg-white hover:text-black border-2 border-black font-black py-2 px-4 inline-flex items-center gap-2 uppercase text-xs transition-all"
                        >
                          <FileText size={14} />
                          Edit
                        </button>
                      )}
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
    <div className="bg-white p-6 border-4 border-black shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] hover:translate-x-1 hover:translate-y-1 hover:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] transition-all">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-black font-black uppercase text-xs tracking-wider mb-2">
            {title}
          </p>
          <p className="text-3xl font-black text-black break-all leading-none">
            {value}
          </p>
        </div>
        <div className="bg-black text-white p-3 border-2 border-black">
          {icon}
        </div>
      </div>
    </div>
  );
}
