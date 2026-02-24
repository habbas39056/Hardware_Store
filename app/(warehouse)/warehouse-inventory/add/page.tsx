"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { PackagePlus, Search, Plus, Minus, Package, PackageCheck, Clock } from "lucide-react";
import { Profile } from "@/types/supabase";

export default function AddWarehouseInventory() {
  const [userProfile, setUserProfile] = useState<Profile | null>(null);
  const [allProducts, setAllProducts] = useState<any[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedProducts, setSelectedProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentInventoryTotal, setCurrentInventoryTotal] = useState<number>(0);
  const router = useRouter();

  useEffect(() => {
    const fetchUserData = async () => {
      try {
        const supabase = await import("@/lib/supabase/client").then((mod) =>
          mod.createClient(),
        );

        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) {
          router.push("/login");
          return;
        }

        // Get user profile
        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("id, email, role, warehouse_id, store_id, full_name, warehouse_capacity")
          .eq("id", user.id)
          .single();

        if (profileError) {
          throw new Error("Failed to fetch user profile");
        }

        if (
          !profile ||
          (profile.role !== "warehouse" && profile.role !== "admin")
        ) {
          router.push("/login");
          return;
        }

        setUserProfile(profile);

        // Determine the actual warehouse ID to use
        // For warehouse users, the warehouse_id in the profile refers to the store_id they're associated with
        // For admin users, we might pass a specific warehouse ID, or use the profile.id as fallback
        const actualWarehouseId = profile.warehouse_id || profile.id;

        // Fetch current inventory to calculate capacity usage
        if (profile.warehouse_capacity && profile.warehouse_capacity > 0) {
          const { data: currentInventory, error: inventoryError } = await supabase
            .from('warehouse_inventory')
            .select('qty, extra_qty')
            .eq('warehouse_id', actualWarehouseId);

          if (!inventoryError && currentInventory) {
            const currentTotal = currentInventory.reduce((sum, item) =>
              sum + (item.qty || 0) + (item.extra_qty || 0), 0);

            const capacityPercentage = (currentTotal / profile.warehouse_capacity) * 100;
            console.log(`Current capacity usage: ${currentTotal}/${profile.warehouse_capacity} (${capacityPercentage.toFixed(2)}%)`);
            setCurrentInventoryTotal(currentTotal);
          }
        }

        // Fetch all products from all stores
        const { data: productsData, error: productsError } = await supabase
          .from("products")
          .select(`
            id,
            name,
            sku,
            product_type,
            product_type,
            company,
            company_code,
            code,
            category,
            cost_price,
            selling_price,
            current_stock,
            store_id,
            stores (name)
          `)
          .order("name", { ascending: true });

        if (productsError) {
          throw new Error("Failed to fetch products");
        }

        setAllProducts(productsData || []);
        setFilteredProducts(productsData || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "An error occurred");
        console.error("Add warehouse inventory error:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchUserData();
  }, [router]);

  // Filter products based on search term
  useEffect(() => {
    if (!searchTerm.trim()) {
      setFilteredProducts(allProducts);
      return;
    }

    const term = searchTerm.toLowerCase();
    const filtered = allProducts.filter(
      (product) =>
        product.name.toLowerCase().includes(term) ||
        product.sku?.toLowerCase().includes(term) ||
        product.company?.toLowerCase().includes(term) ||
        product.company_code?.toLowerCase().includes(term) ||
        product.code?.toLowerCase().includes(term) ||
        product.category?.toLowerCase().includes(term) ||
        product.stores?.name?.toLowerCase().includes(term)
    );

    setFilteredProducts(filtered);
  }, [searchTerm, allProducts]);

  const addToSelected = (product: any) => {
    // Check if product is already selected
    const exists = selectedProducts.some(item => item.id === product.id);

    if (!exists) {
      const newItem = {
        ...product,
        regular_qty: 0,
        extra_qty: 0,
      };

      setSelectedProducts([...selectedProducts, newItem]);
    }
  };

  const removeFromSelected = (productId: string) => {
    setSelectedProducts(selectedProducts.filter(item => item.id !== productId));
  };

  const updateQuantity = (productId: string, type: 'regular' | 'extra', value: number) => {
    setSelectedProducts(selectedProducts.map(item => {
      if (item.id === productId) {
        if (type === 'regular') {
          return { ...item, regular_qty: Math.max(0, value) };
        } else {
          return { ...item, extra_qty: Math.max(0, value) };
        }
      }
      return item;
    }));
  };

  const handleAddToWarehouse = async () => {
    if (!userProfile) return;

    try {
      // Prepare items for the action
      const itemsToAdd = selectedProducts
        .filter(item => item.regular_qty > 0 || item.extra_qty > 0)
        .map(item => ({
          productId: item.id,
          regularQty: item.regular_qty,
          extraQty: item.extra_qty,
          itemType: item.product_type || 'standard',
        }));

      if (itemsToAdd.length === 0) {
        alert("Please add quantities to at least one product.");
        return;
      }

      // Determine the warehouse ID to use
      // If the user profile has a warehouse_id, use that (refers to store_id)
      // Otherwise, fallback to the user's profile id
      const warehouseId = userProfile.warehouse_id || userProfile.id;

      // Call the server action
      const result = await import('@/app/actions/warehouse-inventory-actions').then(mod =>
        mod.addWarehouseInventory(itemsToAdd, warehouseId)
      );

      if (result.success) {
        // Clear selected products and show success
        setSelectedProducts([]);
        alert(result.message || "Inventory added successfully!");
        router.push("/warehouse-inventory");
      } else {
        throw new Error(result.error || "Failed to add inventory");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
      console.error("Add warehouse inventory error:", err);
      alert(`Error: ${err instanceof Error ? err.message : "An error occurred"}`);
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-slate-500">Loading products...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="text-center p-10 bg-white border-2 border-red-100 rounded-3xl shadow-xl">
          <Package className="h-16 w-16 text-red-500 mx-auto mb-4" />
          <h1 className="text-3xl font-black text-slate-900 uppercase">
            Error Loading Products
          </h1>
          <p className="text-slate-500 font-medium mt-2">{error}</p>
        </div>
      </div>
    );
  }

  if (!userProfile) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="text-center p-10 bg-white border-2 border-red-100 rounded-3xl shadow-xl">
          <Package className="h-16 w-16 text-red-500 mx-auto mb-4" />
          <h1 className="text-3xl font-black text-slate-900 uppercase">
            Unauthorized Access
          </h1>
          <p className="text-slate-500 font-medium mt-2">
            Please log in with a warehouse account.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-[1600px] mx-auto min-h-screen bg-gray-50">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 border-b-2 border-gray-200 pb-8 gap-4">
        <div>
          <h1 className="text-5xl font-black text-slate-900 uppercase tracking-tighter leading-none">
            Add Warehouse Inventory
          </h1>
          <p className="text-slate-500 font-bold text-lg mt-2">
            Select products and set stock levels for warehouse
          </p>
        </div>
        <div className="bg-slate-900 text-white px-6 py-3 rounded-full font-bold text-sm uppercase tracking-wide shadow-lg">
          {new Date().toLocaleDateString("en-US", {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric",
          })}
        </div>
      </div>

      {/* Capacity Info */}
      {userProfile?.warehouse_capacity && userProfile.warehouse_capacity > 0 && (
        <div className="mb-8 bg-white rounded-3xl border-2 border-purple-100 p-6 shadow-sm">
          {(() => {
            // Calculate total selected items
            const selectedTotal = selectedProducts.reduce((sum, item) =>
              sum + (item.regular_qty || 0) + (item.extra_qty || 0), 0);

            const projectedTotal = currentInventoryTotal + selectedTotal;
            const capacityPercentage = (projectedTotal / userProfile.warehouse_capacity) * 100;

            let barColor = 'bg-green-500';
            if (capacityPercentage > 90) barColor = 'bg-red-500';
            else if (capacityPercentage > 75) barColor = 'bg-yellow-500';

            return (
              <div>
                <div className="flex justify-between items-center mb-2">
                  <h3 className="text-lg font-bold text-slate-900">Warehouse Capacity</h3>
                  <span className="text-sm font-bold text-slate-700">
                    {projectedTotal}/{userProfile.warehouse_capacity} units
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-4">
                  <div
                    className={`h-4 rounded-full ${barColor}`}
                    style={{ width: `${Math.min(capacityPercentage, 100)}%` }}
                  ></div>
                </div>
                <div className="flex justify-between mt-2">
                  <p className="text-xs text-slate-500">
                    Current: {currentInventoryTotal} units
                  </p>
                  <p className="text-xs text-slate-500">
                    Selected: {selectedTotal} units
                  </p>
                  <p className="text-xs text-slate-500">
                    Projected: {projectedTotal} units ({capacityPercentage.toFixed(1)}%)
                  </p>
                </div>
                {capacityPercentage > 100 && (
                  <p className="text-xs text-red-600 font-bold mt-2">
                    ⚠️ Warning: Adding these items will exceed warehouse capacity!
                  </p>
                )}
                {capacityPercentage > 90 && capacityPercentage <= 100 && (
                  <p className="text-xs text-yellow-600 font-bold mt-2">
                    ⚠️ Warning: Warehouse is almost at capacity!
                  </p>
                )}
              </div>
            );
          })()}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Left Panel - Product Selection */}
        <div className="bg-white rounded-3xl border-2 border-gray-200 shadow-xl p-6">
          <div className="flex items-center gap-3 mb-6">
            <Search className="text-slate-600" size={24} />
            <h2 className="text-2xl font-black text-slate-900 uppercase">
              Available Products
            </h2>
          </div>

          <div className="relative mb-6">
            <Search
              className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"
              size={20}
            />
            <input
              type="text"
              placeholder="Search products by name, SKU, company, or category..."
              className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="max-h-[500px] overflow-y-auto pr-2">
            {filteredProducts.length === 0 ? (
              <div className="text-center py-12 text-gray-400 italic">
                No products found
              </div>
            ) : (
              <div className="space-y-3">
                {filteredProducts.map((product) => (
                  <div
                    key={product.id}
                    className="flex items-center justify-between p-4 border border-gray-100 rounded-xl hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex-1">
                      <h3 className="font-bold text-slate-900">{product.name}</h3>
                      <div className="text-sm text-slate-500 mt-1">
                        <span className="font-medium">SKU:</span> {product.sku} •
                        <span className="font-medium ml-1">Code:</span> {product.code} •
                        <span className="font-medium ml-1">Store:</span> {product.stores?.name}
                      </div>
                      <div className="text-sm text-slate-500">
                        <span className="font-medium">Type:</span> {product.product_type} •
                        <span className="font-medium ml-1">Company:</span> {product.company}
                        {product.company_code && (
                          <> • <span className="font-medium ml-1">Co. Code:</span> {product.company_code}</>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => addToSelected(product)}
                      className="ml-4 bg-blue-600 text-white p-2 rounded-lg hover:bg-blue-700 transition-colors"
                      disabled={selectedProducts.some(item => item.id === product.id)}
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Panel - Selected Products */}
        <div className="bg-white rounded-3xl border-2 border-gray-200 shadow-xl p-6">
          <div className="flex items-center gap-3 mb-6">
            <PackagePlus className="text-slate-600" size={24} />
            <h2 className="text-2xl font-black text-slate-900 uppercase">
              Selected Products
            </h2>
            <span className="bg-blue-100 text-blue-800 text-xs font-bold px-2 py-1 rounded-full ml-2">
              {selectedProducts.length}
            </span>
          </div>

          {selectedProducts.length === 0 ? (
            <div className="text-center py-12 text-gray-400 italic">
              No products selected. Choose products from the left panel.
            </div>
          ) : (
            <div className="max-h-[500px] overflow-y-auto pr-2 space-y-4">
              {selectedProducts.map((item) => (
                <div
                  key={item.id}
                  className="border border-gray-200 rounded-xl p-4 bg-gray-50"
                >
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <h3 className="font-bold text-slate-900">{item.name}</h3>
                      <div className="text-sm text-slate-500">
                        SKU: {item.sku} • Store: {item.stores?.name}
                      </div>
                    </div>
                    <button
                      onClick={() => removeFromSelected(item.id)}
                      className="text-red-500 hover:text-red-700"
                    >
                      <Minus size={16} />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Regular Stock
                      </label>
                      <div className="flex items-center">
                        <button
                          onClick={() => updateQuantity(item.id, 'regular', item.regular_qty - 1)}
                          className="bg-gray-200 text-gray-700 px-3 py-2 rounded-l-lg hover:bg-gray-300"
                          disabled={item.regular_qty <= 0}
                        >
                          -
                        </button>
                        <input
                          type="number"
                          min="0"
                          value={item.regular_qty}
                          onChange={(e) => updateQuantity(item.id, 'regular', parseInt(e.target.value) || 0)}
                          className="w-full text-center border-y border-gray-200 py-2"
                        />
                        <button
                          onClick={() => updateQuantity(item.id, 'regular', item.regular_qty + 1)}
                          className="bg-gray-200 text-gray-700 px-3 py-2 rounded-r-lg hover:bg-gray-300"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Extra Stock
                      </label>
                      <div className="flex items-center">
                        <button
                          onClick={() => updateQuantity(item.id, 'extra', item.extra_qty - 1)}
                          className="bg-gray-200 text-gray-700 px-3 py-2 rounded-l-lg hover:bg-gray-300"
                          disabled={item.extra_qty <= 0}
                        >
                          -
                        </button>
                        <input
                          type="number"
                          min="0"
                          value={item.extra_qty}
                          onChange={(e) => updateQuantity(item.id, 'extra', parseInt(e.target.value) || 0)}
                          className="w-full text-center border-y border-gray-200 py-2"
                        />
                        <button
                          onClick={() => updateQuantity(item.id, 'extra', item.extra_qty + 1)}
                          className="bg-gray-200 text-gray-700 px-3 py-2 rounded-r-lg hover:bg-gray-300"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {selectedProducts.length > 0 && (
            <div className="mt-6 pt-6 border-t border-gray-200">
              {userProfile?.warehouse_capacity && userProfile.warehouse_capacity > 0 && (() => {
                const selectedTotal = selectedProducts.reduce((sum, item) =>
                  sum + (item.regular_qty || 0) + (item.extra_qty || 0), 0);

                const projectedTotal = currentInventoryTotal + selectedTotal;
                const capacityPercentage = (projectedTotal / userProfile.warehouse_capacity) * 100;

                if (capacityPercentage > 100) {
                  return (
                    <div className="mb-4 p-3 bg-red-100 text-red-700 rounded-lg text-center">
                      Cannot add items - would exceed warehouse capacity!
                    </div>
                  );
                }

                return null;
              })()}
              <button
                onClick={handleAddToWarehouse}
                disabled={!!(userProfile?.warehouse_capacity && userProfile.warehouse_capacity > 0 &&
                  (currentInventoryTotal + selectedProducts.reduce((sum, item) =>
                    sum + (item.regular_qty || 0) + (item.extra_qty || 0), 0)) / userProfile.warehouse_capacity > 1)}
                className={`w-full py-4 rounded-xl font-black text-lg transition-colors flex items-center justify-center gap-2 ${userProfile?.warehouse_capacity && userProfile.warehouse_capacity > 0 &&
                  (currentInventoryTotal + selectedProducts.reduce((sum, item) =>
                    sum + (item.regular_qty || 0) + (item.extra_qty || 0), 0)) / userProfile.warehouse_capacity > 1
                  ? 'bg-gray-400 text-gray-200 cursor-not-allowed'
                  : 'bg-green-600 text-white hover:bg-green-700'
                  }`}
              >
                <PackageCheck size={20} />
                Add Selected Products to Warehouse
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}