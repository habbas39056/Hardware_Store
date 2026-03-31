"use client";

import { useState, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";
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
import { Plus } from "lucide-react";

interface Customer {
  id: string;
  name: string;
  credit_limit: number;
  credit_taken: number;
  credit_available: number;
}

export function CreditManagementForm({ storeId }: { storeId: string }) {
  const [isPending, startTransition] = useTransition();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    customer_id: "",
    opening_balance: "",
    credit_limit: "",
    credit_amount: "",
    reason: "",
  });

  const fetchCustomers = async () => {
    setLoading(true);
    try {
      const supabase = createClient();

      const { data, error } = await supabase
        .from("customers")
        .select("id, name, credit_limit, credit_taken, credit_available")
        .eq("store_id", storeId);

      if (error) throw error;

      setCustomers(data || []);
    } catch (error) {
      console.error("Error fetching customers:", error);
      alert("Failed to fetch customers: " + (error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDialog = () => {
    fetchCustomers();
    setIsDialogOpen(true);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmitOpeningBalance = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.customer_id || !formData.opening_balance) {
      alert("Please select a customer and enter an opening balance.");
      return;
    }

    startTransition(async () => {
      try {
        const supabase = createClient();

        // Update the customer's opening balance and credit_taken
        const { error } = await supabase
          .from("customers")
          .update({
            opening_balance: Number(formData.opening_balance),
            credit_taken: Number(formData.opening_balance), // Opening balance becomes initial credit taken
          })
          .eq("id", formData.customer_id);

        if (error) throw error;

        alert("Opening balance updated successfully!");
        setIsDialogOpen(false);
        setFormData({
          customer_id: "",
          opening_balance: "",
          credit_limit: "",
          credit_amount: "",
          reason: "",
        });
      } catch (error) {
        console.error("Error updating opening balance:", error);
        alert("Failed to update opening balance: " + (error as Error).message);
      }
    });
  };

  const handleSubmitCreditLimit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.customer_id || !formData.credit_limit) {
      alert("Please select a customer and enter a credit limit.");
      return;
    }

    startTransition(async () => {
      try {
        const supabase = createClient();

        // Update the customer's credit limit
        const { error } = await supabase
          .from("customers")
          .update({
            credit_limit: Number(formData.credit_limit),
          })
          .eq("id", formData.customer_id);

        if (error) throw error;

        alert("Credit limit updated successfully!");
        // Reset form and close dialog
        setFormData({
          customer_id: "",
          opening_balance: "",
          credit_limit: "",
          credit_amount: "",
          reason: "",
        });
      } catch (error) {
        console.error("Error updating credit limit:", error);
        alert("Failed to update credit limit: " + (error as Error).message);
      }
    });
  };

  const handleSubmitCreditAmount = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.customer_id || !formData.credit_amount) {
      alert("Please select a customer and enter a credit amount.");
      return;
    }

    startTransition(async () => {
      try {
        const supabase = createClient();

        // Get current customer data to check credit limit
        const { data: customerData, error: fetchError } = await supabase
          .from("customers")
          .select("credit_limit, credit_taken")
          .eq("id", formData.customer_id)
          .single();

        if (fetchError) throw fetchError;

        const currentCreditTaken = customerData?.credit_taken || 0;
        const creditLimit = customerData?.credit_limit || 0;
        const newCreditAmount = Number(formData.credit_amount);
        const totalCreditAfter = currentCreditTaken + newCreditAmount;

        if (totalCreditAfter > creditLimit) {
          alert(`Credit limit exceeded! Current credit: ${currentCreditTaken}, New amount: ${newCreditAmount}, Limit: ${creditLimit}`);
          return;
        }

        // Update the customer's credit_taken
        const { error } = await supabase
          .from("customers")
          .update({
            credit_taken: totalCreditAfter,
            total_credit_due: totalCreditAfter, // Also update total_credit_due to match
          })
          .eq("id", formData.customer_id);

        if (error) throw error;

        // Optionally, we could create a record of this credit addition in a separate table
        // For now, just showing success message
        alert("Credit amount added successfully!");

        // Reset credit amount field but keep other values
        setFormData(prev => ({
          ...prev,
          credit_amount: "",
          reason: "",
        }));
      } catch (error) {
        console.error("Error adding credit:", error);
        alert("Failed to add credit: " + (error as Error).message);
      }
    });
  };

  return (
    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
      <DialogTrigger asChild>
        <Button className="bg-black text-white border-2 border-black rounded-none hover:bg-gray-800 font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-y-0.5 active:shadow-none transition-all">
          <Plus className="h-4 w-4 mr-2" />
          Manage Credit
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Manage Customer Credit & Opening Balance</DialogTitle>
        </DialogHeader>

        {/* Opening Balance Section */}
        <div className="border rounded-lg p-4 mb-4">
          <h3 className="font-bold text-lg mb-3">Update Opening Balance</h3>
          <form onSubmit={handleSubmitOpeningBalance} className="space-y-3">
            <div>
              <Label htmlFor="customer_id_opening">Select Customer</Label>
              <select
                id="customer_id_opening"
                name="customer_id"
                value={formData.customer_id}
                onChange={(e) => setFormData(prev => ({ ...prev, customer_id: e.target.value }))}
                className="w-full px-4 py-3 border-2 border-slate-200 rounded-xl focus:border-slate-900 focus:ring-0 outline-none font-bold text-slate-900 bg-white"
                required
              >
                <option value="">Select a customer</option>
                {customers.map(customer => (
                  <option key={customer.id} value={customer.id}>
                    {customer.name} (Current: Rs{customer.credit_taken?.toLocaleString('en-IN')})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <Label htmlFor="opening_balance">Opening Balance (Rs)</Label>
              <Input
                id="opening_balance"
                name="opening_balance"
                type="number"
                value={formData.opening_balance}
                onChange={handleChange}
                placeholder="Enter opening balance amount"
                min="0"
                required
              />
            </div>

            <Button
              type="submit"
              disabled={isPending}
              className="bg-slate-900 hover:bg-slate-800 text-white"
            >
              {isPending ? "Updating..." : "Update Opening Balance"}
            </Button>
          </form>
        </div>

        {/* Credit Limit Section */}
        <div className="border rounded-lg p-4 mb-4">
          <h3 className="font-bold text-lg mb-3">Update Credit Limit</h3>
          <form onSubmit={handleSubmitCreditLimit} className="space-y-3">
            <div>
              <Label htmlFor="customer_id_limit">Select Customer</Label>
              <select
                id="customer_id_limit"
                name="customer_id"
                value={formData.customer_id}
                onChange={(e) => setFormData(prev => ({ ...prev, customer_id: e.target.value }))}
                className="w-full px-4 py-3 border-2 border-slate-200 rounded-xl focus:border-slate-900 focus:ring-0 outline-none font-bold text-slate-900 bg-white"
                required
              >
                <option value="">Select a customer</option>
                {customers.map(customer => (
                  <option key={customer.id} value={customer.id}>
                    {customer.name} (Current Limit: Rs{customer.credit_limit?.toLocaleString('en-IN')})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <Label htmlFor="credit_limit">New Credit Limit (Rs)</Label>
              <Input
                id="credit_limit"
                name="credit_limit"
                type="number"
                value={formData.credit_limit}
                onChange={handleChange}
                placeholder="Enter credit limit"
                min="0"
                required
              />
            </div>

            <Button
              type="submit"
              disabled={isPending}
              className="bg-slate-900 hover:bg-slate-800 text-white"
            >
              {isPending ? "Updating..." : "Update Credit Limit"}
            </Button>
          </form>
        </div>

        {/* Add Credit Amount Section */}
        <div className="border rounded-lg p-4">
          <h3 className="font-bold text-lg mb-3">Add Credit Amount</h3>
          <form onSubmit={handleSubmitCreditAmount} className="space-y-3">
            <div>
              <Label htmlFor="customer_id_credit">Select Customer</Label>
              <select
                id="customer_id_credit"
                name="customer_id"
                value={formData.customer_id}
                onChange={(e) => setFormData(prev => ({ ...prev, customer_id: e.target.value }))}
                className="w-full px-4 py-3 border-2 border-slate-200 rounded-xl focus:border-slate-900 focus:ring-0 outline-none font-bold text-slate-900 bg-white"
                required
              >
                <option value="">Select a customer</option>
                {customers.map(customer => (
                  <option key={customer.id} value={customer.id}>
                    {customer.name}
                    (Used: Rs{customer.credit_taken?.toLocaleString('en-IN')},
                    Available: Rs{customer.credit_available?.toLocaleString('en-IN')},
                    Limit: Rs{customer.credit_limit?.toLocaleString('en-IN')})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <Label htmlFor="credit_amount">Credit Amount (Rs)</Label>
              <Input
                id="credit_amount"
                name="credit_amount"
                type="number"
                value={formData.credit_amount}
                onChange={handleChange}
                placeholder="Enter credit amount to add"
                min="0"
                required
              />
            </div>

            <div>
              <Label htmlFor="reason">Reason/Description</Label>
              <Input
                id="reason"
                name="reason"
                type="text"
                value={formData.reason}
                onChange={handleChange}
                placeholder="Enter reason for credit addition"
              />
            </div>

            <Button
              type="submit"
              disabled={isPending}
              className="bg-slate-900 hover:bg-slate-800 text-white"
            >
              {isPending ? "Adding..." : "Add Credit Amount"}
            </Button>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}