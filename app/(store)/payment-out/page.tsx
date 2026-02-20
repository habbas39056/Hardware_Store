"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Download, Eye } from "lucide-react";
import { useRouter } from "next/navigation";

interface PaymentOutLog {
  id: string;
  po_id: string | null;
  grn_id: string | null;
  grn_return_id: string | null; // Added for GRN returns
  sales_return_id: string | null; // Added for sales returns
  vendor_name: string; // Will also be used for customer name in returns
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
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    fetchPaymentLogs();
  }, []);

  useEffect(() => {
    filterPayments();
  }, [searchTerm, payments]);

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
          vendor_name,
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
          vendor_name,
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
          vendor_name,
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
        vendor_name: expense.expense_name, // Use expense name as vendor name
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
    if (!searchTerm) {
      setFilteredPayments(payments);
      return;
    }

    const filtered = payments.filter(
      (payment) =>
        payment.vendor_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        payment.status.toLowerCase().includes(searchTerm.toLowerCase()) ||
        payment.payment_ref?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        false,
    );

    setFilteredPayments(filtered);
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

  const columns = [
    {
      accessorKey: "vendor_name",
      header: "Vendor",
    },
    {
      accessorKey: "total_payable",
      header: "Total Payable",
      cell: ({ row }: { row: any }) => (
        <div>Rs{row.original.total_payable.toLocaleString("en-IN")}</div>
      ),
    },
    {
      accessorKey: "amount_paid",
      header: "Amount Paid",
      cell: ({ row }: { row: any }) => (
        <div>Rs{row.original.amount_paid.toLocaleString("en-IN")}</div>
      ),
    },
    {
      accessorKey: "remaining_balance",
      header: "Remaining Balance",
      cell: ({ row }: { row: any }) => (
        <div>Rs{row.original.remaining_balance.toLocaleString("en-IN")}</div>
      ),
    },
    {
      accessorKey: "cash_amount",
      header: "Cash Amount",
      cell: ({ row }: { row: any }) => (
        <div>Rs{row.original.cash_amount.toLocaleString("en-IN")}</div>
      ),
    },
    {
      accessorKey: "bank_amount",
      header: "Bank Amount",
      cell: ({ row }: { row: any }) => (
        <div>Rs{row.original.bank_amount.toLocaleString("en-IN")}</div>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }: { row: any }) => (
        <Badge
          className={`${getStatusBadgeVariant(row.original.status)} text-white capitalize`}
        >
          {row.original.status}
        </Badge>
      ),
    },
    {
      accessorKey: "expected_payment_date",
      header: "Expected Date",
      cell: ({ row }: { row: any }) => (
        <div>
          {row.original.expected_payment_date
            ? new Date(row.original.expected_payment_date).toLocaleDateString()
            : "-"}
        </div>
      ),
    },
    {
      accessorKey: "actual_payment_date",
      header: "Actual Payment Date",
      cell: ({ row }: { row: any }) => (
        <div>
          {row.original.actual_payment_date
            ? new Date(row.original.actual_payment_date).toLocaleDateString()
            : "-"}
        </div>
      ),
    },
    {
      header: "Actions",
      cell: ({ row }: { row: any }) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            router.push(`/store-receive-purchase/${row.original.grn_id}`)
          }
        >
          <Eye className="h-4 w-4" />
        </Button>
      ),
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-6 px-4 sm:px-6 lg:px-8">
      <Card className="shadow-lg">
        <CardHeader className="border-b">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div className="flex flex-col">
              <CardTitle className="text-2xl font-bold text-gray-800">
                Payment Out Log
              </CardTitle>
              <div className="mt-2 flex gap-4">
                <Badge variant="secondary" className="px-3 py-1 text-sm bg-red-50 text-red-700 border-red-200 shadow-sm font-bold">
                  Total Paid Out (Last 24h): Rs {filteredPayments.filter(p => {
                    const paymentDate = new Date(p.created_at);
                    const now = new Date();
                    const hours24 = 24 * 60 * 60 * 1000;
                    return (now.getTime() - paymentDate.getTime()) <= hours24;
                  }).reduce((sum, p) => sum + (p.amount_paid || 0), 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </Badge>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
              <div className="relative">
                <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <Input
                  placeholder="Search payments..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8 w-full sm:w-64"
                />
              </div>
              <Button variant="outline" size="sm">
                <Download className="h-4 w-4 mr-2" />
                Export
              </Button>
            </div>
          </div>
          <p className="text-sm text-gray-600 mt-2">
            Automated log of all outgoing payments to vendors
          </p>
        </CardHeader>
        <CardContent className="p-6">
          <div className="rounded-md border">
            <div className="overflow-auto max-h-[65vh]">
              <table className="min-w-full divide-y divide-gray-200 relative">
                <thead className="bg-gray-50 sticky top-0 z-10 shadow-sm">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Type
                    </th>
                    {isAdmin && (
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Party
                      </th>
                    )}
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Total Amount
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Amount Paid
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Cash Amount
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Bank Amount
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Reference
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Date
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {filteredPayments.map((payment, index) => {
                    const isReturn = payment.sales_return_id !== null;
                    const isGRNReturn = payment.grn_return_id !== null;
                    const isExpense = payment.po_id === null && payment.grn_id === null && payment.sales_return_id === null && payment.grn_return_id === null;
                    let paymentType = "Vendor Payment";

                    if (isReturn) {
                      paymentType = "Return Refund";
                    } else if (isGRNReturn) {
                      paymentType = "GRN Return Refund";
                    } else if (isExpense) {
                      paymentType = "Expense";
                    }

                    let badgeColor = "bg-blue-100 text-blue-800";
                    if (isReturn) {
                      badgeColor = "bg-red-100 text-red-800";
                    } else if (isGRNReturn) {
                      badgeColor = "bg-orange-100 text-orange-800";
                    } else if (isExpense) {
                      badgeColor = "bg-purple-100 text-purple-800";
                    }

                    return (
                      <tr key={index}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          <span
                            className={`px-2 py-1 rounded-full text-xs font-medium ${badgeColor}`}
                          >
                            {paymentType}
                          </span>
                        </td>
                        {isAdmin && (
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {payment.grn_return_id ? "GRN Return" : payment.vendor_name}
                          </td>
                        )}
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          Rs{payment.total_payable.toLocaleString("en-IN")}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          Rs{payment.amount_paid.toLocaleString("en-IN")}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          Rs{payment.cash_amount.toLocaleString("en-IN")}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          Rs{payment.bank_amount.toLocaleString("en-IN")}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                          <Badge
                            className={`${getStatusBadgeVariant(payment.status)} text-white capitalize`}
                          >
                            {payment.status}
                          </Badge>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {payment.payment_ref ||
                            (payment.grn_return_id
                              ? `GRN Return #${payment.grn_return_id.substring(0, 8)}...`
                              : payment.sales_return_id
                                ? `Return #${payment.sales_return_id.substring(0, 8)}...`
                                : payment.po_id
                                  ? `PO #${payment.po_id.substring(0, 8)}...`
                                  : payment.grn_id
                                    ? `GRN #${payment.grn_id.substring(0, 8)}...`
                                    : `-`)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {new Date(payment.created_at).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              if (isGRNReturn) {
                                // For GRN returns, we need to get the GRN ID from the purchase_returns table
                                const fetchAndNavigate = async () => {
                                  try {
                                    const supabase = createClient();
                                    const { data, error } = await supabase
                                      .from("purchase_returns")
                                      .select("grn_id")
                                      .eq("id", payment.grn_return_id)
                                      .single();

                                    if (error) throw error;
                                    if (data?.grn_id) {
                                      router.push(
                                        `/store-grn/${data.grn_id}`,
                                      );
                                    }
                                  } catch (err) {
                                    console.error(
                                      "Error navigating to GRN:",
                                      err,
                                    );
                                  }
                                };
                                fetchAndNavigate();
                              } else if (isReturn) {
                                // For sales returns, we need to get the sale ID from the sales_returns table
                                const fetchAndNavigate = async () => {
                                  try {
                                    const supabase = createClient();
                                    const { data, error } = await supabase
                                      .from("sales_returns")
                                      .select("sale_id")
                                      .eq("id", payment.sales_return_id)
                                      .single();

                                    if (error) throw error;
                                    if (data?.sale_id) {
                                      router.push(
                                        `/store-sales/view/${data.sale_id}`,
                                      );
                                    }
                                  } catch (err) {
                                    console.error(
                                      "Error navigating to sale:",
                                      err,
                                    );
                                  }
                                };
                                fetchAndNavigate();
                              } else if (isExpense) {
                                // For expenses, navigate to the expense page
                                router.push('/expense-cashbook');
                              } else {
                                router.push(
                                  `/store-grn/${payment.grn_id}`,
                                );
                              }
                            }}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default PaymentOutPage;
