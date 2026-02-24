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
    <div className="bg-white border-2 border-gray-200 rounded-xl p-6 hover:shadow-lg transition-shadow flex flex-col h-full">
      {/* Product Image */}
      <div className="flex justify-center mb-4">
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
                  className="w-16 h-16 object-contain rounded-lg border border-gray-200"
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
                  className="w-16 h-16 object-contain rounded-lg border border-gray-200"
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
            className="w-32 h-32 object-contain rounded-lg"
            onError={(e) => {
              (e.target as HTMLImageElement).src = "/placeholder-image.jpg";
            }}
          />
        ) : (
          <div className="w-32 h-32 bg-gray-100 rounded-lg flex items-center justify-center">
            <span className="text-black text-sm font-bold uppercase">
              No Image
            </span>
          </div>
        )}
      </div>

      {/* Product Info */}
      <div className="flex-1">
        <div className="flex justify-between items-start mb-2">
          <h3 className="font-black text-lg text-black truncate max-w-[70%]">
            {product.name}
          </h3>
          {product.product_type && (
            <span
              className={`text-[10px] px-2 py-1 rounded-full font-black uppercase border ${product.product_type === "hardware" ||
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
          <div className="flex items-center text-black text-sm mb-3">
            <Hash size={12} className="mr-1" />
            <span className="truncate">{product.sku}</span>
          </div>
        )}

        {/* Sheet Details (Grade, Thickness, Color) */}
        {(product.product_type === "sheet" ||
          product.product_type === "wood") &&
          specifications && (
            <div className="text-sm text-black mb-2 space-y-1 bg-gray-50 p-3 rounded-lg border border-gray-100">
              <div className="flex justify-between">
                <span className="font-bold">Grade:</span>
                <span>{specifications.grading || "N/A"}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-bold">Size:</span>
                <span>{specifications.dimensions?.size || "N/A"}</span>
              </div>
              {product.product_type === "wood" && (
                <div className="flex justify-between">
                  <span className="font-bold">Dimensions:</span>
                  <span>
                    {specifications.dimensions?.length || "N/A"} x{" "}
                    {specifications.dimensions?.width || "N/A"}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="font-bold">Color:</span>
                <span className="truncate ml-4 capitalize">
                  {specifications.front_side?.color ||
                    specifications.color ||
                    "N/A"}
                </span>
              </div>
            </div>
          )}

        {/* Hardware Details */}
        {(product.product_type === "hardware" ||
          product.product_type === "pvc") &&
          specifications?.units && (
            <div className="text-sm text-black mb-2">
              <div>
                <span className="font-bold">Total Pieces:</span>{" "}
                {specifications.units.total_pieces || "N/A"}
              </div>
              {specifications.units.carton_1_pieces !== undefined ? (
                <div className="text-xs text-black">
                  Carton 1: {specifications.units.carton_1_pieces || 0}, Carton
                  2: {specifications.units.carton_2_pieces || 0}, Carton 3:{" "}
                  {specifications.units.carton_3_pieces || 0}, Carton 4:{" "}
                  {specifications.units.carton_4_pieces || 0}, Carton 5:{" "}
                  {specifications.units.carton_5_pieces || 0}
                </div>
              ) : specifications.units.cartons !== undefined &&
                specifications.units.pieces_per_carton !== undefined ? (
                <div className="text-xs text-black">
                  {specifications.units.cartons} Cartons x{" "}
                  {specifications.units.pieces_per_carton} pcs per carton
                </div>
              ) : (
                <div className="text-xs text-black">
                  Carton 1: {specifications.units.carton_1_pieces || 0}, Carton
                  2: {specifications.units.carton_2_pieces || 0}, Carton 3:{" "}
                  {specifications.units.carton_3_pieces || 0}, Carton 4:{" "}
                  {specifications.units.carton_4_pieces || 0}, Carton 5:{" "}
                  {specifications.units.carton_5_pieces || 0}
                </div>
              )}
            </div>
          )}

        {/* Price and Stock */}
        <div className="flex justify-between items-center mt-3 pt-3 border-t border-gray-100">
          <div className="flex flex-col">
            <span className="text-[9px] font-black uppercase text-black">
              Price
            </span>
            <span className="font-bold text-black">
              {formatPrice(product.selling_price)}
            </span>
          </div>
          <div className="flex flex-col items-end">
            <span className="text-[9px] font-black uppercase text-black">
              Stock
            </span>
            <div className="flex items-center text-black font-bold">
              <Package size={14} className="text-black mr-1" />
              {formatStock(product.current_stock)}
            </div>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex space-x-2 mt-4">
        <Link
          href={`/store-inventory/edit/${product.id}`}
          className="flex-1 flex items-center justify-center px-3 py-2 bg-gray-100 text-black rounded-lg hover:bg-gray-200 transition-colors text-xs font-bold uppercase"
        >
          <Edit size={14} className="mr-1" /> Edit
        </Link>
        <Link
          href={`/store-inventory/${product.id}`}
          className="flex-1 flex items-center justify-center px-3 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors text-xs font-bold uppercase"
        >
          <Eye size={14} className="mr-1" /> View
        </Link>
      </div>
    </div>
  );
}
