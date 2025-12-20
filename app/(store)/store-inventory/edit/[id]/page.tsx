"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { updateProductWithImage } from "@/app/actions/inventory";
import Link from "next/link";
import { Upload, X, Loader2, AlertCircle, Save, ArrowLeft } from "lucide-react";

export default function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const router = useRouter();
  // Unwrap params for Next.js 15 compatibility
  const { id } = use(params);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [product, setProduct] = useState<any>(null);
  const [preview, setPreview] = useState<string | null>(null);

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
        if (data.image_url) {
          setPreview(data.image_url);
        }
      }
      setLoading(false);
    }

    fetchProduct();
  }, [id]);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        alert("File is too large. Max 5MB.");
        e.target.value = "";
        return;
      }
      setPreview(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setError("");

    try {
      const formData = new FormData(e.currentTarget);
      // Append the ID so the server action knows which product to update
      formData.append("id", id);

      const result = await updateProductWithImage(formData);

      if (result?.error) {
        setError(result.error);
        setSaving(false);
      } else {
        router.push("/store-inventory");
        router.refresh();
      }
    } catch (err) {
      setError("An unexpected error occurred.");
      setSaving(false);
    }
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
    <div className="max-w-3xl mx-auto p-8 bg-gray-50 min-h-screen">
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

      <form
        onSubmit={handleSubmit}
        className="bg-white p-8 rounded-2xl shadow-xl border-2 border-gray-200 space-y-8"
      >
        {/* Name */}
        <div>
          <label className="block text-sm font-extrabold text-black mb-2 uppercase tracking-wider">
            Product Name
          </label>
          <input
            name="name"
            defaultValue={product.name}
            type="text"
            required
            className="w-full border-2 border-gray-300 p-4 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-lg text-black placeholder:text-gray-400 transition-colors"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* SKU */}
          <div>
            <label className="block text-sm font-extrabold text-black mb-2 uppercase tracking-wider">
              SKU
            </label>
            <input
              name="sku"
              defaultValue={product.sku || ""}
              type="text"
              className="w-full border-2 border-gray-300 p-4 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-lg text-black placeholder:text-gray-400 transition-colors"
            />
          </div>

          {/* Cost Price */}
          <div>
            <label className="block text-sm font-extrabold text-black mb-2 uppercase tracking-wider">
              Cost Price ($)
            </label>
            <input
              name="cost_price"
              defaultValue={product.cost_price || ""}
              type="number"
              step="0.01"
              className="w-full border-2 border-gray-300 p-4 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-lg text-black placeholder:text-gray-400 transition-colors"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Selling Price */}
          <div>
            <label className="block text-sm font-extrabold text-black mb-2 uppercase tracking-wider">
              Selling Price ($)
            </label>
            <input
              name="selling_price"
              defaultValue={product.selling_price}
              type="number"
              step="0.01"
              required
              className="w-full border-2 border-gray-300 p-4 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-lg text-black placeholder:text-gray-400 transition-colors"
            />
          </div>

          {/* Current Stock */}
          <div>
            <label className="block text-sm font-extrabold text-black mb-2 uppercase tracking-wider">
              Current Stock
            </label>
            <input
              name="current_stock"
              defaultValue={product.current_stock}
              type="number"
              required
              className="w-full border-2 border-gray-300 p-4 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-lg text-black placeholder:text-gray-400 transition-colors"
            />
          </div>
        </div>

        {/* Image Upload */}
        <div className="bg-gray-50 p-6 rounded-xl border-2 border-dashed border-gray-300 hover:border-gray-400 transition-colors">
          <label className="block text-sm font-extrabold text-black mb-4 uppercase tracking-wider">
            Product Image
          </label>
          <div className="flex flex-col gap-4">
            <input
              name="image"
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              className="block w-full text-sm font-bold text-gray-500
                file:mr-4 file:py-3 file:px-6
                file:rounded-full file:border-0
                file:text-sm file:font-extrabold
                file:bg-black file:text-white
                hover:file:bg-gray-800 cursor-pointer transition-all"
            />

            {preview && (
              <div className="relative w-48 h-48 border-4 border-white shadow-lg rounded-xl overflow-hidden bg-white group mx-auto mt-2">
                <img
                  src={preview}
                  alt="Preview"
                  className="object-cover w-full h-full"
                />
              </div>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="pt-6">
          <button
            type="submit"
            disabled={saving}
            className="w-full bg-blue-600 text-white font-black py-5 rounded-xl hover:bg-blue-700 transition-all active:scale-[0.99] flex items-center justify-center text-xl shadow-lg uppercase tracking-wide disabled:opacity-70 disabled:cursor-not-allowed"
          >
            {saving ? (
              <>
                <Loader2
                  className="mr-3 h-6 w-6 animate-spin"
                  strokeWidth={3}
                />
                SAVING CHANGES...
              </>
            ) : (
              <>
                <Save className="mr-3 h-6 w-6" strokeWidth={3} />
                SAVE CHANGES
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
