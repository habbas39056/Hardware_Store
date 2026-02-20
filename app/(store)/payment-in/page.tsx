"use client";

import { useState, useEffect, useMemo } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Eye, Banknote, Landmark, Wallet, User } from "lucide-react";
import { useRouter } from "next/navigation";

interface PaymentInLog {
  id: string;
  sale_id: string;
  receipt_number: string;
  cash_amount: number;
  bank_amount: number;
  total_amount: number; // This is the SPECIFIC payment made in this transaction
  created_at: string;
  sales: {
    customer_name: string;
    final_amount: number; // Total bill after discount
    credit_amount_paid: number; // Total money received for this sale across all history
    is_advance_sale: boolean;
    is_credit_sale: boolean;
    advance_remaining_balance: number;
  } | null;
}

const PaymentInPage = () => {
  const router = useRouter();
  const [payments, setPayments] = useState<PaymentInLog[]>([]);
  const [filteredPayments, setFilteredPayments] = useState<PaymentInLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    fetchPaymentLogs();
  }, []);

  useEffect(() => {
    filterPayments();
  }, [searchTerm, payments]);

  // 1. CALCULATE TODAY'S STATS (Only sums money received TODAY)
  // 1. CALCULATE TODAY'S ACTUAL COLLECTION (Only sums money received TODAY)
  const stats = useMemo(() => {
    // Standardized local date for comparison
    const todayStr = new Date().toLocaleDateString("en-PK");

    return payments.reduce(
      (acc, curr) => {
        const logDate = new Date(curr.created_at).toLocaleDateString("en-PK");

        if (logDate === todayStr) {
          // IMPORTANT: We sum the "Received Now" column (total_amount from the log)
          // This ensures that if you add 2 Rs in edit, ONLY 2 Rs is added to the Grand Total.
          const amountReceivedInThisEntry = Number(curr.total_amount || 0);
          const cashPortion = Number(curr.cash_amount || 0);
          const bankPortion = Number(curr.bank_amount || 0);

          acc.cash += cashPortion;
          acc.bank += bankPortion;
          acc.total += amountReceivedInThisEntry;

          // Check if this payment is for an advance sale
          if (curr.sales?.is_advance_sale) {
            acc.advance += amountReceivedInThisEntry;
          } else if (curr.sales?.is_credit_sale) {
            acc.credit += amountReceivedInThisEntry;
          } else {
            acc.regular += amountReceivedInThisEntry;
          }
        }
        return acc;
      },
      { cash: 0, bank: 0, total: 0, advance: 0, credit: 0, regular: 0 },
    );
  }, [payments]);

  const fetchPaymentLogs = async () => {
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from("profiles")
        .select("store_id")
        .eq("id", user.id)
        .single();
      if (!profile) return;

      const { data, error } = await supabase
        .from("payment_in_log")
        .select(
          `
          *,
          sales!inner (
            customer_name,
            final_amount,
            credit_amount_paid,
            is_advance_sale,
            is_credit_sale,
            advance_remaining_balance,
            store_id
          )
        `,
        )
        .eq("sales.store_id", profile.store_id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setPayments(data || []);
    } catch (error) {
      console.error("Error:", error);
    } finally {
      setLoading(false);
    }
  };

  const filterPayments = () => {
    const filtered = payments.filter(
      (p) =>
        p.receipt_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.sales?.customer_name
          ?.toLowerCase()
          .includes(searchTerm.toLowerCase()),
    );
    setFilteredPayments(filtered);
  };

  if (loading)
    return (
      <div className="p-20 text-center font-black uppercase text-2xl">
        Loading Ledger...
      </div>
    );

  return (
    <div className="container mx-auto py-8 px-4 space-y-6 bg-white min-h-screen text-black font-sans">
      {/* SUMMARY CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-6 gap-0 border-2 border-black divide-y-2 md:divide-y-0 md:divide-x-2 divide-black shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] mb-4">
        <div className="p-6 bg-black text-white">
          <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">
            Total Collection Today
          </p>
          <p className="text-2xl font-black italic">
            Rs {stats.total.toLocaleString()}
          </p>
        </div>
        <div className="p-6 bg-white">
          <p className="text-[10px] font-black uppercase tracking-widest text-gray-500">
            Today's Cash Collection
          </p>
          <p className="text-2xl font-black italic">
            Rs {stats.cash.toLocaleString()}
          </p>
        </div>
        <div className="p-6 bg-white">
          <p className="text-[10px] font-black uppercase tracking-widest text-gray-500">
            Today's Bank Collection
          </p>
          <p className="text-2xl font-black italic">
            Rs {stats.bank.toLocaleString()}
          </p>
        </div>
        <div className="p-6 bg-gradient-to-r from-blue-500 to-blue-600 text-white">
          <p className="text-[10px] font-black uppercase tracking-widest text-gray-200">
            Regular Sales
          </p>
          <p className="text-2xl font-black italic">
            Rs {stats.regular.toLocaleString()}
          </p>
        </div>
        <div className="p-6 bg-gradient-to-r from-orange-500 to-orange-600 text-white">
          <p className="text-[10px] font-black uppercase tracking-widest text-gray-200">
            Credit Received
          </p>
          <p className="text-2xl font-black italic">
            Rs {stats.credit.toLocaleString()}
          </p>
        </div>
        <div className="p-6 bg-gradient-to-r from-purple-500 to-purple-600 text-white">
          <p className="text-[10px] font-black uppercase tracking-widest text-gray-200">
            Advance Received
          </p>
          <p className="text-2xl font-black italic">
            Rs {stats.advance.toLocaleString()}
          </p>
        </div>
      </div>

      {/* SEARCH BOX */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-white h-5 w-5" />
        <Input
          className="w-full pl-12 py-7 text-white border-2 border-black rounded-none font-black uppercase text-lg focus:ring-0 outline-none"
          placeholder="SEARCH CUSTOMER OR RECEIPT..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      {/* THE TABLE */}
      <div className="border-2 border-black bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-black text-white uppercase text-[10px] tracking-widest font-black">
                <th className="p-4 border-r border-white/20">Date/Time</th>
                <th className="p-4 border-r border-white/20">Customer</th>
                <th className="p-4 border-r border-white/20">Receipt</th>
                <th className="p-4 border-r border-white/20 text-center">Type</th>
                <th className="p-4 text-right border-r border-white/20">
                  Total Bill
                </th>
                <th className="p-4 text-right border-r border-white/20 bg-green-900">
                  Received Now
                </th>
                <th className="p-4 text-right bg-red-600 text-white font-black">
                  Balance Due
                </th>
                <th className="p-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-black">
              {filteredPayments.map((p) => {
                const finalAmount = Number(p.sales?.final_amount || 0);

                // CORRECT BALANCE DUE CALCULATION based on sale type
                let balanceDue = 0;
                if (p.sales?.is_advance_sale) {
                  // For advance sales, use the remaining balance field
                  balanceDue = Number(p.sales?.advance_remaining_balance || 0);
                } else if (p.sales?.is_credit_sale) {
                  // For credit sales, balance is final_amount minus total amount paid
                  const totalPaidSoFar = Number(p.sales?.credit_amount_paid || 0);
                  balanceDue = Math.max(0, finalAmount - totalPaidSoFar);
                } else {
                  // For regular sales, balance is final_amount minus total paid (cash + bank)
                  const totalPaidSoFar = Number(p.cash_amount || 0) + Number(p.bank_amount || 0);
                  balanceDue = Math.max(0, finalAmount - totalPaidSoFar);
                }

                // Determine sale type for display
                let saleType = "Regular";
                let typeColor = "bg-gray-200 text-gray-800";
                if (p.sales?.is_advance_sale) {
                  saleType = "Advance";
                  typeColor = "bg-purple-200 text-purple-800";
                } else if (p.sales?.is_credit_sale) {
                  saleType = "Credit";
                  typeColor = "bg-orange-200 text-orange-800";
                }

                return (
                  <tr
                    key={p.id}
                    className="hover:bg-gray-100 transition-colors"
                  >
                    <td className="p-4 text-xs font-bold whitespace-nowrap">
                      {new Date(p.created_at).toLocaleString("en-PK", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-2 font-black uppercase text-xs">
                        <User size={14} strokeWidth={3} />
                        {p.sales?.customer_name || "Walk-in"}
                      </div>
                    </td>
                    <td className="p-4 font-black text-xs uppercase text-blue-600 border-r border-black/10">
                      {p.receipt_number}
                    </td>
                    <td className="p-4 text-center uppercase text-xs font-black">
                      <span className={`px-2 py-1 rounded-full text-[8px] ${typeColor}`}>
                        {saleType}
                      </span>
                    </td>
                    <td className="p-4 text-right text-xs font-bold text-gray-400 border-r border-black/10">
                      Rs {finalAmount.toLocaleString()}
                    </td>
                    <td className="p-4 text-right font-black text-sm text-green-600 bg-green-50 border-r border-black/10">
                      + Rs {p.total_amount.toLocaleString()}
                    </td>
                    <td className="p-4 text-right font-black text-base bg-red-50 text-red-600 border-r border-black italic">
                      Rs {balanceDue.toLocaleString()}
                    </td>
                    <td className="p-4 text-center">
                      <button
                        onClick={() =>
                          router.push(`/store-sales/view/${p.sale_id}`)
                        }
                        className="bg-black text-white px-5 py-2 text-[10px] font-black uppercase hover:bg-gray-800 transition-all border-b-4 border-r-4 border-gray-600 active:translate-y-1 active:border-0"
                      >
                        Details
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {filteredPayments.length === 0 && (
        <div className="py-20 text-center border-2 border-dashed border-black">
          <p className="font-black uppercase opacity-20 text-4xl italic">
            No Transactions Found
          </p>
        </div>
      )}
    </div>
  );
};

export default PaymentInPage;
