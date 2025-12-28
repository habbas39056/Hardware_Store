'use client';

import React, { useState, useEffect } from 'react';
import { Product } from '@/types/supabase';
import ProductCard from '@/components/products/ProductCard';

interface InventoryListProps {
  initialProducts?: Product[];
  onProductUpdate?: (product: Product) => void;
}

export default function InventoryList({ initialProducts = [], onProductUpdate }: InventoryListProps) {
  const [activeTab, setActiveTab] = useState<'all' | 'hardware' | 'wooden_sheet'>('all');
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [loading, setLoading] = useState(false);

  // Filter products based on active tab
  const filteredProducts = products.filter(product => {
    if (activeTab === 'all') return true;
    return product.product_type === activeTab;
  });

  // Group products by type for display
  const hardwareItems = products.filter(product => product.product_type === 'hardware');
  const woodenSheetItems = products.filter(product => product.product_type === 'wooden_sheet');

  // Load products if initialProducts is empty
  useEffect(() => {
    if (initialProducts.length === 0) {
      loadProducts();
    } else {
      setProducts(initialProducts);
    }
  }, [initialProducts, activeTab]);

  const loadProducts = async () => {
    setLoading(true);
    try {
      // Build query params based on active tab
      let url = '/api/products';
      const params = new URLSearchParams();

      if (activeTab !== 'all') {
        params.set('product_type', activeTab);
      }

      if (params.toString()) {
        url += '?' + params.toString();
      }

      const response = await fetch(url);
      const data = await response.json();

      if (data.success) {
        setProducts(data.products || []);
      }
    } catch (error) {
      console.error('Error loading products:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleProductUpdated = (updatedProduct: Product) => {
    setProducts(prev =>
      prev.map(product =>
        product.id === updatedProduct.id ? updatedProduct : product
      )
    );
    onProductUpdate?.(updatedProduct);
  };

  return (
    <div className="w-full">
      {/* Tab Navigation */}
      <div className="flex border-b border-gray-200 mb-6">
        <button
          className={`px-4 py-3 font-bold text-lg capitalize ${
            activeTab === 'all'
              ? 'text-black border-b-2 border-black'
              : 'text-gray-500 hover:text-black'
          }`}
          onClick={() => setActiveTab('all')}
        >
          All Products ({products.length})
        </button>
        <button
          className={`px-4 py-3 font-bold text-lg capitalize ${
            activeTab === 'hardware'
              ? 'text-black border-b-2 border-black'
              : 'text-gray-500 hover:text-black'
          }`}
          onClick={() => setActiveTab('hardware')}
        >
          Hardware Items ({hardwareItems.length})
        </button>
        <button
          className={`px-4 py-3 font-bold text-lg capitalize ${
            activeTab === 'wooden_sheet'
              ? 'text-black border-b-2 border-black'
              : 'text-gray-500 hover:text-black'
          }`}
          onClick={() => setActiveTab('wooden_sheet')}
        >
          Wooden Sheets ({woodenSheetItems.length})
        </button>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="flex justify-center items-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-black"></div>
        </div>
      )}

      {/* Product Grid */}
      {!loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onProductUpdate={handleProductUpdated}
            />
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && filteredProducts.length === 0 && (
        <div className="text-center py-12">
          <p className="text-gray-500 text-lg">
            {activeTab === 'all'
              ? 'No products found'
              : `No ${activeTab.replace('_', ' ')} items found`}
          </p>
        </div>
      )}
    </div>
  );
}