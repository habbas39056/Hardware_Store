"use client";

import React from "react";
import { Product } from "@/types/supabase";
import Link from "next/link";
import { Edit, Eye, Package, DollarSign, Hash } from "lucide-react";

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
        {product.product_type === "sheet" &&
        specifications &&
        (specifications.shiny_finish_image_url ||
          specifications.textured_finish_image_url ||
          specifications.front_image_url ||
          specifications.back_image_url ||
          specifications.image_url ||
          product.image_url) ? (
          <div className="flex space-x-2">
            {(specifications.shiny_finish_image_url ||
              specifications.front_image_url) && (
              <img
                src={
                  specifications.shiny_finish_image_url ||
                  specifications.front_image_url
                }
                alt={`${product.name} front`}
                className="w-16 h-16 object-contain rounded-lg border border-gray-200"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  target.src = "/placeholder-image.jpg";
                }}
              />
            )}
            {(specifications.textured_finish_image_url ||
              specifications.back_image_url) && (
              <img
                src={
                  specifications.textured_finish_image_url ||
                  specifications.back_image_url
                }
                alt={`${product.name} back`}
                className="w-16 h-16 object-contain rounded-lg border border-gray-200"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  target.src = "/placeholder-image.jpg";
                }}
              />
            )}
            {/* Fallback for single image sheets */}
            {!specifications.shiny_finish_image_url &&
              !specifications.textured_finish_image_url &&
              !specifications.front_image_url &&
              !specifications.back_image_url &&
              (specifications.image_url || product.image_url) && (
                <img
                  src={specifications.image_url || product.image_url}
                  alt={product.name}
                  className="w-32 h-32 object-contain rounded-lg"
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.src = "/placeholder-image.jpg";
                  }}
                />
              )}
          </div>
        ) : product.product_type === "wooden_sheet" &&
          specifications &&
          (specifications.front_image_url ||
            specifications.back_image_url ||
            specifications.image_url ||
            product.image_url) ? (
          <div className="flex space-x-2">
            {specifications.front_image_url && (
              <img
                src={specifications.front_image_url}
                alt={`${product.name} front`}
                className="w-16 h-16 object-contain rounded-lg border border-gray-200"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  target.src = "/placeholder-image.jpg";
                }}
              />
            )}
            {specifications.back_image_url && (
              <img
                src={specifications.back_image_url}
                alt={`${product.name} back`}
                className="w-16 h-16 object-contain rounded-lg border border-gray-200"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  target.src = "/placeholder-image.jpg";
                }}
              />
            )}
            {!specifications.front_image_url &&
              !specifications.back_image_url &&
              (specifications.image_url || product.image_url) && (
                <img
                  src={specifications.image_url || product.image_url}
                  alt={product.name}
                  className="w-32 h-32 object-contain rounded-lg"
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.src = "/placeholder-image.jpg";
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
              const target = e.target as HTMLImageElement;
              target.src = "/placeholder-image.jpg";
            }}
          />
        ) : (
          <div className="w-32 h-32 bg-gray-100 rounded-lg flex items-center justify-center">
            <span className="text-gray-400 text-sm">No Image</span>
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
              className={`text-xs px-2 py-1 rounded-full capitalize ${
                product.product_type === "hardware"
                  ? "bg-blue-100 text-blue-800"
                  : product.product_type === "sheet"
                  ? "bg-purple-100 text-purple-800"
                  : "bg-green-100 text-green-800"
              }`}
            >
              {product.product_type.replace("_", " ")}
            </span>
          )}
        </div>

        {product.sku && (
          <div className="flex items-center text-black text-sm mb-1">
            <Hash size={12} className="mr-1" />
            <span className="truncate">{product.sku}</span>
          </div>
        )}

        {/* Product-specific details */}
        {product.product_type === "wooden_sheet" && specifications && (
          <div className="text-sm text-black mb-2">
            {specifications.dimensions?.size && (
              <div>
                <span className="font-bold">Size:</span>{" "}
                {specifications.dimensions.size}
              </div>
            )}
            {specifications.dimensions?.thickness && (
              <div>
                <span className="font-bold">Thickness:</span>{" "}
                {specifications.dimensions.thickness}mm
              </div>
            )}
            {specifications.grading && (
              <div>
                <span className="font-bold">Grade:</span>{" "}
                {specifications.grading}
              </div>
            )}
          </div>
        )}

        {product.product_type === "sheet" && specifications && (
          <div className="text-sm text-black mb-2">
            {specifications.finish_type && (
              <div>
                <span className="font-bold">Finish:</span>{" "}
                {specifications.finish_type}
              </div>
            )}
            {specifications.color && (
              <div>
                <span className="font-bold">Color:</span> {specifications.color}
              </div>
            )}
            {specifications.lamination && (
              <div>
                <span className="font-bold">Lamination:</span>{" "}
                {specifications.lamination}
              </div>
            )}
            {specifications.front_texture && (
              <div>
                <span className="font-bold">Front Texture:</span>{" "}
                {specifications.front_texture}
              </div>
            )}
            {specifications.back_texture && (
              <div>
                <span className="font-bold">Back Texture:</span>{" "}
                {specifications.back_texture}
              </div>
            )}
          </div>
        )}

        {product.product_type === "hardware" &&
          specifications &&
          specifications.units && (
            <div className="text-sm text-black mb-2">
              <div>
                <span className="font-bold">Cartons:</span>{" "}
                {specifications.units.cartons || "N/A"}
              </div>
              <div>
                <span className="font-bold">Pieces/Carton:</span>{" "}
                {specifications.units.pieces_per_carton || "N/A"}
              </div>
              <div>
                <span className="font-bold">Total Pieces:</span>{" "}
                {specifications.units.total_pieces || "N/A"}
              </div>
            </div>
          )}

        {/* Price and Stock */}
        <div className="flex justify-between items-center mt-3">
          <div className="flex items-center">
            <span className="font-bold text-black">
              {formatPrice(product.selling_price)}
            </span>
          </div>
          <div className="flex items-center">
            <Package size={14} className="text-black mr-1" />
            <span className="text-black">
              {formatStock(product.current_stock)}
            </span>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex space-x-2 mt-4 pt-4 border-t border-gray-100">
        <Link
          href={`/store-inventory/edit/${product.id}`}
          className="flex-1 flex items-center justify-center px-3 py-2 bg-gray-100 text-black rounded-lg hover:bg-gray-200 transition-colors text-sm font-bold uppercase tracking-wide"
        >
          <Edit size={16} className="mr-1" />
          Edit
        </Link>
        <Link
          href={`/store-inventory/${product.id}`}
          className="flex-1 flex items-center justify-center px-3 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors text-sm font-bold uppercase tracking-wide"
        >
          <Eye size={16} className="mr-1" />
          View
        </Link>
      </div>
    </div>
  );
}
