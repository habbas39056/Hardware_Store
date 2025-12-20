'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Product } from '@/types/supabase';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Eye, EyeOff, Upload, Edit, AlertCircle, Image as ImageIcon, Search, Filter, Camera, CheckCircle } from 'lucide-react';
import Link from 'next/link';

export default function EnhancedInventoryPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState<'all' | 'with_image' | 'without_image'>('all');
  const [verificationMode, setVerificationMode] = useState(false);
  const [verifiedProducts, setVerifiedProducts] = useState<Record<string, boolean>>({});

  useEffect(() => {
    fetchProducts();
  }, []);

  useEffect(() => {
    // Apply search and filter
    let result = [...products];

    // Apply search
    if (searchTerm) {
      result = result.filter(product =>
        product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (product.sku && product.sku.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }

    // Apply filter
    if (filter !== 'all') {
      result = result.filter(product => {
        const hasImage = !!product.image_url;

        switch (filter) {
          case 'with_image':
            return hasImage;
          case 'without_image':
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

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setError('Not authenticated');
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role, store_id')
        .eq('id', user.id)
        .single();

      if (profileError || !profile) {
        setError('No profile found for user');
        return;
      }

      let query = supabase
        .from('products')
        .select(`
          id,
          name,
          sku,
          cost_price,
          selling_price,
          current_stock,
          image_url,
          created_at
        `);

      if (profile.role === 'store_user') {
        query = query.eq('store_id', profile.store_id);
      }

      const { data, error } = await query.order('created_at', { ascending: false });

      if (error) {
        setError('Failed to fetch products: ' + error.message);
        return;
      }

      setProducts(data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unknown error occurred');
    } finally {
      setLoading(false);
    }
  };

  const hasImage = (product: Product) => {
    return !!product.image_url;
  };

  const getImageStatus = (product: Product) => {
    if (product.image_url) {
      return { status: 'with_image', text: 'Has Image', color: 'bg-green-100 text-green-800' };
    } else {
      return { status: 'missing', text: 'No Image', color: 'bg-red-100 text-red-800' };
    }
  };

  const toggleVerification = (productId: string) => {
    setVerifiedProducts(prev => ({
      ...prev,
      [productId]: !prev[productId]
    }));
  };

  const allVerified = products.length > 0 && products.every(p => verifiedProducts[p.id]);

  if (loading) {
    return (
      <div className="p-6 max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-3xl font-bold text-gray-900">Enhanced Inventory</h1>
          <div className="flex space-x-3">
            <Button asChild>
              <Link href="/(store)/store-inventory/add">
                <Upload className="mr-2 h-4 w-4" />
                Add Product
              </Link>
            </Button>
            <Button
              variant={verificationMode ? "default" : "outline"}
              onClick={() => setVerificationMode(!verificationMode)}
            >
              <CheckCircle className="mr-2 h-4 w-4" />
              {verificationMode ? 'Exit Verification' : 'Verify Inventory'}
            </Button>
          </div>
        </div>
        <div className="text-center py-10">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900"></div>
          <p className="mt-2 text-gray-600">Loading products...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-3xl font-bold text-gray-900">Enhanced Inventory</h1>
          <div className="flex space-x-3">
            <Button asChild>
              <Link href="/(store)/store-inventory/add">
                <Upload className="mr-2 h-4 w-4" />
                Add Product
              </Link>
            </Button>
            <Button
              variant={verificationMode ? "default" : "outline"}
              onClick={() => setVerificationMode(!verificationMode)}
              disabled
            >
              <CheckCircle className="mr-2 h-4 w-4" />
              {verificationMode ? 'Exit Verification' : 'Verify Inventory'}
            </Button>
          </div>
        </div>
        <div className="bg-red-50 border border-red-200 rounded-md p-4">
          <div className="flex">
            <AlertCircle className="h-5 w-5 text-red-400 mr-2 mt-0.5" />
            <div>
              <h3 className="text-sm font-medium text-red-800">Error loading products</h3>
              <div className="mt-2 text-sm text-red-700">{error}</div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row md:justify-between md:items-center mb-6 space-y-4 md:space-y-0">
        <h1 className="text-3xl font-bold text-gray-900">Enhanced Inventory</h1>
        <div className="flex flex-wrap gap-3">
          <Button asChild>
            <Link href="/(store)/store-inventory/add">
              <Upload className="mr-2 h-4 w-4" />
              Add Product
            </Link>
          </Button>
          <Button
            variant={verificationMode ? "default" : "outline"}
            onClick={() => setVerificationMode(!verificationMode)}
            className={verificationMode ? "bg-green-600 hover:bg-green-700" : ""}
          >
            <CheckCircle className="mr-2 h-4 w-4" />
            {verificationMode ? 'Exit Verification' : 'Verify Inventory'}
          </Button>
        </div>
      </div>

      {/* Search and Filter Controls */}
      <div className="bg-white rounded-lg shadow p-4 mb-6">
        <div className="flex flex-col md:flex-row md:space-x-4 space-y-4 md:space-y-0">
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <input
                type="text"
                placeholder="Search products..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <Filter className="h-4 w-4 text-gray-400" />
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value as any)}
              className="border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="all">All Products</option>
              <option value="with_image">With Image</option>
              <option value="without_image">Without Image</option>
            </select>
          </div>
        </div>
      </div>

      {/* Verification Summary */}
      {verificationMode && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6 flex justify-between items-center">
          <div>
            <h3 className="font-medium text-blue-800">Inventory Verification Mode</h3>
            <p className="text-sm text-blue-600">Check products as you verify them physically</p>
          </div>
          <div className="text-right">
            <div className="text-lg font-semibold text-blue-800">
              {Object.values(verifiedProducts).filter(Boolean).length} / {products.length} verified
            </div>
            {allVerified && (
              <div className="text-sm text-green-600 flex items-center justify-end">
                <CheckCircle className="h-4 w-4 mr-1" /> All products verified!
              </div>
            )}
          </div>
        </div>
      )}

      {filteredProducts.length === 0 ? (
        <div className="text-center py-12">
          <ImageIcon className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-2 text-sm font-medium text-gray-900">No products found</h3>
          <p className="mt-1 text-sm text-gray-500">
            {searchTerm || filter !== 'all'
              ? 'Try adjusting your search or filter'
              : 'Get started by adding a new product to your inventory.'}
          </p>
          {!searchTerm && filter === 'all' && (
            <div className="mt-6">
              <Button asChild>
                <Link href="/(store)/store-inventory/add">
                  <Upload className="mr-2 h-4 w-4" />
                  Add Product
                </Link>
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProducts.map((product) => {
            const imageStatus = getImageStatus(product);
            const isVerified = verifiedProducts[product.id] || false;

            return (
              <Card key={product.id} className={`overflow-hidden ${verificationMode ? (isVerified ? 'ring-2 ring-green-500' : 'ring-1 ring-gray-300') : ''}`}>
                <CardHeader className="pb-2">
                  <div className="flex justify-between items-start">
                    <CardTitle className="text-lg">{product.name}</CardTitle>
                    <div className="flex space-x-1">
                      <Badge variant="outline" className={imageStatus.color}>
                        {imageStatus.text}
                      </Badge>
                      {verificationMode && (
                        <Button
                          size="sm"
                          variant={isVerified ? "default" : "outline"}
                          onClick={() => toggleVerification(product.id)}
                          className={isVerified ? "bg-green-600 hover:bg-green-700" : ""}
                        >
                          {isVerified ? <CheckCircle className="h-4 w-4" /> : <CheckCircle className="h-4 w-4" />}
                        </Button>
                      )}
                    </div>
                  </div>
                  {product.sku && (
                    <p className="text-sm text-gray-500">SKU: {product.sku}</p>
                  )}
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {/* Image Preview Section */}
                    <div className="relative group">
                      {product.image_url ? (
                        <div className="relative">
                          <img
                            src={product.image_url}
                            alt={`${product.name} - Product Image`}
                            className="w-full h-32 object-cover rounded-md border"
                            onError={(e) => {
                              const target = e.target as HTMLImageElement;
                              target.src = '/placeholder-image.jpg';
                            }}
                          />
                          <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-30 transition-all duration-200 flex items-center justify-center opacity-0 group-hover:opacity-100">
                            <Eye className="h-6 w-6 text-white" />
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-center h-32 border-2 border-dashed border-gray-300 rounded-md bg-gray-50">
                          <div className="text-center">
                            <EyeOff className="h-6 w-6 text-gray-400 mx-auto" />
                            <p className="text-xs text-gray-500 mt-1">No Image</p>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Product Details */}
                    <div className="space-y-2">
                      {product.cost_price !== undefined && product.cost_price !== null && (
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-500">Cost Price:</span>
                          <span className="font-medium">${product.cost_price.toFixed(2)}</span>
                        </div>
                      )}
                      {product.selling_price !== undefined && product.selling_price !== null && (
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-500">Selling Price:</span>
                          <span className="font-medium">${product.selling_price.toFixed(2)}</span>
                        </div>
                      )}
                      {product.current_stock !== undefined && product.current_stock !== null && (
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-500">Stock:</span>
                          <span className="font-medium">{product.current_stock}</span>
                        </div>
                      )}
                    </div>

                    {/* Action Buttons */}
                    <div className="flex space-x-2 pt-2">
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/admin-products/edit/${product.id}`}>
                          <Edit className="h-4 w-4 mr-1" />
                          Edit
                        </Link>
                      </Button>
                      {hasImage(product) && (
                        <Button variant="outline" size="sm" asChild>
                          <Link href={`/admin-products/edit/${product.id}#images`}>
                            <Eye className="h-4 w-4 mr-1" />
                            View Image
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
      <div className="mt-8 bg-white rounded-lg shadow p-6">
        <h2 className="text-xl font-semibold mb-4">Inventory Summary</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-blue-50 p-4 rounded-lg">
            <div className="text-2xl font-bold">{products.length}</div>
            <div className="text-sm text-gray-600">Total Products</div>
          </div>
          <div className="bg-green-50 p-4 rounded-lg">
            <div className="text-2xl font-bold">
              {products.filter(p => p.image_url).length}
            </div>
            <div className="text-sm text-gray-600">With Images</div>
          </div>
          <div className="bg-red-50 p-4 rounded-lg">
            <div className="text-2xl font-bold">
              {products.filter(p => !p.image_url).length}
            </div>
            <div className="text-sm text-gray-600">No Images</div>
          </div>
        </div>
      </div>
    </div>
  );
}