"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Package,
  PackageCheck,
  Clock,
  Search,
  Filter,
  Download,
  PackagePlus,
} from "lucide-react";
import { Profile, WarehouseInventoryItem } from "@/types/supabase";
import {
  getWarehouseInventory,
  getWarehouseInventoryLogs,
} from "@/app/actions/warehouse-inventory-actions";

interface WarehouseInventoryItemWithProduct extends WarehouseInventoryItem {
  products: {
    name: string;
    sku: string;
    product_type: string;
    company: string;
    category: string;
  } | null;
}

export default function WarehouseInventory() {
  const [userProfile, setUserProfile] = useState<Profile | null>(null);
  const [inventory, setInventory] = useState<
    WarehouseInventoryItemWithProduct[]
  >([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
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

        // Fetch inventory data
        // For warehouse users, use the warehouse_id (which refers to store_id they're associated with)
        // For admin users, they might access a specific warehouse or all warehouses
        const inventoryResult = await getWarehouseInventory(
          profile.warehouse_id || profile.id || undefined, // Fallback to profile.id
        );

        // Also calculate total inventory for capacity calculation
        if (inventoryResult.success && inventoryResult.inventory) {
          const totalInventory = inventoryResult.inventory.reduce((sum, item) => 
            sum + (item.qty || 0) + (item.extra_qty || 0), 0);
          
          // Calculate capacity usage percentage if capacity is defined
          if (profile.warehouse_capacity && profile.warehouse_capacity > 0) {
            const capacityPercentage = (totalInventory / profile.warehouse_capacity) * 100;
            console.log(`Capacity usage: ${totalInventory}/${profile.warehouse_capacity} (${capacityPercentage.toFixed(2)}%)`);
          }
        }

        // Fetch logs
        const logsResult = await getWarehouseInventoryLogs(
          profile.warehouse_id || profile.id || undefined,
          10,
        );
        
        if (inventoryResult.success && inventoryResult.inventory) {
          setInventory(
            inventoryResult.inventory as WarehouseInventoryItemWithProduct[],
          );
        } else if (!inventoryResult.success) {
          console.error("Error fetching inventory:", inventoryResult.error);
        }

        if (logsResult.success && logsResult.logs) {
          setLogs(logsResult.logs);
        } else if (!logsResult.success) {
          console.error("Error fetching logs:", logsResult.error);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "An error occurred");
        console.error("Warehouse inventory error:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchUserData();
  }, [router]);

  const filteredInventory = inventory.filter(
    (item) =>
      item.products?.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.products?.sku?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.products?.company?.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-slate-500">Loading warehouse inventory...</p>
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
            Error Loading Inventory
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

  // Calculate statistics
  const totalItems = inventory.length;
  const totalQty = inventory.reduce((sum, item) => sum + (item.qty || 0), 0);
  const totalExtraQty = inventory.reduce(
    (sum, item) => sum + (item.extra_qty || 0),
    0,
  );
  const totalInventory = totalQty + totalExtraQty;
  
  // Calculate capacity usage if capacity is defined
  let capacityPercentage = 0;
  if (userProfile?.warehouse_capacity && userProfile.warehouse_capacity > 0) {
    capacityPercentage = (totalInventory / userProfile.warehouse_capacity) * 100;
  }

  return (
    <div className="p-8 max-w-[1600px] mx-auto min-h-screen bg-gray-50">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 border-b-2 border-gray-200 pb-8 gap-4">
        <div>
          <h1 className="text-5xl font-black text-slate-900 uppercase tracking-tighter leading-none">
            Warehouse Inventory
          </h1>
          <p className="text-slate-500 font-bold text-lg mt-2">
            Track and manage warehouse stock levels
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

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-10">
        <div className="bg-white p-6 rounded-3xl border-2 border-blue-100 shadow-sm flex flex-col justify-between h-40 group hover:border-blue-300 transition-colors">
          <div className="flex justify-between items-start">
            <div className="p-3 bg-blue-100 text-blue-700 rounded-xl">
              <Package size={24} strokeWidth={3} />
            </div>
          </div>
          <div>
            <div className="text-3xl font-black text-slate-900">
              {totalItems}
            </div>
            <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mt-1">
              Total Items
            </p>
          </div>
        </div>

        <div className="bg-white p-6 rounded-3xl border-2 border-green-100 shadow-sm flex flex-col justify-between h-40 group hover:border-green-300 transition-colors">
          <div className="flex justify-between items-start">
            <div className="p-3 bg-green-100 text-green-700 rounded-xl">
              <PackageCheck size={24} strokeWidth={3} />
            </div>
          </div>
          <div>
            <div className="text-3xl font-black text-slate-900">{totalQty}</div>
            <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mt-1">
              Regular Stock
            </p>
          </div>
        </div>

        <div className="bg-white p-6 rounded-3xl border-2 border-yellow-100 shadow-sm flex flex-col justify-between h-40 group hover:border-yellow-300 transition-colors">
          <div className="flex justify-between items-start">
            <div className="p-3 bg-yellow-100 text-yellow-700 rounded-xl">
              <Clock size={24} strokeWidth={3} />
            </div>
          </div>
          <div>
            <div className="text-3xl font-black text-slate-900">
              {totalExtraQty}
            </div>
            <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mt-1">
              Extra Stock
            </p>
          </div>
        </div>

        {userProfile?.warehouse_capacity && userProfile.warehouse_capacity > 0 && (
          <div className="bg-white p-6 rounded-3xl border-2 border-purple-100 shadow-sm flex flex-col justify-between h-40 group hover:border-purple-300 transition-colors">
            <div className="flex justify-between items-start">
              <div className="p-3 bg-purple-100 text-purple-700 rounded-xl">
                <Package size={24} strokeWidth={3} />
              </div>
            </div>
            <div>
              <div className="text-3xl font-black text-slate-900">
                {totalInventory}/{userProfile.warehouse_capacity}
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                <div 
                  className={`h-2 rounded-full ${
                    capacityPercentage > 90 ? 'bg-red-500' : 
                    capacityPercentage > 75 ? 'bg-yellow-500' : 'bg-green-500'
                  }`} 
                  style={{ width: `${Math.min(capacityPercentage, 100)}%` }}
                ></div>
              </div>
              <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mt-1">
                Capacity Used ({capacityPercentage.toFixed(1)}%)
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Search and Filters */}
      <div className="mb-6 flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search
            className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"
            size={20}
          />
          <input
            type="text"
            placeholder="Search products..."
            className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <Link href="/warehouse-inventory/add" className="flex items-center justify-center gap-2 bg-blue-600 text-white px-4 py-3 rounded-xl hover:bg-blue-700 transition-colors">
          <PackagePlus size={20} />
          <span>Add Inventory</span>
        </Link>
        <button className="flex items-center gap-2 bg-white border border-gray-200 px-4 py-3 rounded-xl hover:bg-gray-50 transition-colors">
          <Filter size={20} />
          <span>Filter</span>
        </button>
        <button className="flex items-center gap-2 bg-slate-900 text-white px-4 py-3 rounded-xl hover:bg-slate-800 transition-colors">
          <Download size={20} />
          <span>Export</span>
        </button>
      </div>

      {/* Inventory Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 mb-10">
        {filteredInventory.length === 0 ? (
          <div className="col-span-full text-center py-12 text-gray-400 italic">
            No inventory items found
          </div>
        ) : (
          filteredInventory.map((item) => (
            <div
              key={`${item.warehouse_id}-${item.product_id}`}
              className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm hover:shadow-md transition-shadow"
            >
              <div className="flex justify-between items-start mb-4">
                <h3 className="font-bold text-slate-900 line-clamp-2">
                  {item.products?.name || "Unknown Product"}
                </h3>
                <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded-full">
                  {item.products?.product_type || "Standard"}
                </span>
              </div>

              <div className="space-y-2 mb-4">
                {item.products?.sku && (
                  <div className="text-sm text-slate-500">
                    <span className="font-medium">SKU:</span>{" "}
                    {item.products.sku}
                  </div>
                )}
                {item.products?.company && (
                  <div className="text-sm text-slate-500">
                    <span className="font-medium">Company:</span>{" "}
                    {item.products.company}
                  </div>
                )}
                {item.products?.category && (
                  <div className="text-sm text-slate-500">
                    <span className="font-medium">Category:</span>{" "}
                    {item.products.category}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4 pt-4 border-t border-gray-100">
                <div className="text-center">
                  <div className="text-2xl font-black text-green-600">
                    {item.qty || 0}
                  </div>
                  <div className="text-xs text-slate-500 uppercase">
                    Regular
                  </div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-black text-yellow-600">
                    {item.extra_qty || 0}
                  </div>
                  <div className="text-xs text-slate-500 uppercase">Extra</div>
                </div>
              </div>

              <div className="mt-4 text-xs text-slate-400">
                Updated: {new Date(item.updated_at).toLocaleDateString()}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Recent Activity */}
      <div className="bg-white rounded-2xl border border-gray-100 p-8 shadow-sm">
        <h2 className="text-xl font-black text-slate-900 uppercase tracking-tight mb-6">
          Recent Inventory Activity
        </h2>

        {logs.length === 0 ? (
          <div className="text-center py-8 text-gray-400 italic">
            No recent activity
          </div>
        ) : (
          <div className="space-y-4">
            {logs.map((log) => (
              <div
                key={log.id}
                className="flex items-center justify-between p-4 border border-gray-100 rounded-xl"
              >
                <div className="flex items-center gap-4">
                  <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                    <Package size={16} />
                  </div>
                  <div>
                    <div className="font-medium text-slate-900">
                      {log.products?.name || "Unknown Product"}
                    </div>
                    <div className="text-sm text-slate-500">
                      GRN: {log.grns?.rp_number || log.grn_id.slice(0, 8)}
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <div
                    className={`font-bold ${log.qty_added > 0 ? "text-green-600" : "text-red-600"}`}
                  >
                    {log.qty_added > 0 ? "+" : ""}
                    {log.qty_added}
                  </div>
                  <div className="text-xs text-slate-400">
                    {new Date(log.created_at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
