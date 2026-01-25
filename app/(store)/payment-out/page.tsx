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
  vendor_name: string;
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

  useEffect(() => {
    fetchPaymentLogs();
  }, []);

  useEffect(() => {
    filterPayments();
  }, [searchTerm, payments]);

  const fetchPaymentLogs = async () => {
    try {
      const supabase = createClient();

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from("profiles")
        .select("store_id")
        .eq("id", user.id)
        .single();

      if (!profile) return;

      // First get the GRNs for the store
      const { data: grnIds, error: grnError } = await supabase
        .from("grns")
        .select("id")
        .eq("store_id", profile.store_id);

      if (grnError) throw grnError;

      const grnIdsArray = grnIds?.map(grn => grn.id) || [];

      const { data, error } = await supabase
        .from("payment_out_log")
        .select(`
          id,
          po_id,
          grn_id,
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
        `)
        .in("grn_id", grnIdsArray)
        .order("created_at", { ascending: false });

      if (error) throw error;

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

    const filtered = payments.filter(payment =>
      payment.vendor_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      payment.status.toLowerCase().includes(searchTerm.toLowerCase()) ||
      payment.payment_ref?.toLowerCase().includes(searchTerm.toLowerCase()) || false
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
        <div>
          ₹{row.original.total_payable.toLocaleString('en-IN')}
        </div>
      ),
    },
    {
      accessorKey: "amount_paid",
      header: "Amount Paid",
      cell: ({ row }: { row: any }) => (
        <div>
          ₹{row.original.amount_paid.toLocaleString('en-IN')}
        </div>
      ),
    },
    {
      accessorKey: "remaining_balance",
      header: "Remaining Balance",
      cell: ({ row }: { row: any }) => (
        <div>
          ₹{row.original.remaining_balance.toLocaleString('en-IN')}
        </div>
      ),
    },
    {
      accessorKey: "cash_amount",
      header: "Cash Amount",
      cell: ({ row }: { row: any }) => (
        <div>
          ₹{row.original.cash_amount.toLocaleString('en-IN')}
        </div>
      ),
    },
    {
      accessorKey: "bank_amount",
      header: "Bank Amount",
      cell: ({ row }: { row: any }) => (
        <div>
          ₹{row.original.bank_amount.toLocaleString('en-IN')}
        </div>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }: { row: any }) => (
        <Badge className={`${getStatusBadgeVariant(row.original.status)} text-white capitalize`}>
          {row.original.status}
        </Badge>
      ),
    },
    {
      accessorKey: "expected_payment_date",
      header: "Expected Date",
      cell: ({ row }: { row: any }) => (
        <div>
          {row.original.expected_payment_date ? new Date(row.original.expected_payment_date).toLocaleDateString() : "-"}
        </div>
      ),
    },
    {
      accessorKey: "actual_payment_date",
      header: "Actual Payment Date",
      cell: ({ row }: { row: any }) => (
        <div>
          {row.original.actual_payment_date ? new Date(row.original.actual_payment_date).toLocaleDateString() : "-"}
        </div>
      ),
    },
    {
      header: "Actions",
      cell: ({ row }: { row: any }) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => router.push(`/store-receive-purchase/${row.original.grn_id}`)}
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
            <CardTitle className="text-2xl font-bold text-gray-800">
              Payment Out Log
            </CardTitle>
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
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Vendor
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Total Payable
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Amount Paid
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Remaining Balance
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
                      Expected Date
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actual Payment Date
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {filteredPayments.map((payment, index) => (
                    <tr key={index}>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {payment.vendor_name}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        ₹{payment.total_payable.toLocaleString('en-IN')}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        ₹{payment.amount_paid.toLocaleString('en-IN')}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        ₹{payment.remaining_balance.toLocaleString('en-IN')}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        ₹{payment.cash_amount.toLocaleString('en-IN')}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        ₹{payment.bank_amount.toLocaleString('en-IN')}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        <Badge className={`${getStatusBadgeVariant(payment.status)} text-white capitalize`}>
                          {payment.status}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {payment.expected_payment_date ? new Date(payment.expected_payment_date).toLocaleDateString() : "-"}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {payment.actual_payment_date ? new Date(payment.actual_payment_date).toLocaleDateString() : "-"}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => router.push(`/store-receive-purchase/${payment.grn_id}`)}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                      </td>
                    </tr>
                  ))}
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