"use client";

import React from "react";
import { Product } from "@/types/supabase";
import Link from "next/link";
import { Edit, Eye, Package, Hash } from "lucide-react";

interface ProductCardProps {
  product: Product;
  onProductUpdate?: (product: Product) => void;
}

export default function ProductCard({
  product,
  onProductUpdate,
}: ProductCardProps) {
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

  // Format price with currency symbol
  const formatPrice = (price: number | null | undefined) => {
    if (price === null || price === undefined) return "N/A";
    return `Rs ${price.toFixed(2)}`;
  };

  // Format stock with appropriate text
  const formatStock = (stock: number | null | undefined) => {
    if (stock === null || stock === undefined) return "N/A";
    return stock;
  };

  return (
    <div className="bg-white border-2 border-gray-200 rounded-xl p-4 md:p-6 hover:shadow-lg transition-shadow flex flex-col h-full">
      {/* Product Image */}
      <div className="flex justify-center mb-3 md:mb-4">
        {(product.product_type === "sheet" ||
          product.product_type === "wood") &&
          specifications ? (
          <div className="flex space-x-2">
            {(specifications.front_side?.image_url ||
              specifications.shiny_finish_image_url ||
              specifications.front_image_url) && (
                <img
                  src={
                    specifications.front_side?.image_url ||
                    specifications.shiny_finish_image_url ||
                    specifications.front_image_url
                  }
                  alt={`${product.name} front`}
                  className="w-12 h-12 md:w-16 md:h-16 object-contain rounded-lg border border-gray-200"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = "/placeholder-image.jpg";
                  }}
                />
              )}
            {(specifications.back_side?.image_url ||
              specifications.textured_finish_image_url ||
              specifications.back_image_url) && (
                <img
                  src={
                    specifications.back_side?.image_url ||
                    specifications.textured_finish_image_url ||
                    specifications.back_image_url
                  }
                  alt={`${product.name} back`}
                  className="w-12 h-12 md:w-16 md:h-16 object-contain rounded-lg border border-gray-200"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = "/placeholder-image.jpg";
                  }}
                />
              )}
          </div>
        ) : product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            className="w-24 h-24 md:w-32 md:h-32 object-contain rounded-lg"
            onError={(e) => {
              (e.target as HTMLImageElement).src = "/placeholder-image.jpg";
            }}
          />
        ) : (
          <div className="w-24 h-24 md:w-32 md:h-32 bg-gray-100 rounded-lg flex items-center justify-center">
            <span className="text-black text-[10px] md:text-sm font-bold uppercase">
              No Image
            </span>
          </div>
        )}
      </div>

      {/* Product Info */}
      <div className="flex-1">
        <div className="flex justify-between items-start mb-1 md:mb-2">
          <h3 className="font-black text-sm md:text-lg text-black truncate max-w-[70%]">
            {product.name}
          </h3>
          {product.product_type && (
            <span
              className={`text-[8px] md:text-[10px] px-1.5 md:px-2 py-0.5 md:py-1 rounded-full font-black uppercase border ${product.product_type === "hardware" ||
                product.product_type === "pvc"
                ? "bg-blue-50 text-blue-700 border-blue-100"
                : product.product_type === "wood"
                  ? "bg-amber-50 text-amber-700 border-amber-100"
                  : "bg-purple-50 text-purple-700 border-purple-100"
                }`}
            >
              {product.product_type.replace("_", " ")}
            </span>
          )}
        </div>

        {product.sku && (
          <div className="flex items-center text-black text-[10px] md:text-sm mb-2 md:mb-3">
            <Hash size={10} className="mr-1" />
            <span className="truncate">{product.sku}</span>
          </div>
        )}

        {/* Sheet Details (Grade, Thickness, Color) */}
        {(product.product_type === "sheet" ||
          product.product_type === "wood") &&
          specifications && (
            <div className="text-[10px] md:text-sm text-black mb-2 space-y-1 bg-gray-50 p-2 md:p-3 rounded-lg border border-gray-100">
              <div className="flex justify-between">
                <span className="font-bold">Grade:</span>
                <span>{specifications.grading || "N/A"}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-bold">Size:</span>
                <span className="truncate ml-2">{specifications.dimensions?.size || "N/A"}</span>
              </div>
              {product.product_type === "wood" && (
                <div className="flex justify-between">
                  <span className="font-bold">Dim:</span>
                  <span className="truncate ml-2">
                    {specifications.dimensions?.length || "N/A"} x {specifications.dimensions?.width || "N/A"}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="font-bold">Color:</span>
                <span className="truncate ml-2 capitalize">
                  {specifications.front_side?.color || specifications.color || "N/A"}
                </span>
              </div>
            </div>
          )}

        {/* Hardware Details */}
        {(product.product_type === "hardware" ||
          product.product_type === "pvc") &&
          specifications?.units && (
            <div className="text-[10px] md:text-sm text-black mb-2 space-y-1 bg-blue-50 p-2 md:p-3 rounded-lg border border-blue-100">
              <div className="flex justify-between items-center">
                <span className="font-bold text-[9px] md:text-xs uppercase">Total Units:</span>
                <span className="font-black text-blue-700">
                  {specifications.units.total_pieces || 0} {specifications.units.secondary_unit || specifications.units.primary_unit || "pcs"}
                </span>
              </div>
              {specifications.units.primary_unit && specifications.units.secondary_unit && (
                <div className="hidden md:flex text-[10px] font-bold text-gray-500 uppercase justify-between border-t border-blue-100 pt-1 mt-1">
                  <span>Config:</span>
                  <span>1 {specifications.units.primary_unit} = {specifications.units.conversion_rate || 1} {specifications.units.secondary_unit}</span>
                </div>
              )}
            </div>
          )}

        {/* Price and Stock */}
        <div className="flex justify-between items-center mt-2 md:mt-3 pt-2 md:pt-3 border-t border-gray-100">
          <div className="flex flex-col">
            <span className="text-[8px] md:text-[9px] font-black uppercase text-black">
              Price
            </span>
            <span className="font-bold text-xs md:text-sm text-black">
              {formatPrice(product.selling_price)}
            </span>
          </div>
          <div className="flex flex-col items-end">
            <span className="text-[8px] md:text-[9px] font-black uppercase text-black">
              Stock
            </span>
            <div className="flex items-center text-black text-xs md:text-sm font-bold">
              <Package size={12} className="md:size-[14px] text-black mr-1" />
              {formatStock(product.current_stock)}
            </div>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex space-x-2 mt-3 md:mt-4">
        <Link
          href={`/store-inventory/edit/${product.id}`}
          className="flex-1 flex items-center justify-center px-2 md:px-3 py-1.5 md:py-2 bg-gray-100 text-black rounded-lg hover:bg-gray-200 transition-colors text-[10px] md:text-xs font-bold uppercase"
        >
          <Edit size={12} className="md:size-[14px] mr-1" /> Edit
        </Link>
        <Link
          href={`/store-inventory/${product.id}`}
          className="flex-1 flex items-center justify-center px-2 md:px-3 py-1.5 md:py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors text-[10px] md:text-xs font-bold uppercase"
        >
          <Eye size={12} className="md:size-[14px] mr-1" /> View
        </Link>
      </div>
    </div>
  );
}
