"use client";

import { useState, useTransition } from "react";
import { UpdateCustomerInput, updateCustomer } from "@/app/actions/customer-actions";
import { Customer } from "@/types/supabase";
import { Button } from "@/components/ui/button";

export function EditCustomerForm({ customer }: { customer: Customer }) {
  const [isPending, startTransition] = useTransition();
  const [formData, setFormData] = useState({
    name: customer.name || "",
    email: customer.email || "",
    phone: customer.phone || "",
    address: customer.address || "",
    opening_balance: customer.opening_balance?.toString() || "0",
    credit_limit: customer.credit_limit?.toString() || "0",
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    startTransition(async () => {
      try {
        // Only include fields that are likely to exist in the database
        const updateData: UpdateCustomerInput = {
          ...(formData.name && { name: formData.name }), // Only add name if it's not empty
          ...(formData.phone ? { phone: formData.phone } : {}), // Only add phone if it's not empty
          ...(formData.email ? { email: formData.email } : {}), // Only add email if it's not empty
          ...(formData.address ? { address: formData.address } : {}), // Only add address if it's not empty
          ...(formData.opening_balance && { opening_balance: Number(formData.opening_balance) }), // Only add opening balance if it's not empty
          ...(formData.credit_limit && { credit_limit: Number(formData.credit_limit) }), // Only add credit limit if it's not empty
        };

        await updateCustomer(customer.id, updateData);
        alert("Customer updated successfully!");
      } catch (error) {
        console.error("Error updating customer:", error);
        alert("Failed to update customer: " + (error instanceof Error ? error.message : "Unknown error"));
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div>
        <label htmlFor="name" className="block text-sm font-bold text-slate-500 uppercase tracking-wider mb-2">
          Name *
        </label>
        <input
          type="text"
          id="name"
          name="name"
          value={formData.name}
          onChange={handleChange}
          required
          className="w-full px-4 py-3 border-2 border-slate-200 rounded-xl focus:border-slate-900 focus:ring-0 outline-none font-bold text-slate-900 bg-white"
          placeholder="Enter customer name"
        />
      </div>

      <div>
        <label htmlFor="email" className="block text-sm font-bold text-slate-500 uppercase tracking-wider mb-2">
          Email
        </label>
        <input
          type="email"
          id="email"
          name="email"
          value={formData.email}
          onChange={handleChange}
          className="w-full px-4 py-3 border-2 border-slate-200 rounded-xl focus:border-slate-900 focus:ring-0 outline-none font-bold text-slate-900 bg-white"
          placeholder="Enter customer email"
        />
      </div>

      <div>
        <label htmlFor="phone" className="block text-sm font-bold text-slate-500 uppercase tracking-wider mb-2">
          Phone
        </label>
        <input
          type="tel"
          id="phone"
          name="phone"
          value={formData.phone}
          onChange={handleChange}
          className="w-full px-4 py-3 border-2 border-slate-200 rounded-xl focus:border-slate-900 focus:ring-0 outline-none font-bold text-slate-900 bg-white"
          placeholder="Enter customer phone"
        />
      </div>

      <div>
        <label htmlFor="address" className="block text-sm font-bold text-slate-500 uppercase tracking-wider mb-2">
          Address
        </label>
        <textarea
          id="address"
          name="address"
          value={formData.address}
          onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
          rows={3}
          className="w-full px-4 py-3 border-2 border-slate-200 rounded-xl focus:border-slate-900 focus:ring-0 outline-none font-bold text-slate-900 bg-white"
          placeholder="Enter customer address"
        />
      </div>

      <div>
        <label htmlFor="opening_balance" className="block text-sm font-bold text-slate-500 uppercase tracking-wider mb-2">
          Opening Balance (Rs)
        </label>
        <input
          type="number"
          id="opening_balance"
          name="opening_balance"
          value={formData.opening_balance}
          onChange={handleChange}
          className="w-full px-4 py-3 border-2 border-slate-200 rounded-xl focus:border-slate-900 focus:ring-0 outline-none font-bold text-slate-900 bg-white"
          placeholder="0.00"
          min="0"
        />
      </div>

      <div>
        <label htmlFor="credit_limit" className="block text-sm font-bold text-slate-500 uppercase tracking-wider mb-2">
          Credit Limit (Rs)
        </label>
        <input
          type="number"
          id="credit_limit"
          name="credit_limit"
          value={formData.credit_limit}
          onChange={handleChange}
          className="w-full px-4 py-3 border-2 border-slate-200 rounded-xl focus:border-slate-900 focus:ring-0 outline-none font-bold text-slate-900 bg-white"
          placeholder="0.00"
          min="0"
        />
      </div>

      <Button
        type="submit"
        disabled={isPending}
        className="bg-slate-900 hover:bg-slate-800 text-white px-6 py-3 rounded-xl font-bold uppercase tracking-wide"
      >
        {isPending ? "Updating..." : "Update Customer"}
      </Button>
    </form>
  );
}