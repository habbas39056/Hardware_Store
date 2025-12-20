"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { updateProductWithImage } from "@/app/actions/inventory";
import { ServerActionResponse } from "@/types/supabase";
import { validateImageFile } from "@/lib/utils/image";
import { isValidProductPrice } from "@/lib/utils/decimal";
import { Upload, AlertCircle } from "lucide-react";

// This would typically be a server component, but we're using a client component for the form
// In a real implementation, we'd fetch product data on the server and pass it as props
export default function EditProductPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [costPrice, setCostPrice] = useState("");
  const [sellingPrice, setSellingPrice] = useState("");
  const [currentStock, setCurrentStock] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // In a real implementation, we would fetch the product data on the server
  // For now, we'll just initialize the form fields
  useEffect(() => {
    // In a real implementation, we'd fetch product data here
    // For demo purposes, we'll just log the product ID
    console.log("Editing product with ID:", params.id);
  }, [params.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    // Validate form fields
    if (!name.trim()) {
      setError("Product name is required");
      setLoading(false);
      return;
    }

    if (!costPrice.trim()) {
      setError("Cost price is required");
      setLoading(false);
      return;
    }

    if (!sellingPrice.trim()) {
      setError("Selling price is required");
      setLoading(false);
      return;
    }

    // Validate prices
    if (!isValidProductPrice(parseFloat(costPrice))) {
      setError("Cost price must be a valid positive number with up to 2 decimal places");
      setLoading(false);
      return;
    }

    if (!isValidProductPrice(parseFloat(sellingPrice))) {
      setError("Selling price must be a valid positive number with up to 2 decimal places");
      setLoading(false);
      return;
    }

    if (parseFloat(sellingPrice) < parseFloat(costPrice)) {
      setError("Selling price cannot be less than cost price");
      setLoading(false);
      return;
    }

    // Validate stock
    if (currentStock && isNaN(parseInt(currentStock))) {
      setError("Current stock must be a valid number");
      setLoading(false);
      return;
    }

    // Create FormData object
    const formData = new FormData();
    formData.append("id", params.id); // Include product ID
    formData.append("name", name);
    formData.append("sku", sku);
    formData.append("cost_price", costPrice);
    formData.append("selling_price", sellingPrice);
    formData.append("current_stock", currentStock || "0");
    if (image) {
      formData.append("image", image);
    }

    try {
      const result: ServerActionResponse = await updateProductWithImage(formData);
      if (result.success) {
        setSuccess(result.message || "Product updated successfully");
        // Optionally redirect after a delay
        setTimeout(() => {
          router.push("/(admin)/admin-products");
        }, 1500);
      } else {
        setError(result.error || "Failed to update product");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unknown error occurred");
    } finally {
      setLoading(false);
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;

    if (file) {
      const validation = validateImageFile(file);
      if (!validation.isValid) {
        setError(validation.error || "Invalid image file");
        return;
      }

      setImage(file);

      // Create preview
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    } else {
      setImage(null);
      setImagePreview(null);
    }

    setError(null); // Clear any previous image errors
  };

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-800 mb-6">Edit Product</h1>

      {error && (
        <div className="mb-4 p-3 bg-red-50 text-red-700 rounded-md flex items-center">
          <AlertCircle className="mr-2 flex-shrink-0" size={18} />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="mb-4 p-3 bg-green-50 text-green-700 rounded-md">
          {success}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Product Name */}
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
              Product Name *
            </label>
            <input
              type="text"
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              placeholder="Enter product name"
            />
          </div>

          {/* SKU */}
          <div>
            <label htmlFor="sku" className="block text-sm font-medium text-gray-700 mb-1">
              SKU (Optional)
            </label>
            <input
              type="text"
              id="sku"
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              placeholder="Enter product SKU"
            />
          </div>

          {/* Cost Price */}
          <div>
            <label htmlFor="costPrice" className="block text-sm font-medium text-gray-700 mb-1">
              Cost Price *
            </label>
            <input
              type="text"
              id="costPrice"
              value={costPrice}
              onChange={(e) => setCostPrice(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              placeholder="0.00"
            />
            <p className="mt-1 text-xs text-gray-500">Enter cost price in decimal format (e.g., 19.99)</p>
          </div>

          {/* Selling Price */}
          <div>
            <label htmlFor="sellingPrice" className="block text-sm font-medium text-gray-700 mb-1">
              Selling Price *
            </label>
            <input
              type="text"
              id="sellingPrice"
              value={sellingPrice}
              onChange={(e) => setSellingPrice(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              placeholder="0.00"
            />
            <p className="mt-1 text-xs text-gray-500">Enter selling price in decimal format (e.g., 29.99)</p>
          </div>

          {/* Current Stock */}
          <div>
            <label htmlFor="currentStock" className="block text-sm font-medium text-gray-700 mb-1">
              Current Stock
            </label>
            <input
              type="number"
              id="currentStock"
              value={currentStock}
              onChange={(e) => setCurrentStock(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              placeholder="0"
              min="0"
            />
          </div>

          {/* Image Upload */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Product Image
            </label>
            <div className="flex flex-col items-center">
              {imagePreview ? (
                <div className="mb-2">
                  <img
                    src={imagePreview}
                    alt="Preview"
                    className="w-24 h-24 object-contain border rounded"
                  />
                </div>
              ) : (
                <div className="w-24 h-24 bg-gray-200 border-2 border-dashed rounded-md flex items-center justify-center mb-2">
                  <span className="text-gray-500 text-xs text-center">No Image</span>
                </div>
              )}
              <label className="flex items-center gap-2 bg-blue-600 text-white px-3 py-1.5 rounded text-sm cursor-pointer hover:bg-blue-700">
                <Upload size={16} />
                <span>Choose Image</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>

        <div className="flex justify-end space-x-3 pt-4">
          <button
            type="button"
            onClick={() => router.push("/(admin)/admin-products")}
            className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
          >
            {loading ? "Updating Product..." : "Update Product"}
          </button>
        </div>
      </form>
    </div>
  );
}