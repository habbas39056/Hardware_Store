"use client";

import { useState, useEffect, useMemo } from "react";
import { createClient } from "@/lib/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Download, Eye, Calendar, FileText } from "lucide-react";
import { useRouter } from "next/navigation";

interface PaymentOutLog {
  id: string;
  po_id: string | null;
  grn_id: string | null;
  grn_return_id: string | null; // Added for GRN returns
  sales_return_id: string | null; // Added for sales returns
  total_payable: number;
  amount_paid: number;
  remaining_balance: number;
  cash_amount: number;
  bank_amount: number;
  status: "pending" | "paid" | "partial" | "overdue";
  payment_ref: string | null;
  expected_payment_date: string | null;
  actual_payment_date: string | null;
  created_at: string;
}

const PaymentOutPage = () => {
  const router = useRouter();
  const [payments, setPayments] = useState<PaymentOutLog[]>([]);
  const [filteredPayments, setFilteredPayments] = useState<PaymentOutLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [storeName, setStoreName] = useState("HARDWARE STORE");

  useEffect(() => {
    fetchPaymentLogs();
  }, []);

  useEffect(() => {
    filterPayments();
  }, [searchTerm, dateFilter, payments]);

  // 1. CALCULATE TOTALS
  const stats = useMemo(() => {
    return payments.reduce(
      (acc, curr) => {
        const amount = Number(curr.amount_paid || 0);
        const cash = Number(curr.cash_amount || 0);
        const bank = Number(curr.bank_amount || 0);

        acc.total += amount;
        acc.cash += cash;
        acc.bank += bank;

        const isReturn = curr.sales_return_id !== null;
        const isGRNReturn = curr.grn_return_id !== null;
        const isExpense = curr.po_id === null && curr.grn_id === null && curr.sales_return_id === null && curr.grn_return_id === null;

        if (isReturn || isGRNReturn) {
          acc.refunds += amount;
        } else if (isExpense) {
          acc.expenses += amount;
        } else {
          acc.grnPayments += amount;
        }

        return acc;
      },
      { total: 0, cash: 0, bank: 0, grnPayments: 0, refunds: 0, expenses: 0 }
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
        .select("store_id, role")
        .eq("id", user.id)
        .single();

      if (!profile) return;
      if (profile.role === "admin") setIsAdmin(true);

      // Fetch store name
      const { data: storeData } = await supabase
        .from("stores")
        .select("name")
        .eq("id", profile.store_id)
        .single();
      if (storeData) setStoreName(storeData.name);

      // Get GRN IDs for the store first
      const { data: grnIds, error: grnIdError } = await supabase
        .from("grns")
        .select("id")
        .eq("store_id", profile.store_id);

      if (grnIdError) throw grnIdError;

      // Get sales return IDs for the store first
      const { data: saleIds, error: saleIdError } = await supabase
        .from("sales")
        .select("id")
        .eq("store_id", profile.store_id);

      if (saleIdError) throw saleIdError;

      const { data: salesReturnIds, error: returnIdError } = await supabase
        .from("sales_returns")
        .select("id")
        .in("sale_id", saleIds?.map((s) => s.id) || []);

      if (returnIdError) throw returnIdError;

      // Get GRN return IDs for the store first
      const { data: grnReturnIds, error: grnReturnIdError } = await supabase
        .from("purchase_returns")
        .select("id")
        .in("grn_id", grnIds?.map((g) => g.id) || []);

      if (grnReturnIdError) throw grnReturnIdError;

      // Query for payment_out_log entries related to GRNs
      const { data: grnPayments, error: grnError } = await supabase
        .from("payment_out_log")
        .select(
          `
          id,
          po_id,
          grn_id,
          grn_return_id,
          sales_return_id,
          total_payable,
          amount_paid,
          remaining_balance,
          cash_amount,
          bank_amount,
          status,
          payment_ref,
          expected_payment_date,
          actual_payment_date,
          created_at
        `,
        )
        .not("grn_id", "is", null)
        .is("grn_return_id", null) // Exclude GRN returns (they have their own column)
        .in("grn_id", grnIds?.map((g) => g.id) || [])
        .order("created_at", { ascending: false });

      if (grnError) throw grnError;

      // Query for payment_out_log entries related to GRN returns
      const { data: grnReturnPayments, error: grnReturnError } = await supabase
        .from("payment_out_log")
        .select(
          `
          id,
          po_id,
          grn_id,
          grn_return_id,
          sales_return_id,
          total_payable,
          amount_paid,
          remaining_balance,
          cash_amount,
          bank_amount,
          status,
          payment_ref,
          expected_payment_date,
          actual_payment_date,
          created_at
        `,
        )
        .not("grn_return_id", "is", null)
        .in("grn_return_id", grnReturnIds?.map((r) => r.id) || [])
        .order("created_at", { ascending: false });

      if (grnReturnError) throw grnReturnError;

      // Query for payment_out_log entries related to sales returns
      const { data: returnPayments, error: returnError } = await supabase
        .from("payment_out_log")
        .select(
          `
          id,
          po_id,
          grn_id,
          grn_return_id,
          sales_return_id,
          total_payable,
          amount_paid,
          remaining_balance,
          cash_amount,
          bank_amount,
          status,
          payment_ref,
          expected_payment_date,
          actual_payment_date,
          created_at
        `,
        )
        .not("sales_return_id", "is", null)
        .in("sales_return_id", salesReturnIds?.map((r) => r.id) || [])
        .order("created_at", { ascending: false });

      if (returnError) throw returnError;

      // Query for expense_cashbook entries
      const { data: expensePayments, error: expenseError } = await supabase
        .from("expense_cashbook")
        .select(
          `
          id,
          expense_name,
          amount,
          payment_method,
          date_spent,
          description,
          created_at
        `,
        )
        .eq("store_id", profile.store_id)
        .order("date_spent", { ascending: false });

      if (expenseError) throw expenseError;

      // Transform expense entries to match the PaymentOutLog interface
      const transformedExpenses = expensePayments?.map((expense) => ({
        id: expense.id,
        po_id: null,
        grn_id: null,
        grn_return_id: null, // Added missing property
        sales_return_id: null,
        total_payable: parseFloat(expense.amount) || 0,
        amount_paid: parseFloat(expense.amount) || 0,
        remaining_balance: 0, // Expenses are typically paid immediately
        cash_amount: expense.payment_method === 'cash' ? parseFloat(expense.amount) || 0 : 0,
        bank_amount: expense.payment_method !== 'cash' ? parseFloat(expense.amount) || 0 : 0,
        status: "paid", // Expenses are typically paid immediately
        payment_ref: `Expense: ${expense.description || ''}`.trim(),
        expected_payment_date: expense.date_spent,
        actual_payment_date: expense.date_spent,
        created_at: expense.created_at,
      })) || [];

      // Combine all arrays
      const data = profile.role === "admin"
        ? [...(grnPayments || []), ...(grnReturnPayments || []), ...(returnPayments || []), ...transformedExpenses]
        : [...(returnPayments || []), ...transformedExpenses];

      // Sort combined data by created_at in descending order
      data.sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );

      setPayments(data || []);
    } catch (error) {
      console.error("Error fetching payment logs:", error);
    } finally {
      setLoading(false);
    }
  };

  const filterPayments = () => {
    const filtered = payments.filter((payment) => {
      const matchesSearch = !searchTerm
        ? true
        : payment.status.toLowerCase().includes(searchTerm.toLowerCase()) ||
          payment.payment_ref?.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesDate = !dateFilter
        ? true
        : new Date(payment.created_at).toLocaleDateString("en-CA") === dateFilter;

      return matchesSearch && matchesDate;
    });

    setFilteredPayments(filtered);
  };

  const handleDownloadPDF = () => {
    window.print();
  };

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case "paid":
        return "bg-green-500";
      case "pending":
        return "bg-yellow-500";
      case "partial":
        return "bg-orange-500";
      case "overdue":
        return "bg-red-500";
      default:
        return "bg-gray-500";
    }
  };



  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 px-4 space-y-6 bg-white min-h-screen text-black font-sans">
      {/* PRINT ONLY HEADER */}
      <div className="hidden print:block mb-8 border-b-4 border-black pb-4">
        <div className="flex justify-between items-end">
          <div>
            <h1 className="text-4xl font-black uppercase tracking-tighter">
              {storeName}
            </h1>
            <p className="text-xl font-bold uppercase italic text-gray-600">
              Payment Disbursement Ledger
            </p>
          </div>
          <div className="text-right font-black uppercase text-xs">
            <p>Generated: {new Date().toLocaleString("en-PK")}</p>
            {dateFilter && <p>Filter Date: {dateFilter}</p>}
            {searchTerm && <p>Search: {searchTerm}</p>}
          </div>
        </div>
      </div>

      {/* SUMMARY CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-6 gap-0 border-2 border-black divide-y-2 md:divide-y-0 md:divide-x-2 divide-black shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] mb-4 print:hidden">
        <div className="p-6 bg-black text-white">
          <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">
            Total Paid Out
          </p>
          <p className="text-2xl font-black italic">
            Rs {stats.total.toLocaleString()}
          </p>
        </div>
        <div className="p-6 bg-white border-black">
          <p className="text-[10px] font-black uppercase tracking-widest text-gray-500">
            Total Cash Out
          </p>
          <p className="text-2xl font-black italic">
            Rs {stats.cash.toLocaleString()}
          </p>
        </div>
        <div className="p-6 bg-white border-black">
          <p className="text-[10px] font-black uppercase tracking-widest text-gray-500">
            Total Bank Out
          </p>
          <p className="text-2xl font-black italic">
            Rs {stats.bank.toLocaleString()}
          </p>
        </div>
        <div className="p-6 bg-blue-600 text-white">
          <p className="text-[10px] font-black uppercase tracking-widest text-blue-200">
            GRN Payments
          </p>
          <p className="text-2xl font-black italic">
            Rs {stats.grnPayments.toLocaleString()}
          </p>
        </div>
        <div className="p-6 bg-orange-600 text-white">
          <p className="text-[10px] font-black uppercase tracking-widest text-orange-200">
            Refunds Given
          </p>
          <p className="text-2xl font-black italic">
            Rs {stats.refunds.toLocaleString()}
          </p>
        </div>
        <div className="p-6 bg-purple-600 text-white">
          <p className="text-[10px] font-black uppercase tracking-widest text-purple-200">
            Expenses
          </p>
          <p className="text-2xl font-black italic">
            Rs {stats.expenses.toLocaleString()}
          </p>
        </div>
      </div>

      {/* CONTROLS */}
      <div className="flex flex-col md:flex-row gap-4 print:hidden">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-black h-5 w-5" />
          <Input
            className="w-full pl-12 py-7 text-black border-2 border-black rounded-none font-black uppercase text-lg focus:ring-0 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] outline-none placeholder:text-gray-400 bg-white"
            placeholder="SEARCH STATUS OR REFERENCE..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="relative">
          <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 text-black h-5 w-5 pointer-events-none" />
          <input
            type="date"
            className="h-full pl-12 pr-4 py-4 border-2 border-black rounded-none font-black uppercase text-sm focus:ring-0 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] outline-none bg-white min-w-[200px]"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
          />
        </div>

        <Button
          onClick={handleDownloadPDF}
          className="h-full py-7 px-8 bg-black text-white border-2 border-black rounded-none font-black uppercase text-lg hover:bg-gray-800 flex items-center gap-2 shadow-[4px_4px_0px_0px_rgba(0,0,0,0.5)] active:translate-y-0.5 active:shadow-none transition-all"
        >
          <Download size={24} strokeWidth={3} />
          PDF
        </Button>
      </div>

      {/* THE TABLE */}
      <div className="border-2 border-black bg-white shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-black text-white uppercase text-[10px] tracking-widest font-black">
                <th className="p-4 border-r border-white/20 whitespace-nowrap">Type</th>
                <th className="p-4 border-r border-white/20 text-right">Total Payable</th>
                <th className="p-4 border-r border-white/20 text-right bg-red-600/20">Amount Paid</th>
                <th className="p-4 border-r border-white/20 text-right bg-gray-800">Cash Part</th>
                <th className="p-4 border-r border-white/20 text-right bg-gray-700">Bank Part</th>
                <th className="p-4 border-r border-white/20 text-center">Status</th>
                <th className="p-4 border-r border-white/20">Reference</th>
                <th className="p-4 border-r border-white/20">Date</th>
                <th className="p-4 text-center print:hidden">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-black">
              {filteredPayments.map((payment, index) => {
                const isReturn = payment.sales_return_id !== null;
                const isGRNReturn = payment.grn_return_id !== null;
                const isExpense = payment.po_id === null && payment.grn_id === null && payment.sales_return_id === null && payment.grn_return_id === null;
                
                let paymentType = "GRN Payment";
                let badgeColor = "bg-blue-200 text-blue-900";

                if (isReturn) {
                  paymentType = "Refund";
                  badgeColor = "bg-red-200 text-red-900";
                } else if (isGRNReturn) {
                  paymentType = "GRN-R";
                  badgeColor = "bg-orange-200 text-orange-900";
                } else if (isExpense) {
                  paymentType = "Expense";
                  badgeColor = "bg-purple-200 text-purple-900";
                }

                return (
                  <tr key={index} className="hover:bg-gray-100 transition-colors">
                    <td className="p-4 whitespace-nowrap text-[10px] font-black uppercase">
                      <span className={`px-2 py-1 border border-black/10 rounded-none ${badgeColor}`}>
                        {paymentType}
                      </span>
                    </td>
                    <td className="p-4 text-right text-xs font-bold text-gray-400 border-r border-black/10">
                      Rs {payment.total_payable.toLocaleString()}
                    </td>
                    <td className="p-4 text-right font-black text-sm text-red-600 bg-red-50 border-r border-black/10">
                      - Rs {payment.amount_paid.toLocaleString()}
                    </td>
                    <td className="p-4 text-right text-[10px] font-black text-gray-600 border-r border-black/10 bg-gray-50/50">
                      Rs {payment.cash_amount.toLocaleString()}
                    </td>
                    <td className="p-4 text-right text-[10px] font-black text-gray-500 border-r border-black/10 bg-gray-50/50">
                      Rs {payment.bank_amount.toLocaleString()}
                    </td>
                    <td className="p-4 text-center">
                      <Badge className={`${getStatusBadgeVariant(payment.status)} text-white font-black uppercase text-[8px] rounded-none border border-black/20`}>
                        {payment.status}
                      </Badge>
                    </td>
                    <td className="p-4 text-xs font-black uppercase max-w-[150px] truncate border-r border-black/10">
                      {payment.payment_ref || "-"}
                    </td>
                    <td className="p-4 whitespace-nowrap text-[10px] font-black border-r border-black/10 uppercase italic">
                      {new Date(payment.created_at).toLocaleString("en-PK", { dateStyle: "short", timeStyle: "short" })}
                    </td>
                    <td className="p-4 text-center print:hidden border-l border-black/10">
                      <button
                        className="bg-black text-white px-4 py-2 text-[10px] font-black uppercase hover:bg-gray-800 transition-all border-b-4 border-r-4 border-gray-600 active:translate-y-1 active:border-0"
                        onClick={() => {
                          if (isGRNReturn) {
                            const fetchAndNavigate = async () => {
                              try {
                                const supabase = createClient();
                                const { data, error } = await supabase
                                  .from("purchase_returns")
                                  .select("grn_id")
                                  .eq("id", payment.grn_return_id)
                                  .single();
                                if (error) throw error;
                                if (data?.grn_id) router.push(`/store-grn/${data.grn_id}`);
                              } catch (err) { console.error(err); }
                            };
                            fetchAndNavigate();
                          } else if (isReturn) {
                            const fetchAndNavigate = async () => {
                              try {
                                const supabase = createClient();
                                const { data, error } = await supabase
                                  .from("sales_returns")
                                  .select("sale_id")
                                  .eq("id", payment.sales_return_id)
                                  .single();
                                if (error) throw error;
                                if (data?.sale_id) router.push(`/store-sales/view/${data.sale_id}`);
                              } catch (err) { console.error(err); }
                            };
                            fetchAndNavigate();
                          } else if (isExpense) {
                            router.push('/expense-cashbook');
                          } else {
                            router.push(`/store-grn/${payment.grn_id}`);
                          }
                        }}
                      >
                        VIEW
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <style jsx global>{`
        @media print {
          @page {
            size: A4 landscape;
            margin: 10mm;
          }
          body {
            background: white !important;
            color: black !important;
          }
          nav, footer, .print\\:hidden, .print\\:hidden * {
            display: none !important;
          }
          .container {
            max-width: 100% !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          .shadow-\\[8px_8px_0px_0px_rgba\\(0\\,0\\,0\\,1\\)\\] {
            box-shadow: none !important;
            border: 1px solid black !important;
          }
          .shadow-\\[4px_4px_0px_0px_rgba\\(0\\,0\\,0\\,0\\.5\\)\\] {
             box-shadow: none !important;
          }
          .overflow-x-auto, .overflow-hidden {
            overflow: visible !important;
            height: auto !important;
          }
          table {
            border-collapse: collapse !important;
            width: 100% !important;
            page-break-inside: auto;
          }
          th, td {
            border: 1px solid black !important;
            padding: 8px !important;
            font-size: 10px !important;
          }
          th {
            background-color: #000 !important;
            color: white !important;
            -webkit-print-color-adjust: exact;
          }
          .bg-green-500, .bg-yellow-500, .bg-orange-500, .bg-red-500, .bg-blue-100, .bg-red-100, .bg-orange-100, .bg-purple-100, .bg-red-50 {
            -webkit-print-color-adjust: exact;
          }
          tr {
            page-break-inside: avoid;
            page-break-after: auto;
          }
        }
      `}</style>

      {filteredPayments.length === 0 && (
        <div className="py-20 text-center border-2 border-dashed border-black mt-8">
          <p className="font-black uppercase opacity-20 text-4xl italic">
            No Outgoing Payments Found
          </p>
        </div>
      )}
    </div>
  );
};

export default PaymentOutPage;
