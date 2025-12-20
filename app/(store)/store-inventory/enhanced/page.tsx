"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { Product } from "@/types/supabase";
import { Button } from "@/components/ui/button";
import {
  Eye,
  EyeOff,
  Upload,
  Edit,
  AlertCircle,
  Image as ImageIcon,
  Search,
  Filter,
  CheckCircle,
  Package,
  ArrowRight,
  LayoutGrid,
  List,
} from "lucide-react";
import Link from "next/link";

export default function EnhancedInventoryPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [filter, setFilter] = useState<"all" | "with_image" | "without_image">(
    "all"
  );
  const [verificationMode, setVerificationMode] = useState(false);
  const [verifiedProducts, setVerifiedProducts] = useState<
    Record<string, boolean>
  >({});

  useEffect(() => {
    fetchProducts();
  }, []);

  useEffect(() => {
    // Apply search and filter
    let result = [...products];

    // Apply search
    if (searchTerm) {
      result = result.filter(
        (product) =>
          product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          (product.sku &&
            product.sku.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }

    // Apply filter
    if (filter !== "all") {
      result = result.filter((product) => {
        const hasImage = !!product.image_url;
        switch (filter) {
          case "with_image":
            return hasImage;
          case "without_image":
            return !hasImage;
          default:
            return true;
        }
      });
    }
    setFilteredProducts(result);
  }, [products, searchTerm, filter]);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const supabase = createClient();

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setError("Not authenticated");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role, store_id")
        .eq("id", user.id)
        .single();

      if (profileError || !profile) {
        setError("No profile found");
        return;
      }

      // ⚠️ FIX: Added 'store_id' to selection to satisfy TypeScript
      let query = supabase.from("products").select(`
          id,
          name,
          sku,
          cost_price,
          selling_price,
          current_stock,
          image_url,
          created_at,
          store_id 
        `);

      if (profile.role === "store_user") {
        query = query.eq("store_id", profile.store_id);
      }

      const { data, error } = await query.order("created_at", {
        ascending: false,
      });

      if (error) throw error;

      setProducts(data || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "An unknown error occurred"
      );
    } finally {
      setLoading(false);
    }
  };

  const toggleVerification = (productId: string) => {
    setVerifiedProducts((prev) => ({ ...prev, [productId]: !prev[productId] }));
  };

  const allVerified =
    products.length > 0 && products.every((p) => verifiedProducts[p.id]);

  // Loading State
  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-4 border-slate-900"></div>
          <p className="font-bold text-slate-500 uppercase tracking-widest animate-pulse">
            Loading Inventory...
          </p>
        </div>
      </div>
    );
  }

  // Error State
  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 p-8 flex items-center justify-center">
        <div className="bg-white p-8 rounded-3xl border-2 border-red-100 shadow-xl text-center max-w-md">
          <div className="bg-red-50 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 text-red-500">
            <AlertCircle size={32} />
          </div>
          <h2 className="text-2xl font-black text-slate-900 uppercase">
            Error Loading Data
          </h2>
          <p className="text-slate-500 mt-2 mb-6">{error}</p>
          <Button
            onClick={() => window.location.reload()}
            variant="outline"
            className="border-2 border-slate-200 font-bold uppercase"
          >
            Try Again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-8 pb-20">
      <div className="max-w-[1600px] mx-auto">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-10 gap-6">
          <div>
            <h1 className="text-5xl font-black text-slate-900 uppercase tracking-tighter leading-none flex items-center gap-3">
              <Package size={48} className="text-slate-900" />
              Inventory
            </h1>
            <p className="text-slate-500 font-bold text-lg mt-2 uppercase tracking-wide">
              Manage Stock & Visuals
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button
              variant={verificationMode ? "default" : "outline"}
              onClick={() => setVerificationMode(!verificationMode)}
              className={`h-12 px-6 rounded-xl font-black uppercase tracking-wide border-2 transition-all ${
                verificationMode
                  ? "bg-green-600 hover:bg-green-700 border-green-600 text-white shadow-lg shadow-green-200"
                  : "bg-white border-slate-200 text-slate-600 hover:border-slate-900 hover:text-slate-900"
              }`}
            >
              <CheckCircle className="mr-2 h-5 w-5" />
              {verificationMode ? "Finish Verification" : "Verify Mode"}
            </Button>

            <Button
              asChild
              className="h-12 px-6 bg-slate-900 hover:bg-black text-white rounded-xl font-black uppercase tracking-wide shadow-lg hover:shadow-slate-300 transition-all"
            >
              <Link href="/(store)/store-inventory/add">
                <Upload className="mr-2 h-5 w-5" />
                Add Product
              </Link>
            </Button>
          </div>
        </div>

        {/* Controls Bar */}
        <div className="bg-white p-4 rounded-3xl border-2 border-slate-100 shadow-sm mb-8 flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search
              className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
              size={20}
            />
            <input
              type="text"
              placeholder="SEARCH SKU OR NAME..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-12 pr-4 py-3 bg-slate-50 border-2 border-slate-100 rounded-xl focus:border-slate-900 focus:outline-none font-bold text-slate-900 placeholder:text-slate-400 transition-colors uppercase"
            />
          </div>

          <div className="flex items-center gap-2 bg-slate-50 p-2 rounded-xl border-2 border-slate-100">
            <Filter size={20} className="text-slate-400 ml-2" />
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value as any)}
              className="bg-transparent border-none focus:ring-0 font-bold text-slate-700 uppercase cursor-pointer py-2 pr-8"
            >
              <option value="all">Show All</option>
              <option value="with_image">Has Image</option>
              <option value="without_image">No Image</option>
            </select>
          </div>
        </div>

        {/* Verification Stats Bar */}
        {verificationMode && (
          <div className="bg-slate-900 text-white p-6 rounded-3xl shadow-xl mb-8 flex flex-col md:flex-row justify-between items-center animate-in slide-in-from-top-4">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-green-500 rounded-xl text-white">
                <CheckCircle size={28} />
              </div>
              <div>
                <h3 className="font-black text-xl uppercase">
                  Stock Verification Active
                </h3>
                <p className="text-slate-400 font-medium text-sm">
                  Tap items below to mark them as counted.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-6 mt-4 md:mt-0 bg-slate-800 px-6 py-3 rounded-2xl border border-slate-700">
              <div className="text-right">
                <div className="text-3xl font-black">
                  {Object.values(verifiedProducts).filter(Boolean).length}{" "}
                  <span className="text-slate-500 text-lg">
                    / {products.length}
                  </span>
                </div>
                <div className="text-[10px] uppercase font-bold text-slate-400 tracking-widest">
                  Verified
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Empty State */}
        {filteredProducts.length === 0 ? (
          <div className="bg-white rounded-3xl border-2 border-dashed border-slate-200 p-20 text-center">
            <div className="bg-slate-50 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
              <Package className="text-slate-300" size={40} />
            </div>
            <h3 className="text-2xl font-black text-slate-900 uppercase">
              No Products Found
            </h3>
            <p className="text-slate-500 font-medium mt-2 mb-8">
              Adjust filters or add your first item.
            </p>
            {!searchTerm && filter === "all" && (
              <Button
                asChild
                className="bg-slate-900 text-white font-bold uppercase rounded-xl px-8 py-6"
              >
                <Link href="/(store)/store-inventory/add">
                  Add First Product
                </Link>
              </Button>
            )}
          </div>
        ) : (
          /* Product Grid */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {filteredProducts.map((product) => {
              const hasImg = !!product.image_url;
              const isVerified = verifiedProducts[product.id] || false;

              return (
                <div
                  key={product.id}
                  onClick={() =>
                    verificationMode && toggleVerification(product.id)
                  }
                  className={`group bg-white rounded-3xl border-2 overflow-hidden transition-all hover:shadow-xl cursor-pointer
                    ${
                      verificationMode
                        ? isVerified
                          ? "border-green-500 ring-2 ring-green-500 ring-offset-2"
                          : "border-slate-100 opacity-60 hover:opacity-100"
                        : "border-slate-100 hover:border-blue-200"
                    }
                  `}
                >
                  {/* Image Area */}
                  <div className="aspect-square relative bg-slate-50 overflow-hidden">
                    {hasImg ? (
                      <img
                        src={product.image_url!}
                        alt={product.name}
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-slate-300">
                        <ImageIcon size={48} />
                        <span className="text-xs font-bold uppercase mt-2">
                          No Image
                        </span>
                      </div>
                    )}

                    {/* Floating Status Badges */}
                    <div className="absolute top-3 right-3 flex flex-col gap-2">
                      {/* Verification Badge */}
                      {verificationMode && (
                        <div
                          className={`h-8 w-8 rounded-full flex items-center justify-center shadow-md transition-all ${
                            isVerified
                              ? "bg-green-500 text-white"
                              : "bg-white text-slate-300"
                          }`}
                        >
                          <CheckCircle size={18} strokeWidth={3} />
                        </div>
                      )}
                    </div>

                    {/* Hover Overlay Actions (Only when not in Verify Mode) */}
                    {!verificationMode && (
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                        <Link
                          href={`/admin-products/edit/${product.id}`}
                          className="h-10 w-10 bg-white rounded-full flex items-center justify-center text-slate-900 hover:bg-blue-500 hover:text-white transition-colors"
                        >
                          <Edit size={18} />
                        </Link>
                        {hasImg && (
                          <Link
                            href={`/admin-products/edit/${product.id}#images`}
                            className="h-10 w-10 bg-white rounded-full flex items-center justify-center text-slate-900 hover:bg-blue-500 hover:text-white transition-colors"
                          >
                            <Eye size={18} />
                          </Link>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Info Area */}
                  <div className="p-5">
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="font-black text-slate-900 uppercase leading-tight line-clamp-2">
                        {product.name}
                      </h3>
                    </div>

                    <div className="flex items-center gap-2 mb-4">
                      <span className="px-2 py-1 bg-slate-100 rounded text-[10px] font-black uppercase text-slate-500 tracking-wider">
                        SKU: {product.sku || "N/A"}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-sm border-t border-slate-100 pt-3">
                      <div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase">
                          Price
                        </p>
                        <p className="font-black text-slate-900">
                          ${product.selling_price?.toFixed(2) || "0.00"}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] font-bold text-slate-400 uppercase">
                          Stock
                        </p>
                        <p
                          className={`font-black ${
                            (product.current_stock || 0) < 5
                              ? "text-red-500"
                              : "text-slate-900"
                          }`}
                        >
                          {product.current_stock || 0}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
