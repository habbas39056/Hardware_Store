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
    <div className="min-h-screen bg-gray-50 p-4 md:p-8 pb-20 font-sans">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6 md:mb-10 border-b-2 md:border-b-4 border-black pb-4 md:pb-8">
          <div className="flex items-center gap-3 md:gap-4 mb-2">
            <div className="bg-black text-white p-1.5 md:p-2 rounded-none shrink-0">
              <Package size={24} className="md:size-10" strokeWidth={3} />
            </div>
            <h1 className="text-2xl md:text-5xl font-black text-black uppercase tracking-tighter">
              Warehouse Stock
            </h1>
          </div>
          <p className="text-black font-black text-[10px] md:text-lg ml-1 md:ml-16 uppercase tracking-wide">
            Detailed Warehouse Inventory Management
          </p>
        </div>

        {/* Warehouse Selection */}
        <div className="bg-white p-4 md:p-6 border-2 md:border-4 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] md:shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] mb-8 md:mb-12">
          <form
            action="/admin-warehouse-inventory"
            method="get"
            className="flex flex-col md:flex-row gap-4 items-stretch md:items-end"
          >
            <div className="flex-1">
              <label className="block text-[10px] md:text-xs font-black uppercase text-slate-400 mb-2 tracking-widest leading-none">
                Source Warehouse
              </label>
              <div className="relative">
                <select
                  name="warehouseId"
                  defaultValue={targetWarehouseId || ""}
                  className="w-full px-4 py-3 md:py-4 border-2 md:border-4 border-black text-black font-black uppercase focus:outline-none appearance-none bg-white text-sm md:text-base cursor-pointer"
                >
                  <option value="">SELECT A WAREHOUSE...</option>
                  {warehouses?.map((warehouse) => (
                    <option key={warehouse.id} value={warehouse.id}>
                      {warehouse.full_name || warehouse.email}
                    </option>
                  ))}
                </select>
                <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none">
                   <Package size={16} className="md:size-5" />
                </div>
              </div>
            </div>
            <input
              type="hidden"
              name="order"
              value={`${orderBy}.${orderDirection}`}
            />
            <button
              type="submit"
              className="bg-black text-white text-base md:text-xl font-black py-3 md:py-4 px-8 uppercase border-2 md:border-4 border-black hover:bg-white hover:text-black transition-all active:translate-y-1"
            >
              Filter
            </button>
          </form>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6 mb-8 md:mb-12">
          <StatCard
            title="Items"
            value={totalProducts}
            icon={<Package size={16} className="md:size-6" />}
          />
          <StatCard
            title="Regular"
            value={totalStock}
            icon={<TrendingUp size={16} className="md:size-6" />}
          />
          <StatCard
            title="Extra"
            value={totalExtraStock}
            icon={<TrendingUp size={16} className="md:size-6" />}
          />
           <StatCard
            title="Value"
            value={`Rs ${totalInventoryValue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`}
            icon={<DollarSign size={16} className="md:size-6" />}
          />
        </div>

        {/* Search */}
        <div className="bg-white p-4 md:p-6 border-2 md:border-4 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] md:shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] mb-8 md:mb-12">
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
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-black md:size-6"
                  size={20}
                  strokeWidth={3}
                />
                <input
                  type="text"
                  name="query"
                  placeholder="SEARCH PRODUCTS..."
                  className="w-full pl-12 md:pl-14 pr-4 py-3 md:py-4 border-2 md:border-4 border-black text-black font-black placeholder:text-gray-400 uppercase focus:outline-none text-sm md:text-base"
                />
              </div>
              <button
                type="submit"
                 className="bg-black text-white text-base md:text-xl font-black py-3 md:py-4 px-8 uppercase border-2 md:border-4 border-black hover:bg-white hover:text-black transition-all active:translate-y-1"
              >
                Search
              </button>
            </div>
          </form>
        </div>

        {/* Inventory Table */}
        <div className="border-2 md:border-4 border-black bg-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] md:shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] overflow-hidden">
          <div className="overflow-x-auto scrollbar-hide">
            <table className="w-full text-left border-collapse">
              <thead className="bg-black text-white">
                <tr>
                  <th className="py-4 px-3 md:px-6 font-black uppercase text-[10px] md:text-xs whitespace-nowrap">
                    <a
                      href={buildSortUrl("products.name", orderBy, orderDirection, targetWarehouseId)}
                      className="hover:text-gray-300 transition-colors flex items-center gap-1"
                    >
                      Product {orderBy === "products.name" && (orderDirection === "asc" ? "↑" : "↓")}
                    </a>
                  </th>
                  <th className="py-4 px-3 md:px-6 font-black uppercase text-[10px] md:text-xs whitespace-nowrap">
                     <a
                      href={buildSortUrl("qty", orderBy, orderDirection, targetWarehouseId)}
                      className="hover:text-gray-300 transition-colors flex items-center gap-1"
                    >
                      Stock {orderBy === "qty" && (orderDirection === "asc" ? "↑" : "↓")}
                    </a>
                  </th>
                  <th className="py-4 px-3 md:px-6 font-black uppercase text-[10px] md:text-xs whitespace-nowrap hidden sm:table-cell">
                     <a
                      href={buildSortUrl("extra_qty", orderBy, orderDirection, targetWarehouseId)}
                      className="hover:text-gray-300 transition-colors flex items-center gap-1"
                    >
                      Extra {orderBy === "extra_qty" && (orderDirection === "asc" ? "↑" : "↓")}
                    </a>
                  </th>
                  <th className="py-4 px-3 md:px-6 font-black uppercase text-[10px] md:text-xs whitespace-nowrap hidden md:table-cell">
                     <a
                      href={buildSortUrl("item_type", orderBy, orderDirection, targetWarehouseId)}
                      className="hover:text-gray-300 transition-colors flex items-center gap-1"
                    >
                      Type {orderBy === "item_type" && (orderDirection === "asc" ? "↑" : "↓")}
                    </a>
                  </th>
                  <th className="py-4 px-3 md:px-6 font-black uppercase text-[10px] md:text-xs whitespace-nowrap">
                     <a
                      href={buildSortUrl("products.cost_price", orderBy, orderDirection, targetWarehouseId)}
                      className="hover:text-gray-300 transition-colors flex items-center gap-1"
                    >
                      Cost {orderBy === "products.cost_price" && (orderDirection === "asc" ? "↑" : "↓")}
                    </a>
                  </th>
                  <th className="py-4 px-3 md:px-6 font-black uppercase text-[10px] md:text-xs whitespace-nowrap hidden lg:table-cell">
                     <a
                      href={buildSortUrl("updated_at", orderBy, orderDirection, targetWarehouseId)}
                      className="hover:text-gray-300 transition-colors flex items-center gap-1"
                    >
                      Updated {orderBy === "updated_at" && (orderDirection === "asc" ? "↑" : "↓")}
                    </a>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y-2 md:divide-y-4 divide-black">
                {inventory && inventory.length > 0 ? (
                  inventory.map((item) => (
                    <tr
                      key={`${item.warehouse_id}-${item.product_id}`}
                      className="hover:bg-slate-50 transition-colors"
                    >
                      <td className="py-4 px-3 md:px-6 font-black text-black text-[11px] md:text-sm uppercase tracking-tight max-w-[120px] md:max-w-none truncate">
                        {item.products?.name || "N/A"}
                      </td>
                      <td className="py-4 px-3 md:px-6">
                        <div className="flex flex-col">
                          <span className={`font-black text-sm md:text-xl ${item.qty && item.qty < 5 ? "text-red-500" : "text-black"}`}>
                            {item.qty || 0}
                          </span>
                          {item.qty && item.qty < 5 && (
                            <span className="text-[8px] font-black uppercase text-red-500 tracking-tighter">LOW</span>
                          )}
                        </div>
                      </td>
                      <td className="py-4 px-3 md:px-6 font-black text-black text-sm md:text-xl hidden sm:table-cell">
                        {item.extra_qty || 0}
                      </td>
                      <td className="py-4 px-3 md:px-6 font-black text-slate-400 text-[10px] md:text-xs uppercase hidden md:table-cell">
                        {item.item_type || "STD"}
                      </td>
                      <td className="py-4 px-3 md:px-6 font-black text-black text-xs md:text-base">
                        Rs {(item.products?.cost_price || 0).toLocaleString()}
                      </td>
                      <td className="py-4 px-3 md:px-6 font-bold text-slate-400 text-[10px] md:text-sm hidden lg:table-cell whitespace-nowrap">
                        {new Date(item.updated_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="py-12 md:py-20 text-center">
                      <div className="flex flex-col items-center justify-center opacity-20">
                        <Package size={48} className="md:size-16 mb-2" strokeWidth={3} />
                        <p className="text-sm md:text-xl font-black uppercase tracking-widest">
                          Storage Empty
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

function StatCard({ title, value, icon }: { title: string; value: string | number; icon: React.ReactNode }) {
  return (
    <div className="bg-white p-3 md:p-5 border-2 md:border-4 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] md:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[8px] md:text-[10px] font-black uppercase text-slate-400 tracking-widest leading-none mb-1 md:mb-2 italic">
            {title}
          </p>
          <p className="text-sm md:text-2xl font-black text-black tracking-tight leading-none truncate">{value}</p>
        </div>
        <div className="bg-black text-white p-1.5 md:p-3 shrink-0 rounded-none">{icon}</div>
      </div>
    </div>
  );
}
