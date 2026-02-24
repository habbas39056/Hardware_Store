import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import {
  Package,
  Search,
  ShoppingCart,
  DollarSign,
  TrendingUp,
  TrendingDown,
} from "lucide-react";

export default async function AdminWarehouseInventoryPage({
  searchParams,
}: {
  searchParams?: Promise<{ [key: string]: string | string[] }>;
}) {
  // Helper function to build sort URL
  function buildSortUrl(
    column: string,
    currentOrderBy: string,
    currentOrderDirection: string,
    currentWarehouseId?: string | null,
  ) {
    let newDirection = "asc";
    if (currentOrderBy === column) {
      // If clicking the same column, toggle direction
      newDirection = currentOrderDirection === "asc" ? "desc" : "asc";
    } else {
      // If clicking a different column, default to asc
      newDirection = "asc";
    }
    const orderValue = `${column}.${newDirection}`;

    let url = `/admin-warehouse-inventory?order=${orderValue}`;
    if (currentWarehouseId) {
      url += `&warehouseId=${encodeURIComponent(currentWarehouseId)}`;
    }
    return url;
  }

  const supabase = await createClient();

  // 1. Verify User
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // 2. Get User's Profile and Role
  const { data: profile } = await supabase
    .from("profiles")
    .select("role") // We only need the role now, not necessarily their specific warehouse_id
    .eq("id", user.id)
    .single();

  if (!profile || profile.role !== "admin") {
    redirect("/");
  }

  // MODIFIED: Default to null so admin sees ALL warehouses initially
  let targetWarehouseId: string | null = null;
  let orderBy = "products.name";
  let orderDirection = "asc";

  const params = await searchParams;
  if (params && "warehouseId" in params && params.warehouseId !== "") {
    const warehouseIdParam = params.warehouseId;
    targetWarehouseId = Array.isArray(warehouseIdParam)
      ? warehouseIdParam[0]
      : warehouseIdParam;
  }

  // Handle order parameter (e.g., "products.name.asc" or "products.name.desc")
  if (params && "order" in params) {
    const orderParam = params.order;
    const orderValue = Array.isArray(orderParam) ? orderParam[0] : orderParam;

    if (orderValue) {
      try {
        // Parse the order parameter in format "column.direction"
        const parts = orderValue.split(".");
        if (parts.length >= 2) {
          const column = parts.slice(0, -1).join("."); // Join all but last part as column name
          const direction = parts[parts.length - 1].toLowerCase();

          // Validate direction
          if (direction === "asc" || direction === "desc") {
            // Validate column name to prevent SQL injection
            const validColumns = [
              "products.name",
              "qty",
              "extra_qty",
              "item_type",
              "products.cost_price",
              "updated_at",
              "products.selling_price",
              "current_stock",
            ];

            if (validColumns.includes(column)) {
              orderBy = column;
              orderDirection = direction;
            } else {
              // If invalid column, use default
              console.warn(`Invalid order column: ${column}. Using default.`);
            }
          } else {
            // If invalid direction, use default
            console.warn(
              `Invalid order direction: ${direction}. Using default.`,
            );
          }
        } else {
          // If format is incorrect, use default
          console.warn(`Invalid order format: ${orderValue}. Using default.`);
        }
      } catch (error) {
        console.error("Error parsing order parameter:", error);
        // Use defaults if there's an error
      }
    }
  }

  // 3. Fetch all warehouses for admin to select from
  const { data: warehouses, error: warehousesError } = await supabase
    .from("profiles")
    .select("id, full_name, email")
    .eq("role", "warehouse")
    .order("full_name");

  if (warehousesError) {
    console.error("Error fetching warehouses:", warehousesError);
    // Continue without warehouses list, but show error in console
  }

  // If no warehouses found, we can still show all inventory
  if (!warehousesError && (!warehouses || warehouses.length === 0)) {
    console.log("No warehouses found with role 'warehouse'");
  }

  // ... existing code ...

  const query = (params && "query" in params) ? (Array.isArray(params.query) ? params.query[0] : params.query) : "";

  // ... existing code ...

  // 4. Fetch warehouse inventory data - First get the inventory records
  let inventoryQuery = supabase
    .from("warehouse_inventory")
    .select("warehouse_id, product_id, qty, extra_qty, item_type, created_at, updated_at");

  // Handle ordering - if ordering by product fields, we'll sort after combining data
  // If ordering by warehouse_inventory fields, we can sort directly
  const isProductField = orderBy.startsWith('products.');
  if (!isProductField) {
    inventoryQuery = inventoryQuery.order(orderBy, { ascending: orderDirection === 'asc' });
  }

  // Only filter by warehouse_id if a specific warehouse is selected
  if (targetWarehouseId) {
    inventoryQuery = inventoryQuery.eq("warehouse_id", targetWarehouseId);
  }

  const { data: inventoryData, error: inventoryError } = await inventoryQuery;

  if (inventoryError) {
    return (
      <div className="p-12 text-center min-h-screen bg-gray-50 flex flex-col justify-center items-center">
        <h2 className="text-3xl font-black text-red-600 uppercase mb-2">
          Error Loading Warehouse Inventory
        </h2>
        <p className="text-xl font-bold text-gray-500">
          {inventoryError.message}
        </p>
      </div>
    );
  }

  // Debug: Log the inventory data to see what we're getting
  console.log("Inventory data count:", inventoryData?.length || 0);

  // Now fetch product details separately for each inventory item
  let productIds = inventoryData?.map(item => item.product_id) || [];

  // If we have a search query, we want to filter products by name, code, or company_code
  let productsQuery = supabase
    .from("products")
    .select("id, name, selling_price, cost_price, current_stock, code, company_code")
    .in("id", productIds);

  if (query) {
    productsQuery = productsQuery.or(`name.ilike.%${query}%,code.ilike.%${query}%,company_code.ilike.%${query}%`);
  }

  const { data: productsData, error: productsError } = await productsQuery;

  if (productsError) {
    return (
      <div className="p-12 text-center min-h-screen bg-gray-50 flex flex-col justify-center items-center">
        <h2 className="text-3xl font-black text-red-600 uppercase mb-2">
          Error Loading Product Data
        </h2>
        <p className="text-xl font-bold text-gray-500">
          {productsError.message}
        </p>
      </div>
    );
  }

  // Combine inventory data with product data AND filter out any items where product wasn't found (e.g. filtered out by search)
  let inventory = inventoryData?.map(inventoryItem => {
    const product = productsData?.find(p => p.id === inventoryItem.product_id);
    return {
      ...inventoryItem,
      products: product || null
    };
  }).filter(item => item.products !== null) || [];

  // If ordering by product fields, sort the combined data
  if (isProductField) {
    const productField = orderBy.split('.')[1]; // e.g., 'name' from 'products.name'
    inventory.sort((a, b) => {
      let aValue = '';
      let bValue = '';

      // Safely access the product field based on the field name
      if (a.products) {
        switch (productField) {
          case 'name':
            aValue = a.products.name || '';
            break;
          case 'selling_price':
            aValue = a.products.selling_price ?? 0;
            break;
          case 'cost_price':
            aValue = a.products.cost_price ?? 0;
            break;
          case 'current_stock':
            aValue = a.products.current_stock ?? 0;
            break;
          default:
            aValue = '';
        }
      }

      if (b.products) {
        switch (productField) {
          case 'name':
            bValue = b.products.name || '';
            break;
          case 'selling_price':
            bValue = b.products.selling_price ?? 0;
            break;
          case 'cost_price':
            bValue = b.products.cost_price ?? 0;
            break;
          case 'current_stock':
            bValue = b.products.current_stock ?? 0;
            break;
          default:
            bValue = '';
        }
      }

      // Handle different data types appropriately
      let comparison = 0;
      if (typeof aValue === 'number' && typeof bValue === 'number') {
        comparison = aValue - bValue;
      } else {
        comparison = String(aValue).localeCompare(String(bValue));
      }

      return orderDirection === 'asc' ? comparison : -comparison;
    });
  }

  // Debug: Log the final inventory count
  console.log("Final inventory items count:", inventory.length);

  // Calculate warehouse inventory stats
  const totalProducts = inventory?.length || 0;
  const totalStock =
    inventory?.reduce((sum, item) => sum + (item.qty || 0), 0) || 0;
  const totalExtraStock =
    inventory?.reduce((sum, item) => sum + (item.extra_qty || 0), 0) || 0;
  const lowStockItems =
    inventory?.filter((item) => (item.qty || 0) < 5).length || 0;
  const totalInventoryValue =
    inventory?.reduce((sum, item) => {
      const productCost = item.products?.cost_price || 0;
      const itemQty = item.qty || 0;
      return sum + itemQty * productCost;
    }, 0) || 0;

  return (
    <div className="min-h-screen bg-gray-50 p-8 pb-20">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-10">
          <div className="flex items-center gap-3 mb-2">
            <Package className="text-black" size={36} strokeWidth={3} />
            <h1 className="text-4xl font-black text-slate-900 uppercase tracking-tight leading-none">
              Admin Warehouse Inventory
            </h1>
          </div>
          <p className="text-black font-bold ml-12">
            Manage inventory for specific warehouses
          </p>
        </div>

        {/* Warehouse Selection */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border-2 border-gray-200 mb-8">
          <form
            action="/admin-warehouse-inventory"
            method="get"
            className="flex flex-col md:flex-row gap-4"
          >
            <div className="flex-1">
              <label className="block text-sm font-bold uppercase text-black mb-2">
                Select Warehouse
              </label>
              <select
                name="warehouseId"
                defaultValue={targetWarehouseId || ""}
                className="w-full px-4 py-4 border-2 border-gray-200 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-black bg-white cursor-pointer"
              >
                <option value="">Select a warehouse...</option>
                {warehouses?.map((warehouse) => (
                  <option key={warehouse.id} value={warehouse.id}>
                    {warehouse.full_name || warehouse.email} (Warehouse)
                  </option>
                ))}
              </select>
            </div>
            <input
              type="hidden"
              name="order"
              value={`${orderBy}.${orderDirection}`}
            />
            <div className="flex items-end">
              <button
                type="submit"
                className="bg-black hover:bg-gray-800 text-white font-bold py-4 px-6 rounded-xl uppercase tracking-wider transition-colors"
              >
                Select
              </button>
            </div>
          </form>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white p-6 rounded-2xl shadow-sm border-2 border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-black font-bold uppercase text-sm">
                  Total Products
                </p>
                <p className="text-3xl font-black text-black mt-1">
                  {totalProducts}
                </p>
              </div>
              <div className="bg-blue-100 p-3 rounded-lg">
                <Package className="text-blue-600" size={24} strokeWidth={3} />
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-sm border-2 border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-black font-bold uppercase text-sm">
                  Regular Stock
                </p>
                <p className="text-3xl font-black text-black mt-1">
                  {totalStock}
                </p>
              </div>
              <div className="bg-green-100 p-3 rounded-lg">
                <TrendingUp
                  className="text-green-600"
                  size={24}
                  strokeWidth={3}
                />
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-sm border-2 border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-black font-bold uppercase text-sm">
                  Extra Stock
                </p>
                <p className="text-3xl font-black text-black mt-1">
                  {totalExtraStock}
                </p>
              </div>
              <div className="bg-yellow-100 p-3 rounded-lg">
                <TrendingUp
                  className="text-yellow-600"
                  size={24}
                  strokeWidth={3}
                />
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-sm border-2 border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-black font-bold uppercase text-sm">
                  Inventory Value
                </p>
                <p className="text-3xl font-black text-black mt-1">
                  Rs {totalInventoryValue.toFixed(2)}
                </p>
              </div>
              <div className="bg-purple-100 p-3 rounded-lg">
                <DollarSign
                  className="text-purple-600"
                  size={24}
                  strokeWidth={3}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Search and Filters */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border-2 border-gray-200 mb-8">
          <form action="/admin-warehouse-inventory" method="get">
            {targetWarehouseId && <input type="hidden" name="warehouseId" value={targetWarehouseId} />}
            <input
              type="hidden"
              name="order"
              value={`${orderBy}.${orderDirection}`}
            />
            <div className="flex flex-col md:flex-row gap-4">
              <div className="relative flex-1">
                <Search
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
                  size={20}
                />
                <input
                  type="text"
                  name="query"
                  placeholder="SEARCH WAREHOUSE PRODUCTS..."
                  className="w-full pl-12 pr-4 py-4 border-2 border-gray-200 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-lg uppercase tracking-wide placeholder:text-gray-400 text-black"
                />
              </div>
              <button
                type="submit"
                className="bg-black hover:bg-slate-800 text-white font-black py-4 px-6 rounded-xl uppercase tracking-wider transition-colors"
              >
                Search
              </button>
            </div>
          </form>
        </div>

        {/* Warehouse Inventory Table */}
        <div className="bg-white rounded-2xl shadow-sm border-2 border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b-2 border-gray-200">
                <tr>
                  <th className="py-4 px-6 text-left font-black text-sm uppercase text-black tracking-wider">
                    <a
                      href={buildSortUrl(
                        "products.name",
                        orderBy,
                        orderDirection,
                        targetWarehouseId,
                      )}
                      className="hover:underline"
                    >
                      Product{" "}
                      {orderBy === "products.name" && (
                        <span className="ml-1">
                          {orderDirection === "asc" ? "↑" : "↓"}
                        </span>
                      )}
                    </a>
                  </th>
                  <th className="py-4 px-6 text-left font-black text-sm uppercase text-black tracking-wider">
                    <a
                      href={buildSortUrl(
                        "qty",
                        orderBy,
                        orderDirection,
                        targetWarehouseId,
                      )}
                      className="hover:underline"
                    >
                      Regular Stock{" "}
                      {orderBy === "qty" && (
                        <span className="ml-1">
                          {orderDirection === "asc" ? "↑" : "↓"}
                        </span>
                      )}
                    </a>
                  </th>
                  <th className="py-4 px-6 text-left font-black text-sm uppercase text-sm uppercase text-black tracking-wider">
                    <a
                      href={buildSortUrl(
                        "extra_qty",
                        orderBy,
                        orderDirection,
                        targetWarehouseId,
                      )}
                      className="hover:underline"
                    >
                      Extra Stock{" "}
                      {orderBy === "extra_qty" && (
                        <span className="ml-1">
                          {orderDirection === "asc" ? "↑" : "↓"}
                        </span>
                      )}
                    </a>
                  </th>
                  <th className="py-4 px-6 text-left font-black text-sm uppercase text-black tracking-wider">
                    <a
                      href={buildSortUrl(
                        "item_type",
                        orderBy,
                        orderDirection,
                        targetWarehouseId,
                      )}
                      className="hover:underline"
                    >
                      Item Type{" "}
                      {orderBy === "item_type" && (
                        <span className="ml-1">
                          {orderDirection === "asc" ? "↑" : "↓"}
                        </span>
                      )}
                    </a>
                  </th>
                  <th className="py-4 px-6 text-left font-black text-sm uppercase text-black tracking-wider">
                    <a
                      href={buildSortUrl(
                        "products.cost_price",
                        orderBy,
                        orderDirection,
                        targetWarehouseId,
                      )}
                      className="hover:underline"
                    >
                      Cost Price{" "}
                      {orderBy === "products.cost_price" && (
                        <span className="ml-1">
                          {orderDirection === "asc" ? "↑" : "↓"}
                        </span>
                      )}
                    </a>
                  </th>
                  <th className="py-4 px-6 text-left font-black text-sm uppercase text-black tracking-wider">
                    <a
                      href={buildSortUrl(
                        "updated_at",
                        orderBy,
                        orderDirection,
                        targetWarehouseId,
                      )}
                      className="hover:underline"
                    >
                      Last Updated{" "}
                      {orderBy === "updated_at" && (
                        <span className="ml-1">
                          {orderDirection === "asc" ? "↑" : "↓"}
                        </span>
                      )}
                    </a>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {inventory && inventory.length > 0 ? (
                  inventory.map((item) => (
                    <tr
                      key={`${item.warehouse_id}-${item.product_id}`}
                      className="hover:bg-gray-50 transition-colors"
                    >
                      <td className="py-4 px-6 font-bold text-black uppercase">
                        {item.products?.name || "Unknown Product"}
                      </td>
                      <td className="py-4 px-6">
                        <span
                          className={`font-black text-lg ${item.qty && item.qty < 5 ? "text-red-600" : "text-black"}`}
                        >
                          {item.qty || 0}
                        </span>
                        {item.qty && item.qty < 5 && (
                          <span className="ml-2 bg-red-100 text-red-800 px-2 py-1 rounded-full text-xs font-bold uppercase">
                            Low Stock
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-6 font-black text-lg text-black">
                        {item.extra_qty || 0}
                      </td>
                      <td className="py-4 px-6 font-bold text-black">
                        {item.item_type || "Standard"}
                      </td>
                      <td className="py-4 px-6 font-bold text-black">
                        Rs {(item.products?.cost_price || 0).toFixed(2)}
                      </td>
                      <td className="py-4 px-6 font-bold text-black">
                        {new Date(item.updated_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-gray-500">
                      <div className="flex flex-col items-center justify-center">
                        <Package size={48} className="text-gray-300 mb-4" />
                        <p className="text-xl font-bold uppercase">
                          No Warehouse Inventory Found
                        </p>
                        <p className="font-medium">
                          No products have been added to this warehouse yet.
                        </p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
