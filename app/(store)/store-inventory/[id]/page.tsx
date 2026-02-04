"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";
import {
  Loader2,
  AlertCircle,
  ArrowLeft,
  Package,
  DollarSign,
  Hash,
} from "lucide-react";

export default function ViewProductPage({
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

  // Parse specifications if available
  const specifications = product.specifications
    ? typeof product.specifications === "string"
      ? (() => {
          try {
            return JSON.parse(product.specifications);
          } catch (e) {
            console.error("Error parsing specifications:", e);
            return null;
          }
        })()
      : product.specifications
    : null;

  return (
    <div className="max-w-4xl mx-auto p-8 bg-gray-50 min-h-screen">
      {/* Header Section */}
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-4xl font-black text-black tracking-tight uppercase">
          VIEW PRODUCT
        </h1>
        <Link
          href="/store-inventory"
          className="flex items-center gap-2 text-gray-600 hover:text-black font-bold transition-colors uppercase tracking-wide"
        >
          <ArrowLeft size={20} strokeWidth={3} />
          BACK TO INVENTORY
        </Link>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-100 border-2 border-red-500 text-red-900 rounded-xl flex items-center gap-3 font-bold shadow-sm">
          <AlertCircle size={24} strokeWidth={3} />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-white p-8 rounded-2xl shadow-xl border-2 border-gray-200 space-y-8">
        {/* Product Images */}
        {product.product_type === "sheet" &&
        specifications &&
        (specifications.shiny_finish_image_url ||
          specifications.textured_finish_image_url) ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Shiny Finish Image */}
            <div className="flex flex-col items-center">
              <h3 className="font-bold text-lg text-black mb-4 uppercase tracking-wider">
                Shiny Finish Image
              </h3>
              {specifications.shiny_finish_image_url ? (
                <img
                  src={specifications.shiny_finish_image_url}
                  alt={`${product.name} - Shiny Finish`}
                  className="w-64 h-64 object-contain rounded-xl border-2 border-gray-200"
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.src = "/placeholder-image.jpg";
                  }}
                />
              ) : (
                <div className="w-64 h-64 bg-gray-100 rounded-xl flex items-center justify-center border-2 border-dashed border-gray-300">
                  <span className="text-gray-400 text-center">
                    No Shiny Finish Image
                  </span>
                </div>
              )}
            </div>

            {/* Textured Finish Image */}
            <div className="flex flex-col items-center">
              <h3 className="font-bold text-lg text-black mb-4 uppercase tracking-wider">
                Textured Finish Image
              </h3>
              {specifications.textured_finish_image_url ? (
                <img
                  src={specifications.textured_finish_image_url}
                  alt={`${product.name} - Textured Finish`}
                  className="w-64 h-64 object-contain rounded-xl border-2 border-gray-200"
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.src = "/placeholder-image.jpg";
                  }}
                />
              ) : (
                <div className="w-64 h-64 bg-gray-100 rounded-xl flex items-center justify-center border-2 border-dashed border-gray-300">
                  <span className="text-gray-400 text-center">
                    No Textured Finish Image
                  </span>
                </div>
              )}
            </div>
          </div>
        ) : (product.product_type === "wooden_sheet" ||
            product.product_type === "wood") &&
          specifications &&
          (specifications.shiny_finish_image_url ||
            specifications.textured_finish_image_url ||
            specifications.front_image_url ||
            specifications.back_image_url) ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Front Image - Check both shiny_finish_image_url and front_image_url */}
            <div className="flex flex-col items-center">
              <h3 className="font-bold text-lg text-black mb-4 uppercase tracking-wider">
                Front Image
              </h3>
              {specifications.shiny_finish_image_url ||
              specifications.front_image_url ? (
                <img
                  src={
                    specifications.shiny_finish_image_url ||
                    specifications.front_image_url
                  }
                  alt={`${product.name} - Front`}
                  className="w-64 h-64 object-contain rounded-xl border-2 border-gray-200"
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.src = "/placeholder-image.jpg";
                  }}
                />
              ) : (
                <div className="w-64 h-64 bg-gray-100 rounded-xl flex items-center justify-center border-2 border-dashed border-gray-300">
                  <span className="text-gray-400 text-center">
                    No Front Image
                  </span>
                </div>
              )}
            </div>

            {/* Back Image - Check both textured_finish_image_url and back_image_url */}
            <div className="flex flex-col items-center">
              <h3 className="font-bold text-lg text-black mb-4 uppercase tracking-wider">
                Back Image
              </h3>
              {specifications.textured_finish_image_url ||
              specifications.back_image_url ? (
                <img
                  src={
                    specifications.textured_finish_image_url ||
                    specifications.back_image_url
                  }
                  alt={`${product.name} - Back`}
                  className="w-64 h-64 object-contain rounded-xl border-2 border-gray-200"
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.src = "/placeholder-image.jpg";
                  }}
                />
              ) : (
                <div className="w-64 h-64 bg-gray-100 rounded-xl flex items-center justify-center border-2 border-dashed border-gray-300">
                  <span className="text-gray-400 text-center">
                    No Back Image
                  </span>
                </div>
              )}
            </div>
          </div>
        ) : product.image_url ? (
          <div className="flex justify-center">
            <img
              src={product.image_url}
              alt={product.name}
              className="w-64 h-64 object-contain rounded-xl border-2 border-gray-200"
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                target.src = "/placeholder-image.jpg";
              }}
            />
          </div>
        ) : (
          <div className="w-64 h-64 bg-gray-100 rounded-xl flex items-center justify-center border-2 border-dashed border-gray-300">
            <span className="text-gray-400 text-lg">No Image Available</span>
          </div>
        )}

        {/* Product Details Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Basic Information */}
          <div className="space-y-4">
            <h2 className="text-2xl font-black text-black uppercase border-b-2 border-gray-200 pb-2">
              Basic Information
            </h2>

            <div className="space-y-3">
              <div className="flex justify-between border-b border-gray-100 pb-2">
                <span className="font-bold text-gray-600 uppercase tracking-wider text-sm">
                  Name:
                </span>
                <span className="font-bold text-black">{product.name}</span>
              </div>

              <div className="flex justify-between border-b border-gray-100 pb-2">
                <span className="font-bold text-gray-600 uppercase tracking-wider text-sm">
                  SKU:
                </span>
                <span className="font-bold text-black">
                  {product.sku || "N/A"}
                </span>
              </div>

              <div className="flex justify-between border-b border-gray-100 pb-2">
                <span className="font-bold text-gray-600 uppercase tracking-wider text-sm">
                  Type:
                </span>
                <span className="font-bold text-black capitalize">
                  {product.product_type || "N/A"}
                </span>
              </div>

              <div className="flex justify-between border-b border-gray-100 pb-2">
                <span className="font-bold text-gray-600 uppercase tracking-wider text-sm">
                  Company:
                </span>
                <span className="font-bold text-black">
                  {product.company || "N/A"}
                </span>
              </div>

              <div className="flex justify-between border-b border-gray-100 pb-2">
                <span className="font-bold text-gray-600 uppercase tracking-wider text-sm">
                  Category:
                </span>
                <span className="font-bold text-black">
                  {product.category || "N/A"}
                </span>
              </div>

              <div className="flex justify-between border-b border-gray-100 pb-2">
                <span className="font-bold text-gray-600 uppercase tracking-wider text-sm">
                  Warehouse:
                </span>
                <span className="font-bold text-black">
                  {product.warehouse || "N/A"}
                </span>
              </div>
            </div>
          </div>

          {/* Pricing & Stock */}
          <div className="space-y-4">
            <h2 className="text-2xl font-black text-black uppercase border-b-2 border-gray-200 pb-2">
              Pricing & Stock
            </h2>

            <div className="space-y-3">
              <div className="flex justify-between border-b border-gray-100 pb-2">
                <span className="font-bold text-gray-600 uppercase tracking-wider text-sm flex items-center">
                  <DollarSign size={16} className="mr-2" /> Cost Price:
                </span>
                <span className="font-bold text-black">
                  {product.cost_price
                    ? `Rs ${product.cost_price.toFixed(2)}`
                    : "N/A"}
                </span>
              </div>

              <div className="flex justify-between border-b border-gray-100 pb-2">
                <span className="font-bold text-gray-600 uppercase tracking-wider text-sm flex items-center">
                  <DollarSign size={16} className="mr-2" /> Selling Price:
                </span>
                <span className="font-bold text-black ">
                  Rs {product.selling_price?.toFixed(2) || "0.00"}
                </span>
              </div>

              <div className="flex justify-between border-b border-gray-100 pb-2">
                <span className="font-bold text-black uppercase tracking-wider text-sm flex items-center">
                  <Package size={16} className="mr-2" /> Current Stock:
                </span>
                <span className="font-bold text-black">
                  {product.current_stock || 0}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Specifications for Sheet Items */}
        {product.product_type === "sheet" && specifications && (
          <div className="space-y-6">
            <h2 className="text-2xl font-black text-black uppercase border-b-2 border-gray-200 pb-2">
              Sheet Specifications
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 bg-gray-50 rounded-xl border border-gray-200">
                <div className="font-bold text-gray-600 uppercase tracking-wider text-[10px] mb-1">
                  Overall Grading
                </div>
                <div className="font-black text-xl text-black">
                  {specifications.grading || "N/A"}
                </div>
              </div>

              <div className="p-4 bg-gray-50 rounded-xl border border-gray-200">
                <div className="font-bold text-gray-600 uppercase tracking-wider text-[10px] mb-1">
                  Dimensions (Size)
                </div>
                <div className="font-black text-xl text-black">
                  {specifications.dimensions?.size || "N/A"}
                </div>
              </div>

              <div className="p-4 bg-gray-50 rounded-xl border border-gray-200">
                <div className="font-bold text-gray-600 uppercase tracking-wider text-[10px] mb-1">
                  Thickness
                </div>
                <div className="font-black text-xl text-black">
                  {specifications.dimensions?.thickness
                    ? `${specifications.dimensions.thickness} mm`
                    : "N/A"}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Front Side Feature */}
              <div className="space-y-3 p-4 bg-blue-50/50 rounded-xl border border-blue-100">
                <h3 className="font-black text-blue-800 uppercase tracking-widest text-xs border-b border-blue-200 pb-1">
                  Front Side Details
                </h3>
                <div className="flex justify-between">
                  <span className="text-sm font-bold text-gray-600 uppercase">
                    Color:
                  </span>
                  <span className="text-sm font-black text-black">
                    {specifications.front_side?.color || "N/A"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm font-bold text-gray-600 uppercase">
                    Treatment:
                  </span>
                  <span className="text-sm font-black text-black capitalize">
                    {specifications.front_side?.treatment || "N/A"}
                  </span>
                </div>
                {specifications.front_side?.treatment === "lamination" && (
                  <div className="flex justify-between">
                    <span className="text-sm font-bold text-gray-600 uppercase">
                      Finish:
                    </span>
                    <span className="text-sm font-black text-black capitalize">
                      {specifications.front_side?.finish || "Standard"}
                    </span>
                  </div>
                )}
                {specifications.front_side?.treatment === "veneering" && (
                  <div className="flex justify-between">
                    <span className="text-sm font-bold text-gray-600 uppercase">
                      Wood Type:
                    </span>
                    <span className="text-sm font-black text-black capitalize">
                      {specifications.front_side?.wood_type || "N/A"}
                    </span>
                  </div>
                )}
              </div>

              {/* Back Side Feature */}
              <div className="space-y-3 p-4 bg-orange-50/50 rounded-xl border border-orange-100">
                <h3 className="font-black text-orange-800 uppercase tracking-widest text-xs border-b border-orange-200 pb-1">
                  Back Side Details
                </h3>
                <div className="flex justify-between">
                  <span className="text-sm font-bold text-gray-600 uppercase">
                    Color:
                  </span>
                  <span className="text-sm font-black text-black">
                    {specifications.back_side?.color || "N/A"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm font-bold text-gray-600 uppercase">
                    Treatment:
                  </span>
                  <span className="text-sm font-black text-black capitalize">
                    {specifications.back_side?.treatment || "N/A"}
                  </span>
                </div>
                {specifications.back_side?.treatment === "lamination" && (
                  <div className="flex justify-between">
                    <span className="text-sm font-bold text-gray-600 uppercase">
                      Finish:
                    </span>
                    <span className="text-sm font-black text-black capitalize">
                      {specifications.back_side?.finish || "Standard"}
                    </span>
                  </div>
                )}
                {specifications.back_side?.treatment === "veneering" && (
                  <div className="flex justify-between">
                    <span className="text-sm font-bold text-gray-600 uppercase">
                      Wood Type:
                    </span>
                    <span className="text-sm font-black text-black capitalize">
                      {specifications.back_side?.wood_type || "N/A"}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Specifications for Hardware Items */}
        {product.product_type === "hardware" &&
          specifications &&
          specifications.units && (
            <div className="space-y-4">
              <h2 className="text-2xl font-black text-black uppercase border-b-2 border-gray-200 pb-2">
                Hardware Specifications
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 bg-gray-50 rounded-xl border border-gray-200">
                  <div className="font-bold text-gray-600 uppercase tracking-wider text-sm">
                    Cartons
                  </div>
                  <div className="font-bold text-black">
                    {specifications.units.cartons || "N/A"}
                  </div>
                </div>

                <div className="p-4 bg-gray-50 rounded-xl border border-gray-200">
                  <div className="font-bold text-gray-600 uppercase tracking-wider text-sm">
                    Pieces per Carton
                  </div>
                  <div className="font-bold text-black">
                    {specifications.units.pieces_per_carton || "N/A"}
                  </div>
                </div>

                <div className="p-4 bg-gray-50 rounded-xl border border-gray-200">
                  <div className="font-bold text-gray-600 uppercase tracking-wider text-sm">
                    Total Pieces
                  </div>
                  <div className="font-bold text-black">
                    {specifications.units.total_pieces || "N/A"}
                  </div>
                </div>
              </div>
            </div>
          )}

        {/* Specifications for Wooden Sheets */}
        {product.product_type === "wooden_sheet" && specifications && (
          <div className="space-y-4">
            <h2 className="text-2xl font-black text-black uppercase border-b-2 border-gray-200 pb-2">
              Wooden Sheet Specifications
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 bg-gray-50 rounded-xl border border-gray-200">
                <div className="font-bold text-gray-600 uppercase tracking-wider text-sm">
                  Thickness
                </div>
                <div className="font-bold text-black">
                  {specifications.dimensions?.thickness || "N/A"} mm
                </div>
              </div>

              <div className="p-4 bg-gray-50 rounded-xl border border-gray-200">
                <div className="font-bold text-gray-600 uppercase tracking-wider text-sm">
                  Size
                </div>
                <div className="font-bold text-black">
                  {specifications.dimensions?.size || "N/A"}
                </div>
              </div>

              <div className="p-4 bg-gray-50 rounded-xl border border-gray-200">
                <div className="font-bold text-gray-600 uppercase tracking-wider text-sm">
                  Grading
                </div>
                <div className="font-bold text-black">
                  {specifications.grading || "N/A"}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Specifications for Wood Products */}
        {product.product_type === "wood" && specifications && (
          <div className="space-y-4">
            <h2 className="text-2xl font-black text-black uppercase border-b-2 border-gray-200 pb-2">
              Wood Specifications
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 bg-gray-50 rounded-xl border border-gray-200">
                <div className="font-bold text-gray-600 uppercase tracking-wider text-sm">
                  Thickness
                </div>
                <div className="font-bold text-black">
                  {specifications.dimensions?.thickness || "N/A"} mm
                </div>
              </div>

              <div className="p-4 bg-gray-50 rounded-xl border border-gray-200">
                <div className="font-bold text-gray-600 uppercase tracking-wider text-sm">
                  Size
                </div>
                <div className="font-bold text-black">
                  {specifications.dimensions?.size || "N/A"}
                </div>
              </div>

              <div className="p-4 bg-gray-50 rounded-xl border border-gray-200">
                <div className="font-bold text-gray-600 uppercase tracking-wider text-sm">
                  Width
                </div>
                <div className="font-bold text-black">
                  {specifications.dimensions?.width || "N/A"}
                </div>
              </div>

              <div className="p-4 bg-gray-50 rounded-xl border border-gray-200">
                <div className="font-bold text-gray-600 uppercase tracking-wider text-sm">
                  Grading
                </div>
                <div className="font-bold text-black">
                  {specifications.grading || "N/A"}
                </div>
              </div>

              <div className="p-4 bg-gray-50 rounded-xl border border-gray-200">
                <div className="font-bold text-gray-600 uppercase tracking-wider text-sm">
                  Color
                </div>
                <div className="font-bold text-black">
                  {specifications.color || "N/A"}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex justify-end space-x-4 pt-6">
          <Link
            href={`/store-inventory/edit/${product.id}`}
            className="px-8 py-4 bg-blue-600 text-white font-black rounded-xl hover:bg-blue-700 transition-all uppercase tracking-wide"
          >
            EDIT PRODUCT
          </Link>
        </div>
      </div>
    </div>
  );
}
