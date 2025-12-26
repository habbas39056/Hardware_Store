"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { Product } from "@/types/supabase";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Eye,
  EyeOff,
  Plus,
  Upload,
  Edit,
  AlertCircle,
  Image as ImageIcon,
  Loader2,
} from "lucide-react";
import Link from "next/link";

export default function InventoryPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchProducts();
  }, []);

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
        setError("No profile found for user");
        return;
      }

      let query = supabase.from("products").select(`
          id,
          store_id,
          name,
          sku,
          cost_price,
          selling_price,
          current_stock,
          image_url,
          created_at
        `);

      // Both store users and admins assigned to a store can only see their store's products
      query = query.eq("store_id", profile.store_id);

      const { data, error } = await query.order("created_at", {
        ascending: false,
      });

      if (error) {
        setError("Failed to fetch products: " + error.message);
        return;
      }

      setProducts(data || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "An unknown error occurred"
      );
    } finally {
      setLoading(false);
    }
  };

  const hasImage = (product: Product) => {
    return !!product.image_url;
  };

  const getImageStatus = (product: Product) => {
    if (product.image_url) {
      return {
        status: "with_image",
        text: "HAS IMAGE",
        color: "bg-green-100 text-green-900 border-green-200",
      };
    } else {
      return {
        status: "missing",
        text: "NO IMAGE",
        color: "bg-red-100 text-red-900 border-red-200",
      };
    }
  };

  if (loading) {
    return (
      <div className="p-8 max-w-7xl mx-auto min-h-screen bg-gray-50">
        <div className="flex justify-between items-center mb-10 border-b-2 border-gray-200 pb-6">
          <h1 className="text-4xl font-black text-black uppercase tracking-tight">
            MY INVENTORY
          </h1>
          <Button
            asChild
            className="bg-black hover:bg-gray-800 text-white font-bold uppercase tracking-wide px-6 py-6 rounded-xl shadow-lg"
          >
            <Link href="/store-inventory/add">
              <Plus className="mr-2 h-5 w-5" strokeWidth={3} />
              ADD PRODUCT
            </Link>
          </Button>
        </div>
        <div className="text-center py-20">
          <Loader2 className="h-12 w-12 animate-spin text-black mx-auto mb-4" />
          <p className="text-xl font-bold text-gray-500 uppercase tracking-wide">
            Loading products...
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8 max-w-7xl mx-auto min-h-screen bg-gray-50">
        <div className="flex justify-between items-center mb-10">
          <h1 className="text-4xl font-black text-black uppercase tracking-tight">
            MY INVENTORY
          </h1>
          <Button
            asChild
            className="bg-black hover:bg-gray-800 text-white font-bold uppercase tracking-wide px-6 py-6 rounded-xl shadow-lg"
          >
            <Link href="/store-inventory/add">
              <Plus className="mr-2 h-5 w-5" strokeWidth={3} />
              ADD PRODUCT
            </Link>
          </Button>
        </div>
        <div className="bg-red-50 border-2 border-red-500 rounded-xl p-6 shadow-md">
          <div className="flex items-center gap-4">
            <AlertCircle className="h-8 w-8 text-red-600" strokeWidth={2.5} />
            <div>
              <h3 className="text-lg font-black text-red-900 uppercase">
                Error loading products
              </h3>
              <div className="mt-1 text-base font-bold text-red-800">
                {error}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-7xl mx-auto min-h-screen bg-gray-50">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 border-b-2 border-gray-200 pb-6 gap-4">
        <div>
          <h1 className="text-5xl font-black text-black uppercase tracking-tighter">
            MY INVENTORY
          </h1>
          <p className="text-gray-500 font-bold mt-2 text-lg">
            Manage your store stock and details.
          </p>
        </div>

        <Button
          asChild
          className="bg-blue-600 hover:bg-blue-700 text-white font-black uppercase tracking-wide px-8 py-6 rounded-xl shadow-lg transition-all active:scale-95 text-lg"
        >
          <Link href="/store-inventory/add">
            <Plus className="mr-2 h-6 w-6" strokeWidth={3} />
            ADD PRODUCT
          </Link>
        </Button>
      </div>

      {products.length === 0 ? (
        <div className="text-center py-24 bg-white rounded-3xl border-2 border-dashed border-gray-300">
          <ImageIcon className="mx-auto h-20 w-20 text-gray-300 mb-6" />
          <h3 className="text-2xl font-black text-black uppercase tracking-wide">
            No products found
          </h3>
          <p className="mt-2 text-lg font-bold text-gray-500">
            Get started by adding a new product to your inventory.
          </p>
          <div className="mt-8">
            <Button
              asChild
              className="bg-black hover:bg-gray-800 text-white font-bold uppercase px-8 py-6 rounded-xl shadow-xl"
            >
              <Link href="/store-inventory/add">
                <Upload className="mr-2 h-5 w-5" strokeWidth={3} />
                ADD FIRST PRODUCT
              </Link>
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {products.map((product) => {
            const imageStatus = getImageStatus(product);
            return (
              <Card
                key={product.id}
                className="overflow-hidden border-2 border-gray-200 rounded-2xl shadow-sm hover:shadow-xl transition-all duration-300 hover:border-gray-300 bg-white group"
              >
                <CardHeader className="pb-3 border-b-2 border-gray-100 bg-gray-50">
                  <div className="flex justify-between items-start gap-2">
                    <CardTitle className="text-xl font-black text-black uppercase leading-tight">
                      {product.name}
                    </CardTitle>
                    <Badge
                      className={`${imageStatus.color} font-extrabold border uppercase rounded-md px-2 py-1 shadow-sm`}
                    >
                      {imageStatus.text}
                    </Badge>
                  </div>
                  {product.sku && (
                    <p className="text-sm font-bold text-gray-400 font-mono tracking-wide">
                      SKU: {product.sku}
                    </p>
                  )}
                </CardHeader>
                <CardContent className="pt-6">
                  <div className="space-y-5">
                    {/* Image Preview Section */}
                    <div className="relative rounded-xl overflow-hidden border-2 border-gray-100 bg-white aspect-video">
                      {product.image_url ? (
                        <>
                          <img
                            src={product.image_url}
                            alt={`${product.name} - Product Image`}
                            className="w-full h-full object-contain p-2"
                            onError={(e) => {
                              const target = e.target as HTMLImageElement;
                              target.src = "/placeholder-image.jpg";
                            }}
                          />
                          <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                            <Eye className="h-10 w-10 text-white drop-shadow-lg" />
                          </div>
                        </>
                      ) : (
                        <div className="flex flex-col items-center justify-center h-full text-gray-300 bg-gray-50">
                          <EyeOff className="h-10 w-10 mb-2" />
                          <p className="text-xs font-black uppercase tracking-wider">
                            No Image
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Product Details */}
                    <div className="space-y-3 bg-gray-50 p-4 rounded-xl border border-gray-100">
                      {product.cost_price !== undefined &&
                        product.cost_price !== null && (
                          <div className="flex justify-between text-sm items-center">
                            <span className="font-extrabold text-gray-400 uppercase tracking-wider text-xs">
                              Cost Price
                            </span>
                            <span className="font-black text-gray-700 text-lg">
                              Rs {product.cost_price.toFixed(2)}
                            </span>
                          </div>
                        )}
                      {product.selling_price !== undefined &&
                        product.selling_price !== null && (
                          <div className="flex justify-between text-sm items-center">
                            <span className="font-extrabold text-gray-400 uppercase tracking-wider text-xs">
                              Selling Price
                            </span>
                            <span className="font-black text-black text-xl">
                              Rs {product.selling_price.toFixed(2)}
                            </span>
                          </div>
                        )}
                      {product.current_stock !== undefined &&
                        product.current_stock !== null && (
                          <div className="flex justify-between text-sm items-center pt-2 border-t border-gray-200">
                            <span className="font-extrabold text-gray-400 uppercase tracking-wider text-xs">
                              Stock Level
                            </span>
                            <span
                              className={`font-black text-lg px-3 py-0.5 rounded-full ${
                                product.current_stock > 10
                                  ? "bg-green-100 text-green-800"
                                  : product.current_stock > 0
                                  ? "bg-yellow-100 text-yellow-800"
                                  : "bg-red-100 text-red-800"
                              }`}
                            >
                              {product.current_stock}
                            </span>
                          </div>
                        )}
                    </div>

                    {/* Action Buttons */}
                    <div className="grid grid-cols-2 gap-3 pt-2">
                      <Button
                        variant="outline"
                        asChild
                        className="border-2 border-gray-200 hover:border-black hover:bg-black hover:text-white font-bold uppercase transition-all"
                      >
                        <Link href={`/store-inventory/edit/${product.id}`}>
                          <Edit className="h-4 w-4 mr-2" strokeWidth={3} />
                          EDIT
                        </Link>
                      </Button>
                      {hasImage(product) && (
                        <Button
                          variant="outline"
                          asChild
                          className="border-2 border-gray-200 hover:border-blue-600 hover:bg-blue-600 hover:text-white font-bold uppercase transition-all"
                        >
                          <Link
                            href={`/store-inventory/edit/${product.id}#images`}
                          >
                            <Eye className="h-4 w-4 mr-2" strokeWidth={3} />
                            VIEW
                          </Link>
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Summary Section */}
      <div className="mt-12 bg-black rounded-2xl shadow-2xl p-8 text-white">
        <h2 className="text-2xl font-black uppercase tracking-tight mb-6 border-b border-gray-800 pb-4">
          Inventory Overview
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="bg-gray-900 p-6 rounded-xl border border-gray-800">
            <div className="text-4xl font-black text-blue-400">
              {products.length}
            </div>
            <div className="text-sm font-bold text-gray-400 uppercase tracking-wider mt-1">
              Total Products
            </div>
          </div>
          <div className="bg-gray-900 p-6 rounded-xl border border-gray-800">
            <div className="text-4xl font-black text-green-400">
              {products.filter((p) => p.image_url).length}
            </div>
            <div className="text-sm font-bold text-gray-400 uppercase tracking-wider mt-1">
              With Images
            </div>
          </div>
          <div className="bg-gray-900 p-6 rounded-xl border border-gray-800">
            <div className="text-4xl font-black text-red-400">
              {products.filter((p) => !p.image_url).length}
            </div>
            <div className="text-sm font-bold text-gray-400 uppercase tracking-wider mt-1">
              Missing Images
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
