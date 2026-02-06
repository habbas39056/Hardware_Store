"use client";

import { useState } from "react";
import { createNewUser } from "@/app/actions/admin-actions";
import { PlusCircle, Loader2, X } from "lucide-react";

export default function AddUserForm({ stores }: { stores: any[] }) {
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    setMessage(null);

    const result = await createNewUser(formData);

    setLoading(false);
    if (result.success) {
      setMessage({ type: "success", text: "User created successfully!" });
      // Reset form logic would go here if not using standard server actions reset
      setTimeout(() => {
        setIsOpen(false);
        setMessage(null);
      }, 1500);
    } else {
      setMessage({
        type: "error",
        text: result.error || "Failed to create user",
      });
    }
  }

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="flex items-center gap-2 bg-black text-white px-5 py-3 rounded-lg hover:bg-gray-800 transition font-bold shadow-lg text-sm uppercase tracking-wide"
      >
        <PlusCircle size={20} />
        Add New User
      </button>
    );
  }

  return (
    <div className="bg-white border-2 border-gray-900 rounded-xl p-6 mb-8 shadow-2xl relative animate-in fade-in slide-in-from-top-4">
      <button
        onClick={() => setIsOpen(false)}
        className="absolute top-4 right-4 text-gray-500 hover:text-black transition-colors"
      >
        <X size={24} />
      </button>

      <h2 className="text-2xl font-black text-black mb-6 uppercase tracking-tight">
        Create New Account
      </h2>

      {message && (
        <div
          className={`p-4 mb-4 rounded-lg font-bold border-2 ${
            message.type === "success"
              ? "bg-green-100 text-green-900 border-green-200"
              : "bg-red-100 text-red-900 border-red-200"
          }`}
        >
          {message.text}
        </div>
      )}

      <form
        action={handleSubmit}
        className="grid grid-cols-1 md:grid-cols-2 gap-6"
      >
        {/* Display Name Field (New) */}
        <div className="md:col-span-2">
          <label className="block text-sm font-extrabold text-black mb-1 uppercase">
            Display Name
          </label>
          <input
            name="fullName"
            type="text"
            required
            className="w-full border-2 border-gray-300 p-3 rounded-lg focus:border-black focus:ring-0 font-bold text-gray-900 placeholder:font-normal"
            placeholder="e.g. John Doe"
          />
        </div>

        <div>
          <label className="block text-sm font-extrabold text-black mb-1 uppercase">
            Email
          </label>
          <input
            name="email"
            type="email"
            required
            className="w-full border-2 border-gray-300 p-3 rounded-lg focus:border-black focus:ring-0 font-bold text-gray-900 placeholder:font-normal"
            placeholder="user@example.com"
          />
        </div>

        <div>
          <label className="block text-sm font-extrabold text-black mb-1 uppercase">
            Password
          </label>
          <input
            name="password"
            type="password"
            required
            minLength={6}
            className="w-full border-2 border-gray-300 p-3 rounded-lg focus:border-black focus:ring-0 font-bold text-gray-900 placeholder:font-normal"
            placeholder="••••••"
          />
        </div>

        <div>
          <label className="block text-sm font-extrabold text-black mb-1 uppercase">
            Role
          </label>
          <select
            name="role"
            className="w-full border-2 border-gray-300 p-3 rounded-lg focus:border-black bg-white font-bold text-gray-900 cursor-pointer"
          >
            <option value="store_user">Store User</option>
            <option value="cashier">Cashier</option>
            <option value="warehouse">Warehouse</option>
            <option value="admin">Admin</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-extrabold text-black mb-1 uppercase">
            Assign Store
          </label>
          <select
            name="storeId"
            className="w-full border-2 border-gray-300 p-3 rounded-lg focus:border-black bg-white font-bold text-gray-900 cursor-pointer"
          >
            <option value="null">-- No Store --</option>
            {stores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <p className="text-xs text-gray-500 mt-1">
            Note: Warehouse users can access all stores (leave as "No Store" for warehouse users)
          </p>
        </div>

        <div className="md:col-span-2">
          <label className="block text-sm font-extrabold text-black mb-1 uppercase">
            Warehouse Capacity (units) - For Warehouse Users Only
          </label>
          <input
            name="warehouseCapacity"
            type="number"
            min="0"
            placeholder="Enter capacity in units (e.g., 1000)"
            className="w-full border-2 border-gray-300 p-3 rounded-lg focus:border-black focus:ring-0 font-bold text-gray-900 placeholder:font-normal"
          />
          <p className="text-xs text-gray-500 mt-1">
            Specify the storage capacity for warehouse users (leave empty for non-warehouse users)
          </p>
        </div>

        <div className="md:col-span-2 mt-2">
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 text-white font-black py-4 rounded-lg hover:bg-blue-700 transition flex justify-center items-center text-lg shadow-md uppercase tracking-wide disabled:opacity-70 disabled:cursor-not-allowed"
          >
            {loading ? (
              <>
                <Loader2 className="animate-spin mr-2" /> Creating...
              </>
            ) : (
              "Create Account"
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
