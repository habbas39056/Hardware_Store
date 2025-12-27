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
  const formatPrice = (price: number | null) => {
    if (price === null) return 'N/A';
    return `Rs ${price.toFixed(2)}`;
  };

  // Format stock with appropriate text
  const formatStock = (stock: number | null) => {
    if (stock === null) return 'N/A';
    return stock;
  };

  return (
    <div className="bg-white border-2 border-gray-200 rounded-xl p-6 hover:shadow-lg transition-shadow flex flex-col h-full">
      {/* Product Image */}
      <div className="flex justify-center mb-4">
        {product.product_type === 'wooden_sheet' && specifications && (specifications.front_image_url || specifications.back_image_url) ? (
          <div className="flex flex-col items-center space-y-2 w-full">
            <div className="flex space-x-2 justify-center">
              {specifications.front_image_url && (
                <div className="flex-shrink-0">
                  <img
                    src={specifications.front_image_url}
                    alt={`${product.name} - Front`}
                    className="w-16 h-16 object-contain rounded-lg border border-gray-300"
                    onError={(e) => {
                      const target = e.target as HTMLImageElement;
                      target.src = '/placeholder-image.jpg'; // Fallback image
                    }}
                  />
                  <div className="text-xs text-center mt-1 text-gray-500">Front</div>
                </div>
              )}
              {specifications.back_image_url && (
                <div className="flex-shrink-0">
                  <img
                    src={specifications.back_image_url}
                    alt={`${product.name} - Back`}
                    className="w-16 h-16 object-contain rounded-lg border border-gray-300"
                    onError={(e) => {
                      const target = e.target as HTMLImageElement;
                      target.src = '/placeholder-image.jpg'; // Fallback image
                    }}
                  />
                  <div className="text-xs text-center mt-1 text-gray-500">Back</div>
                </div>
              )}
            </div>
            {!specifications.front_image_url && !specifications.back_image_url && (
              <div className="w-32 h-16 bg-gray-100 rounded-lg flex items-center justify-center">
                <span className="text-gray-400 text-sm">No Images</span>
              </div>
            )}
          </div>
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
              {formatPrice(product.selling_price ?? null)}
            </span>
          </div>
          <div className="flex items-center">
            <Package size={14} className="text-gray-600 mr-1" />
            <span className="text-gray-600">{formatStock(product.current_stock ?? null)}</span>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex space-x-2 mt-4 pt-4 border-t border-gray-100">
        <Link
          href={`/store-inventory/edit/${product.id}`}
          className="flex-1 flex items-center justify-center px-3 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors text-sm font-bold"
        >
          <Edit size={16} className="mr-1" />
          Edit
        </Link>
        <Link
          href={`/store-inventory/${product.id}`}
          className="flex-1 flex items-center justify-center px-3 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors text-sm font-bold"
        >
          <Eye size={16} className="mr-1" />
          View
        </Link>
        <button
          onClick={async () => {
            if (confirm("Are you sure you want to delete this product? This action cannot be undone.")) {
              try {
                // Use the server action directly
                const { deleteProduct } = await import('@/app/actions/product-actions');
                const result = await deleteProduct(product.id);

                if (result.success) {
                  // Call the parent component's update function to remove the product
                  // If onProductUpdate is provided, it can handle the UI update
                  onProductUpdate?.({...product, id: product.id} as Product); // Pass the product to trigger refresh

                  // If no callback provided, reload the page
                  if (!onProductUpdate) {
                    window.location.reload(); // Refresh the page to update the inventory list
                  }
                } else {
                  alert(result.error || 'Failed to delete product');
                }
              } catch (error) {
                console.error('Error deleting product:', error);
                alert('Failed to delete product');
              }
            }
          }}
          className="flex-1 flex items-center justify-center px-3 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-sm font-bold"
        >
          <span>Delete</span>
        </button>
      </div>
    </div>
  );
}