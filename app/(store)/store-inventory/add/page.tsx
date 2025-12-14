"use client";

import { useState } from "react";
import { addProduct } from "@/app/actions/inventory";
import Link from "next/link";
import Image from "next/image";

export default function AddProductPage() {
  const [preview, setPreview] = useState<string | null>(null);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPreview(URL.createObjectURL(file));
    }
  };

  return (
    <div className="max-w-2xl mx-auto p-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Add New Product</h1>
        <Link href="/store-inventory" className="text-gray-500 hover:underline">
          Cancel
        </Link>
      </div>

      <form
        action={addProduct}
        className="bg-white p-6 rounded-lg shadow space-y-4"
      >
        {/* Name */}
        <div>
          <label className="block text-sm font-medium mb-1">Product Name</label>
          <input
            name="name"
            type="text"
            required
            className="w-full border p-2 rounded"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          {/* Price */}
          <div>
            <label className="block text-sm font-medium mb-1">
              Selling Price ($)
            </label>
            <input
              name="price"
              type="number"
              step="0.01"
              required
              className="w-full border p-2 rounded"
            />
          </div>
          {/* Initial Stock */}
          <div>
            <label className="block text-sm font-medium mb-1">
              Initial Stock
            </label>
            <input
              name="stock"
              type="number"
              required
              className="w-full border p-2 rounded"
            />
          </div>
        </div>

        {/* Image Upload */}
        <div>
          <label className="block text-sm font-medium mb-2">
            Product Image
          </label>
          <div className="flex items-start gap-4">
            <input
              name="image"
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              className="block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
            />
          </div>
          {preview && (
            <div className="mt-4 relative h-40 w-40 border rounded overflow-hidden">
              <Image
                src={preview}
                alt="Preview"
                fill
                className="object-cover"
              />
            </div>
          )}
        </div>

        <button
          type="submit"
          className="w-full bg-blue-600 text-white font-bold py-3 rounded hover:bg-blue-700 transition"
        >
          Save Product
        </button>
      </form>
    </div>
  );
}
