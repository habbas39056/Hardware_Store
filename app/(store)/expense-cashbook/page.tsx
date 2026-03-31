"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Search,
  Plus,
  FileText,
  Calendar,
  User,
  Receipt,
  Trash2,
} from "lucide-react";
import { CreditManagementForm } from "./credit-management-form";

interface ExpenseCashbook {
  id: string;
  expense_name: string;
  amount: number;
  category: string;
  payment_method: string;
  date_spent: string;
  description: string;
  expense_type: string;
  created_by_name: string;
}

const ExpenseCashbookPage = () => {
  const [expenses, setExpenses] = useState<ExpenseCashbook[]>([]);
  const [filteredExpenses, setFilteredExpenses] = useState<ExpenseCashbook[]>(
    [],
  );
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [storeId, setStoreId] = useState<string | null>(null);
  const [expenseData, setExpenseData] = useState({
    expenseName: "",
    amount: "",
    category: "",
    paymentMethod: "",
    expenseType: "",
    dateSpent: new Date().toISOString().split("T")[0],
    description: "",
  });

  useEffect(() => {
    const fetchProfileAndExpenses = async () => {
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

        if (profile?.store_id) {
          setStoreId(profile.store_id);
        }

        fetchExpenses(profile?.store_id);
      } catch (error) {
        console.error("Error fetching profile:", error);
        setLoading(false);
      }
    };

    fetchProfileAndExpenses();
  }, []);

  useEffect(() => {
    filterExpenses();
  }, [searchTerm, expenses]);

  const fetchExpenses = async (storeIdParam?: string) => {
    try {
      const supabase = createClient();

      // Use the passed storeId or get it from state if not provided
      const effectiveStoreId = storeIdParam || storeId;
      if (!effectiveStoreId) return;

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("expense_cashbook")
        .select(
          `
          id,
          expense_name,
          amount,
          category,
          payment_method,
          date_spent,
          description,
          expense_type,
          created_by,
          profiles (full_name)
        `,
        )
        .eq("store_id", effectiveStoreId)
        .order("date_spent", { ascending: false });

      if (error) throw error;

      if (data) {
        const formattedData = data.map((expense) => ({
          id: expense.id,
          expense_name: expense.expense_name,
          amount: parseFloat(expense.amount) || 0,
          category: expense.category,
          payment_method: expense.payment_method,
          expense_type: expense.expense_type || "other",
          date_spent: expense.date_spent,
          description: expense.description,
          created_by_name: expense.profiles?.[0]?.full_name ?? "Unknown",
        }));
        setExpenses(formattedData);
      }
    } catch (error) {
      console.error("Error fetching expenses:", error);
    } finally {
      setLoading(false);
    }
  };

  const filterExpenses = () => {
    if (!searchTerm) {
      setFilteredExpenses(expenses);
      return;
    }

    const filtered = expenses.filter(
      (expense) =>
        expense.expense_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        expense.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
        expense.expense_type.toLowerCase().includes(searchTerm.toLowerCase()) ||
        expense.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        false,
    );

    setFilteredExpenses(filtered);
  };

  const handleSubmitExpense = async () => {
    try {
      const supabase = createClient();

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      if (!storeId) return;

      const { error } = await supabase.from("expense_cashbook").insert({
        expense_name: expenseData.expenseName,
        amount: parseFloat(expenseData.amount),
        category: expenseData.category,
        payment_method: expenseData.paymentMethod,
        expense_type: expenseData.expenseType || "other",
        date_spent: expenseData.dateSpent,
        description: expenseData.description,
        store_id: storeId,
        created_by: user.id,
      });

      if (error) throw error;

      alert("Expense added successfully!");
      setIsDialogOpen(false);
      setExpenseData({
        expenseName: "",
        amount: "",
        category: "",
        paymentMethod: "",
        expenseType: "",
        dateSpent: new Date().toISOString().split("T")[0],
        description: "",
      });

      // Refresh data
      fetchExpenses();
    } catch (error) {
      console.error("Error adding expense:", error);
      alert("Error adding expense: " + (error as Error).message);
    }
  };

  const handleDeleteExpense = async (id: string) => {
    if (!confirm("Are you sure you want to delete this expense?")) return;

    try {
      const supabase = createClient();

      const { error } = await supabase
        .from("expense_cashbook")
        .delete()
        .eq("id", id);

      if (error) throw error;

      alert("Expense deleted successfully!");
      fetchExpenses(storeId || undefined); // Refresh data
    } catch (error) {
      console.error("Error deleting expense:", error);
      alert("Error deleting expense: " + (error as Error).message);
    }
  };

  const columns = [
    {
      accessorKey: "expense_name",
      header: "Expense Name",
    },
    {
      accessorKey: "amount",
      header: "Amount",
      cell: ({ row }: { row: any }) => (
        <div>Rs{row.original.amount.toLocaleString("en-IN")}</div>
      ),
    },
    {
      accessorKey: "category",
      header: "Category",
    },
    {
      accessorKey: "payment_method",
      header: "Payment Method",
    },
    {
      accessorKey: "date_spent",
      header: "Date",
      cell: ({ row }: { row: any }) => (
        <div>{new Date(row.original.date_spent).toLocaleDateString()}</div>
      ),
    },
    {
      accessorKey: "description",
      header: "Description",
    },
    {
      accessorKey: "created_by_name",
      header: "Created By",
    },
    {
      header: "Actions",
      cell: ({ row }: { row: any }) => (
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleDeleteExpense(row.original.id)}
            className="text-red-600 hover:text-red-800"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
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
              Expense & Cashbook
            </CardTitle>
            <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
              <div className="relative">
                <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <Input
                  placeholder="Search expenses..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8 w-full sm:w-64 border-2 border-black rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] focus:ring-0"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <CreditManagementForm storeId={storeId || ""} />
                <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                  <DialogTrigger asChild>
                    <Button className="bg-black text-white border-2 border-black rounded-none hover:bg-gray-800 font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-y-0.5 active:shadow-none transition-all">
                      <Plus className="h-4 w-4 mr-2" />
                      Add Expense
                    </Button>
                  </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add New Expense</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="expenseName">Expense Name</Label>
                      <Input
                        id="expenseName"
                        value={expenseData.expenseName}
                        onChange={(e) =>
                          setExpenseData({
                            ...expenseData,
                            expenseName: e.target.value,
                          })
                        }
                        placeholder="Enter expense name..."
                      />
                    </div>
                    <div>
                      <Label htmlFor="amount">Amount (Rs)</Label>
                      <Input
                        id="amount"
                        type="number"
                        value={expenseData.amount}
                        onChange={(e) =>
                          setExpenseData({
                            ...expenseData,
                            amount: e.target.value,
                          })
                        }
                        placeholder="Enter amount..."
                      />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <Label htmlFor="category">Category</Label>
                        <Select
                          value={expenseData.category}
                          onValueChange={(value) =>
                            setExpenseData({ ...expenseData, category: value })
                          }
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select category" />
                          </SelectTrigger>
                          <SelectContent className="bg-black">
                            <SelectItem value="petty_cash">
                              Petty Cash
                            </SelectItem>
                            <SelectItem value="office_supplies">
                              Office Supplies
                            </SelectItem>
                            <SelectItem value="utilities">Utilities</SelectItem>
                            <SelectItem value="transportation">
                              Transportation
                            </SelectItem>
                            <SelectItem value="meals">Meals</SelectItem>
                            <SelectItem value="maintenance">
                              Maintenance
                            </SelectItem>
                            <SelectItem value="marketing">Marketing</SelectItem>
                            <SelectItem value="other">Other</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor="expenseType">Expense Type</Label>
                        <Select
                          value={expenseData.expenseType}
                          onValueChange={(value) =>
                            setExpenseData({
                              ...expenseData,
                              expenseType: value,
                            })
                          }
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select type" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="direct">Direct</SelectItem>
                            <SelectItem value="indirect">Indirect</SelectItem>
                            <SelectItem value="other">Other</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor="paymentMethod">Payment Method</Label>
                        <Select
                          value={expenseData.paymentMethod}
                          onValueChange={(value) =>
                            setExpenseData({
                              ...expenseData,
                              paymentMethod: value,
                            })
                          }
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select payment method" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="cash">Cash</SelectItem>
                            <SelectItem value="bank_transfer">
                              Bank Transfer
                            </SelectItem>
                            <SelectItem value="cheque">Cheque</SelectItem>
                            <SelectItem value="credit_card">
                              Credit Card
                            </SelectItem>
                            <SelectItem value="mobile_payment">
                              Mobile Payment
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div>
                      <Label htmlFor="dateSpent">Date Spent</Label>
                      <Input
                        id="dateSpent"
                        type="date"
                        value={expenseData.dateSpent}
                        onChange={(e) =>
                          setExpenseData({
                            ...expenseData,
                            dateSpent: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div>
                      <Label htmlFor="description">Description</Label>
                      <Input
                        id="description"
                        value={expenseData.description}
                        onChange={(e) =>
                          setExpenseData({
                            ...expenseData,
                            description: e.target.value,
                          })
                        }
                        placeholder="Enter description..."
                      />
                    </div>
                    <div className="flex justify-end gap-3 pt-4">
                      <Button
                        variant="outline"
                        onClick={() => setIsDialogOpen(false)}
                      >
                        Cancel
                      </Button>
                      <Button
                        onClick={handleSubmitExpense}
                        disabled={
                          !expenseData.expenseName ||
                          !expenseData.amount ||
                          !expenseData.category ||
                          !expenseData.paymentMethod ||
                          !expenseData.expenseType
                        }
                      >
                        Add Expense
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </div>
          </div>
          <p className="text-sm text-gray-600 mt-2">
            Manual entry for petty cash expenses and other expenditures
          </p>
        </CardHeader>
        <CardContent className="p-6">
          <div className="rounded-md border">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Expense Name
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Amount
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Category
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Expense Type
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Payment Method
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Date
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Description
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Created By
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {filteredExpenses.map((expense, index) => (
                    <tr key={index}>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {expense.expense_name}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        Rs{expense.amount.toLocaleString("en-IN")}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {expense.category}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                          expense.expense_type === 'direct'
                            ? 'bg-green-100 text-green-800'
                            : expense.expense_type === 'indirect'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-gray-100 text-gray-800'
                        }`}>
                          {expense.expense_type.charAt(0).toUpperCase() + expense.expense_type.slice(1)}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {expense.payment_method}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {new Date(expense.date_spent).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {expense.description}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {expense.created_by_name}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDeleteExpense(expense.id)}
                            className="text-red-600 hover:text-red-800"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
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

export default ExpenseCashbookPage;
