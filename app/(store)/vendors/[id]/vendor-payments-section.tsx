"use client";

import { useState } from "react";
import { formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

export function VendorPaymentsSection({
  vendorId,
  initialPayments
}: {
  vendorId: string;
  initialPayments: any[]
}) {
  const [payments] = useState(initialPayments);
  const [showAddPayment, setShowAddPayment] = useState(false);
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [paymentType, setPaymentType] = useState("payment");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const formData = new FormData();
      formData.append("vendor_id", vendorId);
      formData.append("amount", amount);
      formData.append("payment_type", paymentType);
      formData.append("description", description);

      const response = await fetch(`/api/vendors/${vendorId}/add-payment`, {
        method: "POST",
        body: formData
      });

      if (response.ok) {
        // Refresh the page to show the new payment
        window.location.reload();
      } else {
        const result = await response.json();
        alert(result.error || "Failed to add payment");
      }
    } catch (error) {
      console.error("Error adding payment:", error);
      alert("An error occurred while adding the payment");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-3xl border-2 border-slate-100 p-6 shadow-sm">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-black text-slate-900 uppercase tracking-tight">
          Payment History
        </h2>
        <Button
          onClick={() => setShowAddPayment(!showAddPayment)}
          className="bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-lg font-bold uppercase tracking-wide text-sm"
        >
          {showAddPayment ? "Cancel" : "+ Add Payment"}
        </Button>
      </div>

      {showAddPayment && (
        <form onSubmit={handleSubmit} className="mb-6 p-4 bg-slate-50 rounded-xl border border-slate-200">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <Label htmlFor="amount" className="font-bold text-slate-700 uppercase tracking-wider mb-2 block">
                Amount
              </Label>
              <Input
                id="amount"
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                step="0.01"
                required
                className="w-full px-4 py-3 border-2 border-slate-200 rounded-xl focus:border-slate-900 focus:ring-0 outline-none font-bold"
              />
            </div>

            <div>
              <Label htmlFor="paymentType" className="font-bold text-slate-700 uppercase tracking-wider mb-2 block">
                Payment Type
              </Label>
              <select
                id="paymentType"
                value={paymentType}
                onChange={(e) => setPaymentType(e.target.value)}
                className="w-full px-4 py-3 border-2 border-slate-200 rounded-xl focus:border-slate-900 focus:ring-0 outline-none font-bold bg-white"
              >
                <option value="payment">Payment to Vendor</option>
                <option value="refund">Refund from Vendor</option>
                <option value="adjustment">Adjustment</option>
              </select>
            </div>
          </div>

          <div className="mb-4">
            <Label htmlFor="description" className="font-bold text-slate-700 uppercase tracking-wider mb-2 block">
              Description
            </Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Enter payment description"
              className="w-full px-4 py-3 border-2 border-slate-200 rounded-xl focus:border-slate-900 focus:ring-0 outline-none font-bold"
              rows={2}
            />
          </div>

          <Button
            type="submit"
            disabled={loading}
            className="bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-xl font-bold uppercase tracking-wide"
          >
            {loading ? "Processing..." : "Add Payment"}
          </Button>
        </form>
      )}

      {payments.length === 0 ? (
        <p className="text-slate-500 font-bold">No payment history available yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead>
              <tr className="border-b-2 border-slate-100">
                <th scope="col" className="py-4 px-4 text-left text-sm font-black text-slate-600 uppercase tracking-wider">
                  Date
                </th>
                <th scope="col" className="py-4 px-4 text-left text-sm font-black text-slate-600 uppercase tracking-wider">
                  Type
                </th>
                <th scope="col" className="py-4 px-4 text-left text-sm font-black text-slate-600 uppercase tracking-wider">
                  Amount
                </th>
                <th scope="col" className="py-4 px-4 text-left text-sm font-black text-slate-600 uppercase tracking-wider">
                  Description
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payments.map((payment) => (
                <tr key={payment.id} className="hover:bg-slate-50 transition-colors">
                  <td className="py-4 px-4 whitespace-nowrap">
                    <div className="text-slate-600">{new Date(payment.payment_date).toLocaleDateString()}</div>
                  </td>
                  <td className="py-4 px-4 whitespace-nowrap">
                    <div className="font-bold text-slate-900 capitalize">{payment.payment_type}</div>
                  </td>
                  <td className="py-4 px-4 whitespace-nowrap">
                    <div className={`font-black ${payment.amount > 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {payment.amount > 0 ? '+' : ''}{formatCurrency(Math.abs(payment.amount))}
                    </div>
                  </td>
                  <td className="py-4 px-4 whitespace-nowrap">
                    <div className="text-slate-600">{payment.description || "-"}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}