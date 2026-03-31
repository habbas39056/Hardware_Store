"use client";

import React, { useState, useEffect } from "react";
import { Product } from "@/types/supabase";
import ProductCard from "@/src/components/products/ProductCard";
import { deleteProduct } from "@/app/actions/product-actions";
import { Trash2, Search } from "lucide-react";

interface InventoryListProps {
  initialProducts?: Product[];
  onProductUpdate?: (product: Product) => void;
}

export default function InventoryList({
  initialProducts = [],
  onProductUpdate,
}: InventoryListProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<"all" | "hardware" | "sheet" | "pvc" | "wood">(
    "all"
  );
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [loading, setLoading] = useState(false);

  // Filter products based on active tab and search query
  const filteredProducts = products.filter((product) => {
    // 1. Filter by Tab
    if (activeTab !== "all" && product.product_type !== activeTab) return false;

    // 2. Filter by Search Query
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      const nameMatch = product.name.toLowerCase().includes(query);
      const codeMatch = product.code?.toLowerCase().includes(query);
      const companyCodeMatch = product.company_code?.toLowerCase().includes(query);

      return nameMatch || codeMatch || companyCodeMatch;
    }

    return true;
  });

  const hardwareCount = products.filter(
    (p) => p.product_type === "hardware"
  ).length;
  const sheetCount = products.filter((p) => p.product_type === "sheet").length;
  const pvcCount = products.filter((p) => p.product_type === "pvc").length;
  const woodCount = products.filter((p) => p.product_type === "wood").length;

  // Load products
  useEffect(() => {
    if (initialProducts.length === 0) {
      loadProducts();
    } else {
      setProducts(initialProducts);
    }
  }, [initialProducts]);

  const loadProducts = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/products");
      const data = await response.json();
      if (data.success) {
        setProducts(data.products || []);
      }
    } catch (error) {
      console.error("Error loading products:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleProductUpdated = (updatedProduct: Product) => {
    setProducts((prev) =>
      prev.map((product) =>
        product.id === updatedProduct.id ? updatedProduct : product
      )
    );
    onProductUpdate?.(updatedProduct);
    // Refresh to ensure we get latest URLs from DB if needed
    loadProducts();
  };

  const handleDeleteProduct = async (productId: string) => {
    if (!confirm("Confirm Delete?")) return;

    try {
      const result = await deleteProduct(productId);
      if (result.success) {
        setProducts((prev) => prev.filter((p) => p.id !== productId));
      } else {
        alert("Cannot delete product with existing sales.");
      }
    } catch (error) {
      alert("Error deleting product.");
    }
  };

  return (
    <div className="w-full space-y-6 md:space-y-8">
      {/* Tabs */}
      <div className="flex border-4 border-black p-1 bg-white rounded-2xl w-full md:w-fit overflow-x-auto no-scrollbar">
        <div className="flex min-w-max gap-1">
          {[
            { id: "all", label: "All Items", count: products.length },
            { id: "hardware", label: "Hardware", count: hardwareCount },
            { id: "pvc", label: "PVC", count: pvcCount },
            { id: "sheet", label: "Sheets", count: sheetCount },
            { id: "wood", label: "Wood", count: woodCount },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-4 md:px-6 py-2 md:py-3 rounded-xl font-black text-[10px] md:text-xs uppercase tracking-widest transition-all whitespace-nowrap ${activeTab === tab.id
                ? "bg-black text-white"
                : "text-black hover:bg-gray-100"
                }`}
            >
              {tab.label} ({tab.count})
            </button>
          ))}
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search
          className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
          size={18}
        />
        <input
          type="text"
          placeholder="SEARCH..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-12 pr-4 py-3 md:py-4 border-2 border-gray-200 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-sm md:text-lg uppercase tracking-wide placeholder:text-gray-400 text-black"
        />
      </div>

      {loading ? (
        <div className="flex justify-center py-10 md:py-20">
          <div className="h-10 w-10 md:h-12 md:w-12 border-4 md:border-8 border-black border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-8">
          {filteredProducts.map((product) => (
            <div key={product.id} className="relative group">
              <button
                onClick={() => handleDeleteProduct(product.id)}
                className="absolute -top-3 -right-3 z-20 bg-white text-black border-2 border-black p-2 rounded-full shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] opacity-0 group-hover:opacity-100 transition-all hover:bg-red-500 hover:text-white"
              >
                <Trash2 size={20} strokeWidth={3} />
              </button>

              <ProductCard
                product={product}
                onProductUpdate={handleProductUpdated}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
