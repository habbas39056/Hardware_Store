"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";
import { Loader2, AlertCircle, ArrowLeft } from "lucide-react";
import EditProductForm from "@/src/components/products/EditProductForm";

export default function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const router = useRouter();
  // Unwrap params for Next.js 15 compatibility
  const { id } = use(params);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [product, setProduct] = useState<any>(null);

  // Fetch Product Data on Load
  useEffect(() => {
    async function fetchProduct() {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .eq("id", id)
        .single();

      if (error) {
        setError("Failed to load product");
      } else {
        setProduct(data);
      }
      setLoading(false);
    }

    fetchProduct();
  }, [id]);

  const handleSuccess = () => {
    router.push("/store-inventory");
    router.refresh();
  };

  const handleCancel = () => {
    router.push("/store-inventory");
  };

  if (loading) {
    return (
      <div className="flex flex-col justify-center items-center min-h-screen bg-gray-50">
        <Loader2
          className="h-12 w-12 animate-spin text-black mb-4"
          strokeWidth={3}
        />
        <h2 className="text-xl font-black text-gray-500 uppercase tracking-widest">
          Loading Product...
        </h2>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="p-12 text-center bg-gray-50 min-h-screen flex flex-col items-center justify-center">
        <h2 className="text-3xl font-black text-black uppercase mb-4">
          Product not found
        </h2>
        <Link
          href="/store-inventory"
          className="text-blue-600 hover:text-blue-800 font-bold underline text-lg uppercase tracking-wide"
        >
          Go back to Inventory
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-8 bg-gray-50 min-h-screen">
      {/* Header Section */}
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-4xl font-black text-black tracking-tight uppercase">
          EDIT PRODUCT
        </h1>
        <Link
          href="/store-inventory"
          className="flex items-center gap-2 text-gray-600 hover:text-black font-bold transition-colors uppercase tracking-wide"
        >
          <ArrowLeft size={20} strokeWidth={3} />
          CANCEL
        </Link>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-100 border-2 border-red-500 text-red-900 rounded-xl flex items-center gap-3 font-bold shadow-sm">
          <AlertCircle size={24} strokeWidth={3} />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-white p-8 rounded-2xl shadow-xl border-2 border-gray-200">
        <EditProductForm
          product={product}
          onSuccess={handleSuccess}
          onCancel={handleCancel}
        />
      </div>
    </div>
  );
}
