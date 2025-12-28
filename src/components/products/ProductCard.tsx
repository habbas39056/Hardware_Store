'use client';

import React from 'react';
import { Product } from '@/types/supabase';
import Link from 'next/link';
import { Edit, Eye, Package, DollarSign, Hash } from 'lucide-react';

interface ProductCardProps {
  product: Product;
  onProductUpdate?: (product: Product) => void;
}

export default function ProductCard({ product, onProductUpdate }: ProductCardProps) {
  // Parse specifications if available
  const specifications = product.specifications ?
    (typeof product.specifications === 'string'
      ? (() => {
          try {
            return JSON.parse(product.specifications);
          } catch (e) {
            console.error('Error parsing specifications:', e);
            return null;
          }
        })()
      : product.specifications)
    : null;

  // Format price with currency symbol
  const formatPrice = (price: number | null | undefined) => {
    if (price === null || price === undefined) return 'N/A';
    return `Rs ${price.toFixed(2)}`;
  };

  // Format stock with appropriate text
  const formatStock = (stock: number | null | undefined) => {
    if (stock === null || stock === undefined) return 'N/A';
    return stock;
  };

  return (
    <div className="bg-white border-2 border-gray-200 rounded-xl p-6 hover:shadow-lg transition-shadow flex flex-col h-full">
      {/* Product Image */}
      <div className="flex justify-center mb-4">
        {product.product_type === 'wooden_sheet' && specifications && (specifications.front_image_url || specifications.image_url) ? (
          <img
            src={specifications.front_image_url || specifications.image_url}
            alt={product.name}
            className="w-32 h-32 object-contain rounded-lg"
            onError={(e) => {
              const target = e.target as HTMLImageElement;
              target.src = '/placeholder-image.jpg'; // Fallback image
            }}
          />
        ) : product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            className="w-32 h-32 object-contain rounded-lg"
            onError={(e) => {
              const target = e.target as HTMLImageElement;
              target.src = '/placeholder-image.jpg'; // Fallback image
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
            <span className={`text-xs px-2 py-1 rounded-full capitalize ${
              product.product_type === 'hardware'
                ? 'bg-blue-100 text-blue-800'
                : 'bg-green-100 text-green-800'
            }`}>
              {product.product_type.replace('_', ' ')}
            </span>
          )}
        </div>

        {product.sku && (
          <div className="flex items-center text-gray-600 text-sm mb-1">
            <Hash size={12} className="mr-1" />
            <span className="truncate">{product.sku}</span>
          </div>
        )}

        {/* Product-specific details */}
        {product.product_type === 'wooden_sheet' && specifications && (
          <div className="text-sm text-gray-600 mb-2">
            {specifications.dimensions && (
              <div>
                <span className="font-bold">Size:</span> {specifications.dimensions.size || 'N/A'}
              </div>
            )}
            {specifications.dimensions && (
              <div>
                <span className="font-bold">Thickness:</span> {specifications.dimensions.thickness || 'N/A'}mm
              </div>
            )}
            {specifications.grading && (
              <div>
                <span className="font-bold">Grade:</span> {specifications.grading}
              </div>
            )}
          </div>
        )}

        {product.product_type === 'hardware' && specifications && specifications.units && (
          <div className="text-sm text-gray-600 mb-2">
            <div>
              <span className="font-bold">Units:</span> {specifications.units.primary_unit || 'N/A'}
              {specifications.units.bulk_unit && ` / ${specifications.units.bulk_unit}`}
            </div>
          </div>
        )}

        {/* Price and Stock */}
        <div className="flex justify-between items-center mt-3">
          <div className="flex items-center">
            <DollarSign size={14} className="text-green-600 mr-1" />
            <span className="font-bold text-green-600">
              {formatPrice(product.selling_price)}
            </span>
          </div>
          <div className="flex items-center">
            <Package size={14} className="text-gray-600 mr-1" />
            <span className="text-gray-600">{formatStock(product.current_stock)}</span>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex space-x-2 mt-4 pt-4 border-t border-gray-100">
        <Link
          href={`/products/${product.id}/edit`}
          className="flex-1 flex items-center justify-center px-3 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors text-sm font-bold"
        >
          <Edit size={16} className="mr-1" />
          Edit
        </Link>
        <Link
          href={`/products/${product.id}`}
          className="flex-1 flex items-center justify-center px-3 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors text-sm font-bold"
        >
          <Eye size={16} className="mr-1" />
          View
        </Link>
      </div>
    </div>
  );
}