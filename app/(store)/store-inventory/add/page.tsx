"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertCircle, ArrowLeft } from "lucide-react";
import AddProductForm from "@/src/components/products/AddProductForm";

export default function AddProductPage() {
  const router = useRouter();
  const [error, setError] = useState("");

  const handleSuccess = () => {
    // Redirect logic
    router.refresh(); // Update server data
    router.push("/store-inventory");
  };

  const handleCancel = () => {
    router.push("/store-inventory");
  };

  return (
    <div className="max-w-4xl mx-auto p-8 bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-4xl font-black text-black tracking-tight">
          ADD NEW PRODUCT
        </h1>
        <Link
          href="/store-inventory"
          className="flex items-center gap-2 text-gray-600 hover:text-black font-bold transition-colors"
        >
          <ArrowLeft size={20} strokeWidth={3} />
          CANCEL
        </Link>
      </div>

      {/* Error Display */}
      {error && (
        <div className="mb-6 p-4 bg-red-100 border-2 border-red-500 text-red-900 rounded-xl flex items-center gap-3 font-bold shadow-sm">
          <AlertCircle size={24} strokeWidth={3} />
          <span>{error}</span>
        </div>
      )}

      {/* Form Container */}
      <div className="bg-white p-8 rounded-2xl shadow-xl border-2 border-gray-200">
        <AddProductForm onSuccess={handleSuccess} onCancel={handleCancel} />
      </div>
    </div>
  );
}
