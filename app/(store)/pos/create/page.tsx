"use client";

import { createPO } from "@/app/actions/po-actions";
import { Plus, Trash2, Save, ArrowLeft, Loader2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation"; // Import useRouter

export default function CreatePOPage() {
  const router = useRouter();
  const [items, setItems] = useState([{ id: 0 }]);
  const [isSubmitting, setIsSubmitting] = useState(false); // Add loading state

  const addItem = () => {
    setItems([...items, { id: items.length }]);
  };

  const removeItem = (indexToRemove: number) => {
    setItems(items.filter((_, index) => index !== indexToRemove));
  };

  // FIX: Handle submission manually to catch errors and fix Type issues
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); // Stop default browser reload
    setIsSubmitting(true);

    const formData = new FormData(e.currentTarget);

    // Call the server action
    const result = await createPO(formData);

    if (result?.error) {
      alert(result.error); // Show error to user
      setIsSubmitting(false);
    } else {
      // Success is handled by the redirect in the action,
      // but strictly for client-side cleanup:
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto p-8">
      {/* Header */}
      <div className="mb-8">
        <Link
          href="/store/pos"
          className="text-gray-500 hover:text-gray-800 flex items-center gap-2 mb-4 transition"
        >
          <ArrowLeft size={16} /> Back to Dashboard
        </Link>
        <h1 className="text-3xl font-bold text-gray-800">New Stock Request</h1>
        <p className="text-gray-500">Fill out the form to request inventory.</p>
      </div>

      {/* Form */}
      <form
        onSubmit={handleSubmit} // CHANGED: Use onSubmit instead of action={}
        className="bg-white p-6 rounded-lg shadow-lg border border-gray-100"
      >
        <div className="h-px bg-gray-200 my-6"></div>

        {/* Dynamic Items List */}
        <div className="space-y-4 mb-6">
          <label className="block text-sm font-medium text-gray-700">
            Items Needed
          </label>

          {items.map((item, index) => (
            <div
              key={item.id}
              className="flex gap-4 items-end bg-gray-50 p-3 rounded-md animate-in fade-in slide-in-from-top-2"
            >
              <div className="flex-1">
                <label className="text-xs text-gray-500 mb-1 block">
                  Product Name
                </label>
                <input
                  type="text"
                  name={`item_name_${index}`}
                  placeholder="e.g. Milk, Bread"
                  className="w-full p-2 border rounded border-gray-300 focus:outline-none focus:ring-2 text-black focus:ring-blue-500"
                  required
                />
              </div>
              <div className="w-24">
                <label className="text-xs text-gray-500 mb-1 block">
                  Quantity
                </label>
                <input
                  type="number"
                  name={`item_qty_${index}`}
                  min="1"
                  className="w-full p-2 border rounded text-black border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>

              {items.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeItem(index)}
                  className="p-2 text-red-500 hover:bg-red-50 rounded transition"
                >
                  <Trash2 size={20} />
                </button>
              )}
            </div>
          ))}
        </div>

        {/* Add Item Button */}
        <button
          type="button"
          onClick={addItem}
          className="w-full py-3 border-2 border-dashed border-gray-300 rounded-lg text-gray-500 font-medium hover:border-blue-500 hover:text-blue-500 transition flex justify-center items-center gap-2 mb-8"
        >
          <Plus size={20} /> Add Another Item
        </button>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={isSubmitting}
          className={`w-full bg-blue-600 text-white py-3 rounded-lg font-bold text-lg hover:bg-blue-700 shadow-md hover:shadow-lg transition flex items-center justify-center gap-2 ${
            isSubmitting ? "opacity-70 cursor-not-allowed" : ""
          }`}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="animate-spin" size={20} /> Processing...
            </>
          ) : (
            <>
              <Save size={20} /> Submit Request
            </>
          )}
        </button>
      </form>
    </div>
  );
}
