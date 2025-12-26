'use client';

import { useState, useTransition } from 'react';
import { updateCreditSale } from '@/app/actions/sales-actions';
import { X, Save, Loader2 } from 'lucide-react';

interface CreditSale {
  id: string;
  receipt_number: string;
  credit_customer_name: string;
  credit_paid: boolean;
  credit_amount_paid: number;
}

interface CreditSaleEditModalProps {
  sale: CreditSale;
  isOpen: boolean;
  onClose: () => void;
  onUpdated: () => void;
}

export default function CreditSaleEditModal({
  sale,
  isOpen,
  onClose,
  onUpdated,
}: CreditSaleEditModalProps) {
  const [isPending, startTransition] = useTransition();
  const [formData, setFormData] = useState({
    creditCustomerName: sale.credit_customer_name || '',
    creditPaid: sale.credit_paid,
    creditAmountPaid: sale.credit_amount_paid || 0,
  });

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    startTransition(async () => {
      try {
        await updateCreditSale(
          sale.id,
          formData.creditCustomerName,
          formData.creditPaid,
          formData.creditAmountPaid
        );
        onUpdated();
        onClose();
      } catch (error) {
        console.error('Error updating credit sale:', error);
        alert('Failed to update credit sale: ' + (error as Error).message);
      }
    });
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
        {/* Modal Header */}
        <div className="flex justify-between items-center p-6 border-b border-gray-200">
          <h3 className="text-xl font-black text-black uppercase">
            Edit Credit Sale
          </h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
            disabled={isPending}
          >
            <X size={24} />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="p-6">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-bold uppercase text-black mb-2">
                Receipt #
              </label>
              <div className="text-lg font-black text-black uppercase">
                {sale.receipt_number}
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold uppercase text-black mb-2">
                Customer Name
              </label>
              <input
                type="text"
                value={formData.creditCustomerName}
                onChange={(e) => setFormData({
                  ...formData,
                  creditCustomerName: e.target.value
                })}
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-black bg-white"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-bold uppercase text-black mb-2">
                Amount Paid (Rs)
              </label>
              <input
                type="number"
                value={formData.creditAmountPaid}
                onChange={(e) => setFormData({
                  ...formData,
                  creditAmountPaid: parseFloat(e.target.value) || 0
                })}
                min="0"
                step="0.01"
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-black bg-white"
              />
            </div>

            <div className="flex items-center">
              <input
                type="checkbox"
                id="creditPaid"
                checked={formData.creditPaid}
                onChange={(e) => setFormData({
                  ...formData,
                  creditPaid: e.target.checked
                })}
                className="h-5 w-5 text-blue-600 rounded focus:ring-blue-500"
              />
              <label htmlFor="creditPaid" className="ml-2 font-bold text-black uppercase">
                Mark as Paid
              </label>
            </div>
          </div>

          {/* Modal Footer */}
          <div className="flex gap-3 mt-6">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="flex-1 bg-gray-200 hover:bg-gray-300 text-black font-black py-3 px-4 rounded-xl uppercase tracking-wider transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="flex-1 bg-green-600 hover:bg-green-700 text-white font-black py-3 px-4 rounded-xl uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
            >
              {isPending ? (
                <>
                  <Loader2 className="animate-spin h-5 w-5" />
                  Saving...
                </>
              ) : (
                <>
                  <Save size={20} />
                  Save
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}