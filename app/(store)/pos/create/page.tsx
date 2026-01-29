"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createPO } from "@/app/actions/po-actions";
import { createPOWithVendor, CreatePOWithVendorInput } from "@/app/actions/create-po-with-vendor";
import { ServerActionResponse } from "@/types/supabase";
import {
  Search,
  Plus,
  Minus,
  Trash2,
  AlertCircle,
  ArrowLeft,
  Package,
  FileText,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import Link from "next/link";

interface Product {
  id: string;
  name: string;
  sku: string | null;
  selling_price: number | null;
  current_stock: number | null;
  image_url?: string | null;
  store_id: string;
}

interface POItem {
  id: string;
  productId: string;
  productName: string;
  sku: string | null;
  requestedQuantity: number;
}

export default function CreatePOPage() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [poItems, setPoItems] = useState<POItem[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState("");
  const [vendorId, setVendorId] = useState("");
  const [vendors, setVendors] = useState<{id: string, name: string}[]>([]);
  const [showNewVendorForm, setShowNewVendorForm] = useState(false);
  const [newVendorName, setNewVendorName] = useState("");
  const [newVendorPhone, setNewVendorPhone] = useState("");
  const [newVendorEmail, setNewVendorEmail] = useState("");

  // Fetch vendors and products
  useEffect(() => {
    const fetchData = async () => {
      // Fetch vendors
      try {
        const vendorResponse = await fetch('/api/vendors');
        const vendorData = await vendorResponse.json();
        if (vendorData.success) {
          setVendors(vendorData.vendors || []);
        } else {
          console.error('Failed to fetch vendors:', vendorData.error);
        }
      } catch (err) {
        console.error('Error fetching vendors:', err);
      }

      // Fetch products
      try {
        const productResponse = await fetch(
          `/api/products?search=${encodeURIComponent(searchQuery)}`
        );
        const productData = await productResponse.json();
        if (productData.success) {
          setProducts(productData.products);
        } else {
          setError(productData.error || "Failed to fetch products");
        }
      } catch (err) {
        setError("Error fetching products");
      }
    };

    const timeoutId = setTimeout(() => {
      fetchData();
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [searchQuery]);

  const handleAddItem = () => {
    if (!selectedProduct) {
      setError("Please select a product");
      return;
    }

    if (quantity <= 0) {
      setError("Quantity must be greater than 0");
      return;
    }

    const product = products.find((p) => p.id === selectedProduct);
    if (!product) {
      setError("Selected product not found");
      return;
    }

    const existingItemIndex = poItems.findIndex(
      (item) => item.productId === selectedProduct
    );
    if (existingItemIndex >= 0) {
      const updatedItems = [...poItems];
      updatedItems[existingItemIndex].requestedQuantity += quantity;
      setPoItems(updatedItems);
    } else {
      const newItem: POItem = {
        id: Date.now().toString(),
        productId: selectedProduct,
        productName: product.name,
        sku: product.sku,
        requestedQuantity: quantity,
      };
      setPoItems([...poItems, newItem]);
    }

    setSelectedProduct(null);
    setQuantity(1);
    setError(null);
  };

  const handleRemoveItem = (id: string) => {
    setPoItems(poItems.filter((item) => item.id !== id));
  };

  const handleQuantityChange = (id: string, newQuantity: number) => {
    if (newQuantity <= 0) return;
    setPoItems(
      poItems.map((item) =>
        item.id === id ? { ...item, requestedQuantity: newQuantity } : item
      )
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    if (poItems.length === 0) {
      setError("Please add at least one item to the purchase order");
      setLoading(false);
      return;
    }

    try {
      // Prepare input for the server action
      const input: CreatePOWithVendorInput = {
        notes: notes || undefined,
        items: poItems.map(item => ({
          product_id: item.productId,
          requested_quantity: item.requestedQuantity
        }))
      };

      // Add vendor information based on selection
      if (vendorId) {
        // Use existing vendor
        input.vendor_id = vendorId;
      } else if (showNewVendorForm && newVendorName && newVendorName.trim().length > 0) {
        // Create new vendor
        input.new_vendor_name = newVendorName.trim();
        input.new_vendor_phone = newVendorPhone || undefined;
        input.new_vendor_email = newVendorEmail || undefined;
      }

      const result = await createPOWithVendor(input);

      if (result.success) {
        setSuccess(result.message || "Purchase order created successfully");
        setPoItems([]);
        setNotes("");
        setVendorId("");
        setNewVendorName("");
        setNewVendorPhone("");
        setNewVendorEmail("");
        setShowNewVendorForm(false);
        setTimeout(() => {
          router.push("/pos");
        }, 2000);
      } else {
        setError(result.error || "Failed to create purchase order");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "An unknown error occurred"
      );
    } finally {
      setLoading(false);
    }
  };

  // Get currently selected product object for preview
  const activeProduct = products.find((p) => p.id === selectedProduct);

  return (
    <div className="min-h-screen bg-gray-50 p-8 pb-20">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Link
                href="/pos"
                className="text-gray-400 hover:text-black transition-colors"
              >
                <ArrowLeft size={24} strokeWidth={3} />
              </Link>
              <h1 className="text-4xl font-black text-slate-900 uppercase tracking-tight leading-none">
                Request Stock
              </h1>
            </div>
            <p className="text-slate-500 font-bold ml-8">
              Create a new Purchase Order for admin approval.
            </p>
          </div>
        </div>

        {/* Notifications */}
        {error && (
          <div className="mb-8 p-4 bg-red-50 border-2 border-red-500 rounded-xl flex items-center gap-3 shadow-sm animate-in fade-in slide-in-from-top-2">
            <AlertCircle
              className="text-red-600 flex-shrink-0"
              size={24}
              strokeWidth={3}
            />
            <span className="font-bold text-red-900">{error}</span>
          </div>
        )}

        {success && (
          <div className="mb-8 p-4 bg-green-50 border-2 border-green-500 rounded-xl flex items-center gap-3 shadow-sm animate-in fade-in slide-in-from-top-2">
            <CheckCircle2
              className="text-green-600 flex-shrink-0"
              size={24}
              strokeWidth={3}
            />
            <span className="font-bold text-green-900">{success}</span>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 lg:grid-cols-12 gap-8"
        >
          {/* LEFT COLUMN: Add Items Form */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white p-6 rounded-3xl shadow-sm border-2 border-gray-200">
              <div className="flex items-center gap-2 mb-6">
                <Package
                  className="text-blue-600"
                  size={24}
                  strokeWidth={2.5}
                />
                <h2 className="text-xl font-black text-slate-900 uppercase">
                  Select Product
                </h2>
              </div>

              {/* Search */}
              <div className="mb-4 relative">
                <Search
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
                  size={20}
                  strokeWidth={3}
                />
                <input
                  type="text"
                  placeholder="SEARCH DATABASE..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-12 pr-4 py-4 border-2 border-gray-200 rounded-xl focus:border-black focus:ring-0 outline-none font-bold uppercase placeholder:text-gray-400 transition-all"
                />
              </div>

              {/* Dropdown */}
              <div className="mb-6">
                <select
                  value={selectedProduct || ""}
                  onChange={(e) => setSelectedProduct(e.target.value || null)}
                  className="w-full px-4 py-4 border-2 border-gray-200 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-slate-900 bg-white cursor-pointer appearance-none"
                  // Note: In a real app, use a custom Select component for better styling.
                  // Standard selects are hard to style perfectly.
                >
                  <option value="">-- CHOOSE ITEM --</option>
                  {products
                    .filter(
                      (p) => !poItems.some((item) => item.productId === p.id)
                    )
                    .map((product) => (
                      <option
                        key={product.id}
                        value={product.id}
                        className="font-bold"
                      >
                        {product.name} {product.sku ? `[${product.sku}]` : ""}
                      </option>
                    ))}
                </select>
              </div>

              {/* Preview Area (Only if selected) */}
              {activeProduct && (
                <div className="mb-6 bg-slate-50 p-4 rounded-xl border border-slate-200 flex gap-4 items-center animate-in fade-in">
                  <div className="h-16 w-16 bg-white rounded-lg border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                    {activeProduct.image_url ? (
                      <img
                        src={activeProduct.image_url}
                        alt="Product"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Package className="text-slate-300" size={24} />
                    )}
                  </div>
                  <div className="overflow-hidden">
                    <p className="font-black text-slate-900 truncate uppercase">
                      {activeProduct.name}
                    </p>
                    <p className="text-sm font-bold text-slate-500">
                      Stock: {activeProduct.current_stock ?? 0}
                    </p>
                  </div>
                </div>
              )}

              {/* Quantity & Add */}
              <div className="grid grid-cols-3 gap-4">
                <div className="col-span-1">
                  <input
                    type="number"
                    min="1"
                    value={quantity}
                    onChange={(e) =>
                      setQuantity(Math.max(1, parseInt(e.target.value) || 1))
                    }
                    className="w-full px-4 py-4 border-2 border-gray-200 rounded-xl focus:border-black focus:ring-0 outline-none font-black text-center text-lg"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddItem}
                  disabled={!selectedProduct}
                  className="col-span-2 bg-black hover:bg-slate-800 disabled:bg-gray-200 disabled:text-gray-400 text-white font-black uppercase tracking-wide rounded-xl transition-all active:scale-[0.98] flex items-center justify-center gap-2"
                >
                  <Plus size={20} strokeWidth={4} />
                  Add to List
                </button>
              </div>
            </div>

            {/* Notes Section */}
            <div className="bg-white p-6 rounded-3xl shadow-sm border-2 border-gray-200">
              <div className="flex items-center gap-2 mb-4">
                <FileText
                  className="text-blue-600"
                  size={24}
                  strokeWidth={2.5}
                />
                <h2 className="text-xl font-black text-slate-900 uppercase">
                  Notes
                </h2>
              </div>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional notes for the admin..."
                rows={4}
                className="w-full p-4 border-2 border-gray-200 rounded-xl focus:border-black focus:ring-0 outline-none font-medium resize-none"
              />
            </div>

            {/* Vendor Selection */}
            <div className="bg-white p-6 rounded-3xl shadow-sm border-2 border-gray-200">
              <div className="flex items-center gap-2 mb-4">
                <Package
                  className="text-blue-600"
                  size={24}
                  strokeWidth={2.5}
                />
                <h2 className="text-xl font-black text-slate-900 uppercase">
                  Select Vendor
                </h2>
              </div>

              <div className="mb-4">
                <label htmlFor="vendor-select" className="block text-sm font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Choose Vendor
                </label>
                <select
                  id="vendor-select"
                  value={vendorId}
                  onChange={(e) => setVendorId(e.target.value)}
                  className="w-full px-4 py-4 border-2 border-gray-200 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-slate-900 bg-white cursor-pointer"
                >
                  <option value="">-- SELECT VENDOR --</option>
                  {vendors.map((vendor) => (
                    <option key={vendor.id} value={vendor.id}>
                      {vendor.name}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => setShowNewVendorForm(!showNewVendorForm)}
                className="w-full bg-gray-100 hover:bg-gray-200 text-slate-900 font-bold uppercase tracking-wide rounded-xl py-3 transition-all"
              >
                {showNewVendorForm ? "Cancel" : "+ Add New Vendor"}
              </button>

              {showNewVendorForm && (
                <div className="mt-4 p-4 bg-slate-50 rounded-xl border border-slate-200">
                  <h3 className="font-bold text-slate-900 uppercase tracking-wider mb-3">New Vendor Details</h3>

                  <div className="space-y-3">
                    <div>
                      <label htmlFor="new-vendor-name" className="block text-sm font-bold text-slate-700 uppercase tracking-wider mb-1">
                        Vendor Name *
                      </label>
                      <input
                        id="new-vendor-name"
                        type="text"
                        value={newVendorName}
                        onChange={(e) => setNewVendorName(e.target.value)}
                        placeholder="Enter vendor name"
                        className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-black focus:ring-0 outline-none font-bold uppercase"
                        required
                      />
                    </div>

                    <div>
                      <label htmlFor="new-vendor-phone" className="block text-sm font-bold text-slate-700 uppercase tracking-wider mb-1">
                        Phone Number
                      </label>
                      <input
                        id="new-vendor-phone"
                        type="tel"
                        value={newVendorPhone}
                        onChange={(e) => setNewVendorPhone(e.target.value)}
                        placeholder="Enter phone number"
                        className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-black focus:ring-0 outline-none font-bold"
                      />
                    </div>

                    <div>
                      <label htmlFor="new-vendor-email" className="block text-sm font-bold text-slate-700 uppercase tracking-wider mb-1">
                        Email
                      </label>
                      <input
                        id="new-vendor-email"
                        type="email"
                        value={newVendorEmail}
                        onChange={(e) => setNewVendorEmail(e.target.value)}
                        placeholder="Enter email address"
                        className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-black focus:ring-0 outline-none font-bold lowercase"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: Order Summary */}
          <div className="lg:col-span-7 flex flex-col h-full">
            <div className="bg-white p-6 rounded-3xl shadow-lg border-2 border-slate-900 flex-1 flex flex-col">
              <div className="flex items-center justify-between mb-6 pb-4 border-b-2 border-gray-100">
                <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tight">
                  Order Summary
                </h2>
                <span className="bg-slate-100 text-slate-600 px-3 py-1 rounded-full text-xs font-black uppercase">
                  {poItems.length} Items
                </span>
              </div>

              {/* List */}
              <div className="flex-1 overflow-y-auto min-h-[300px] pr-2">
                {poItems.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-gray-300">
                    <Package size={64} strokeWidth={1} className="mb-4" />
                    <p className="text-lg font-black uppercase">
                      Your list is empty
                    </p>
                    <p className="font-medium text-sm">
                      Add items from the left to start.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {poItems.map((item) => {
                      const product = products.find(
                        (p) => p.id === item.productId
                      );
                      return (
                        <div
                          key={item.id}
                          className="group flex items-center gap-4 p-4 rounded-xl border-2 border-gray-100 hover:border-blue-200 hover:bg-blue-50/50 transition-all"
                        >
                          {/* Image Thumb */}
                          <div className="h-14 w-14 bg-white rounded-lg border border-gray-200 shrink-0 overflow-hidden flex items-center justify-center">
                            {product?.image_url ? (
                              <img
                                src={product.image_url}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <Package size={20} className="text-gray-300" />
                            )}
                          </div>

                          {/* Details */}
                          <div className="flex-1 min-w-0">
                            <h3 className="font-black text-slate-900 uppercase truncate text-sm md:text-base">
                              {item.productName}
                            </h3>
                            <p className="text-xs font-bold text-gray-400 font-mono mt-0.5">
                              SKU: {item.sku || "N/A"}
                            </p>
                          </div>

                          {/* Controls */}
                          <div className="flex items-center gap-3 bg-white border border-gray-200 rounded-lg p-1 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                handleQuantityChange(
                                  item.id,
                                  item.requestedQuantity - 1
                                )
                              }
                              disabled={item.requestedQuantity <= 1}
                              className="h-7 w-7 flex items-center justify-center rounded bg-gray-100 hover:bg-gray-200 disabled:opacity-30 text-slate-700 transition-colors"
                            >
                              <Minus size={14} strokeWidth={3} />
                            </button>
                            <span className="font-black w-6 text-center text-sm">
                              {item.requestedQuantity}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleQuantityChange(
                                  item.id,
                                  item.requestedQuantity + 1
                                )
                              }
                              className="h-7 w-7 flex items-center justify-center rounded bg-black text-white hover:bg-slate-800 transition-colors"
                            >
                              <Plus size={14} strokeWidth={3} />
                            </button>
                          </div>

                          {/* Delete */}
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(item.id)}
                            className="h-10 w-10 flex items-center justify-center rounded-xl text-gray-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                          >
                            <Trash2 size={20} strokeWidth={2} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Footer Actions */}
              <div className="pt-6 mt-6 border-t-2 border-gray-100 flex gap-4">
                <Link
                  href="/pos"
                  className="px-6 py-4 rounded-xl font-bold uppercase tracking-wide border-2 border-gray-200 text-gray-500 hover:border-gray-900 hover:text-black transition-all"
                >
                  Cancel
                </Link>
                <button
                  type="submit"
                  disabled={loading || poItems.length === 0}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-black text-lg uppercase tracking-wide rounded-xl py-4 transition-all shadow-lg active:scale-[0.99] flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <>
                      <Loader2 className="animate-spin" /> Processing...
                    </>
                  ) : (
                    "Confirm Order"
                  )}
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
