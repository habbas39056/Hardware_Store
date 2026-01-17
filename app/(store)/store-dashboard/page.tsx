import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import {
  Package,
  CreditCard,
  Clock,
  TrendingUp,
  AlertTriangle,
  Store,
  ArrowRight,
  Archive, // Added for Inventory
  ClipboardList, // Added for Orders
} from "lucide-react";
import Link from "next/link";

export default async function StoreDashboard() {
  const supabase = await createClient();

  // 1. Verify User
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // 2. Get User's Assigned Store
  const { data: profile } = await supabase
    .from("profiles")
    .select("store_id, role")
    .eq("id", user.id)
    .single();

  if (!profile?.store_id || profile.role !== 'store_user') {
    return (
      <div className="flex h-[80vh] items-center justify-center p-8">
        <div className="bg-red-50 border-2 border-red-500 rounded-3xl p-10 max-w-lg text-center shadow-xl">
          <AlertTriangle
            className="w-16 h-16 text-red-600 mx-auto mb-4"
            strokeWidth={2}
          />
          <h2 className="text-3xl font-black text-red-900 uppercase tracking-tight mb-2">
            Access Restricted
          </h2>
          <p className="text-lg font-bold text-red-800">
            You are not currently assigned to a store location.
          </p>
          <p className="text-red-600 mt-2 font-medium">
            Please contact your administrator.
          </p>
        </div>
      </div>
    );
  }

  const storeId = profile.store_id;

  // Fetch store details separately
  const { data: storeData } = await supabase
    .from("stores")
    .select("name, location")
    .eq("id", storeId)
    .single();

  const storeName = storeData?.name || "Unknown Store";
  const storeLocation = storeData?.location || "Unknown Location";

  // 3. Fetch Real Data (Parallel for speed)
  const today = new Date().toISOString().split("T")[0]; // YYYY-MM-DD

  const [productsResponse, salesResponse, poResponse, recentSalesResponse] = await Promise.all([
    // A. Get Products (for Stock count)
    supabase.from("products").select("current_stock").eq("store_id", storeId),

    // B. Get Today's Sales
    supabase
      .from("sales")
      .select("total_amount")
      .eq("store_id", storeId)
      .gte("created_at", today),

    // C. Get Pending POs
    supabase
      .from("purchase_orders")
      .select("id", { count: "exact" })
      .eq("store_id", storeId)
      .eq("status", "pending"),

    // D. Get Recent Sales for history
    supabase
      .from("sales")
      .select(`
        id,
        receipt_number,
        final_amount,
        created_at,
        customer:customers (name)
      `)
      .eq("store_id", storeId)
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  // 4. Calculate Metrics
  const totalStock =
    productsResponse.data?.reduce(
      (sum, p) => sum + (p.current_stock || 0),
      0
    ) || 0;
  const lowStockCount =
    productsResponse.data?.filter((p) => (p.current_stock || 0) < 10).length ||
    0;
  const todaysSalesTotal =
    salesResponse.data?.reduce((sum, s) => sum + (s.total_amount || 0), 0) || 0;
  const todaysTxCount = salesResponse.data?.length || 0;
  const pendingPOs = poResponse.count || 0;
  interface StoreSale {
    id: string;
    receipt_number: string;
    final_amount: number;
    created_at: string;
    customer: { name: string }[] | null;
  }

  const recentSalesRaw = recentSalesResponse.data || [];
  const recentSales = recentSalesRaw as StoreSale[];
  const salesError = recentSalesResponse.error;

  return (
    <div className="p-8 max-w-7xl mx-auto min-h-screen">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-12 border-b-2 border-gray-200 pb-8 gap-4">
        <div>
          <div className="flex items-center gap-3 text-slate-500 font-bold uppercase tracking-widest text-sm mb-2">
            <Store size={18} />
            {storeLocation}
          </div>
          <h1 className="text-5xl font-black text-slate-900 uppercase tracking-tighter leading-none">
            {storeName}
          </h1>
        </div>
        <div className="bg-slate-900 text-white px-5 py-2 rounded-full font-bold text-sm uppercase tracking-wide">
          {new Date().toLocaleDateString("en-US", {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric",
          })}
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
        {/* Card 1: Sales Today */}
        <div className="bg-white p-8 rounded-3xl shadow-sm border-2 border-slate-100 hover:border-blue-200 transition-colors group">
          <div className="flex justify-between items-start mb-6">
            <div className="p-4 bg-green-100 rounded-2xl text-green-700 group-hover:bg-green-600 group-hover:text-white transition-colors">
              <CreditCard size={32} strokeWidth={2.5} />
            </div>
            <span className="bg-green-50 text-green-800 text-xs font-black px-3 py-1 rounded-full uppercase tracking-wide">
              Live
            </span>
          </div>
          <p className="text-slate-400 font-extrabold text-sm uppercase tracking-widest mb-1">
            Sales Today
          </p>
          <div className="text-4xl font-black text-slate-900">
            Rs {todaysSalesTotal.toLocaleString()}
          </div>
          <div className="mt-4 flex items-center gap-2 text-sm font-bold text-slate-500">
            <TrendingUp size={16} className="text-green-500" />
            <span>{todaysTxCount} Transactions completed</span>
          </div>
        </div>

        {/* Card 2: Inventory Status */}
        <div className="bg-white p-8 rounded-3xl shadow-sm border-2 border-slate-100 hover:border-blue-200 transition-colors group">
          <div className="flex justify-between items-start mb-6">
            <div className="p-4 bg-blue-100 rounded-2xl text-blue-700 group-hover:bg-blue-600 group-hover:text-white transition-colors">
              <Package size={32} strokeWidth={2.5} />
            </div>
          </div>
          <p className="text-slate-400 font-extrabold text-sm uppercase tracking-widest mb-1">
            Current Inventory
          </p>
          <div className="text-4xl font-black text-slate-900">
            {totalStock.toLocaleString()}
          </div>
          <div className="mt-4 flex items-center gap-2 text-sm font-bold text-slate-500">
            {lowStockCount > 0 ? (
              <>
                <AlertTriangle size={16} className="text-orange-500" />
                <span className="text-orange-600">
                  {lowStockCount} Items Low on Stock
                </span>
              </>
            ) : (
              <span className="text-green-600">Stock Levels Healthy</span>
            )}
          </div>
        </div>

        {/* Card 3: Pending Orders */}
        <div className="bg-white p-8 rounded-3xl shadow-sm border-2 border-slate-100 hover:border-blue-200 transition-colors group">
          <div className="flex justify-between items-start mb-6">
            <div className="p-4 bg-purple-100 rounded-2xl text-purple-700 group-hover:bg-purple-600 group-hover:text-white transition-colors">
              <Clock size={32} strokeWidth={2.5} />
            </div>
            {pendingPOs > 0 && (
              <span className="bg-purple-50 text-purple-800 text-xs font-black px-3 py-1 rounded-full uppercase tracking-wide">
                Action Required
              </span>
            )}
          </div>
          <p className="text-slate-400 font-extrabold text-sm uppercase tracking-widest mb-1">
            Pending Orders
          </p>
          <div className="text-4xl font-black text-slate-900">{pendingPOs}</div>
          <div className="mt-4 flex items-center gap-2 text-sm font-bold text-slate-500">
            <span>Awaiting Admin Approval</span>
          </div>
        </div>
      </div>

      {/* Sales History Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-10">
        {/* Left: Recent Sales */}
        <div className="lg:col-span-5 bg-slate-900 text-white rounded-3xl p-8 shadow-xl flex flex-col justify-between relative overflow-hidden">
          {/* Decorative Circle */}
          <div className="absolute -top-20 -right-20 w-64 h-64 bg-slate-800 rounded-full blur-3xl opacity-50 pointer-events-none"></div>

          <div>
            <div className="flex items-center gap-3 mb-6">
              <CreditCard className="text-blue-400" size={28} />
              <h2 className="text-2xl font-black uppercase tracking-tight">
                Recent Sales
              </h2>
            </div>

            <div className="space-y-4">
              {salesError ? (
                <div className="text-center py-4 text-gray-400">
                  Error loading sales data
                </div>
              ) : recentSales && recentSales.length > 0 ? (
                <div className="space-y-3">
                  {recentSales.map((sale) => (
                    <div key={sale.id} className="bg-slate-800/50 p-3 rounded-xl border border-slate-700">
                      <div className="flex justify-between items-center">
                        <div>
                          <div className="font-bold text-white">{sale.receipt_number}</div>
                          <div className="text-xs text-slate-400">
                            {new Date(sale.created_at).toLocaleDateString()}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-black text-green-400">
                            Rs {sale.final_amount?.toFixed(2)}
                          </div>
                          <div className="text-xs text-slate-400 truncate max-w-[100px]">
                            {sale.customer?.[0]?.name || 'Cash Sale'}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-4 text-gray-400">
                  No recent sales found
                </div>
              )}
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-800">
            <Link
              href="/store-sales"
              className="flex items-center justify-between text-sm font-bold uppercase hover:text-blue-400 transition-colors"
            >
              <span>View All Sales</span>
              <ArrowRight size={18} />
            </Link>
          </div>
        </div>

        {/* Right: Sales Overview */}
        <div className="lg:col-span-7 bg-white rounded-3xl border-2 border-slate-100 p-8 shadow-sm">
          <h2 className="text-xl font-black text-slate-900 uppercase tracking-tight mb-6 flex items-center gap-2">
            <TrendingUp size={24} className="text-blue-600" />
            Sales Overview
          </h2>

          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-blue-50 p-6 rounded-2xl border border-blue-100">
                <div className="text-3xl font-black text-blue-700">
                  {recentSales.length || 0}
                </div>
                <div className="text-sm font-bold text-blue-600 uppercase mt-1">
                  Recent Transactions
                </div>
              </div>
              <div className="bg-green-50 p-6 rounded-2xl border border-green-100">
                <div className="text-3xl font-black text-green-700">
                  Rs {(recentSales.reduce((sum, sale) => sum + (sale.final_amount || 0), 0)).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                </div>
                <div className="text-sm font-bold text-green-600 uppercase mt-1">
                  Recent Revenue
                </div>
              </div>
            </div>

            <div>
              <h3 className="font-black text-lg text-slate-900 uppercase mb-3">
                Today's Performance
              </h3>
              <div className="space-y-3">
                <div className="flex justify-between items-center p-3 bg-gray-50 rounded-xl">
                  <div className="font-bold text-slate-700">
                    Today's Total Sales
                  </div>
                  <div className="font-black text-slate-900">
                    Rs {todaysSalesTotal.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                  </div>
                </div>
                <div className="flex justify-between items-center p-3 bg-gray-50 rounded-xl">
                  <div className="font-bold text-slate-700">
                    Today's Transactions
                  </div>
                  <div className="font-black text-slate-900">
                    {todaysTxCount}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions Area */}
      <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tight mb-6">
        Quick Actions
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Action 1: New Sale */}
        <Link href="/store-sales" className="block group">
          <div className="bg-slate-900 p-8 rounded-3xl shadow-lg flex items-center justify-between hover:bg-slate-800 transition-all active:scale-[0.99] h-full">
            <div>
              <h3 className="text-2xl font-black text-white uppercase mb-1">
                New Sale
              </h3>
              <p className="text-slate-400 font-bold">Open POS Terminal</p>
            </div>
            <div className="bg-white/10 p-4 rounded-full text-white group-hover:bg-white group-hover:text-black transition-all">
              <ArrowRight size={24} strokeWidth={3} />
            </div>
          </div>
        </Link>

        {/* Action 2: My Inventory */}
        <Link href="/store-inventory" className="block group">
          <div className="bg-white border-2 border-slate-200 p-8 rounded-3xl shadow-sm flex items-center justify-between hover:border-blue-500 transition-all active:scale-[0.99] h-full">
            <div>
              <h3 className="text-2xl font-black text-slate-900 uppercase mb-1">
                My Stock
              </h3>
              <p className="text-slate-400 font-bold">
                Manage Products & Prices
              </p>
            </div>
            <div className="bg-slate-100 p-4 rounded-full text-slate-900 group-hover:bg-blue-600 group-hover:text-white transition-all">
              <Archive size={24} strokeWidth={3} />
            </div>
          </div>
        </Link>

        {/* Action 3: Request Stock */}
        <Link href="/pos/create" className="block group">
          <div className="bg-white border-2 border-slate-200 p-8 rounded-3xl shadow-sm flex items-center justify-between hover:border-blue-500 transition-all active:scale-[0.99] h-full">
            <div>
              <h3 className="text-2xl font-black text-slate-900 uppercase mb-1">
                Request Stock
              </h3>
              <p className="text-slate-400 font-bold">Create Purchase Order</p>
            </div>
            <div className="bg-slate-100 p-4 rounded-full text-slate-900 group-hover:bg-blue-600 group-hover:text-white transition-all">
              <ArrowRight size={24} strokeWidth={3} />
            </div>
          </div>
        </Link>

        {/* Action 4: Track Orders */}
        <Link href="/pos" className="block group">
          <div className="bg-white border-2 border-slate-200 p-8 rounded-3xl shadow-sm flex items-center justify-between hover:border-blue-500 transition-all active:scale-[0.99] h-full">
            <div>
              <h3 className="text-2xl font-black text-slate-900 uppercase mb-1">
                Track Orders
              </h3>
              <p className="text-slate-400 font-bold">View Order Status</p>
            </div>
            <div className="bg-slate-100 p-4 rounded-full text-slate-900 group-hover:bg-blue-600 group-hover:text-white transition-all">
              <ClipboardList size={24} strokeWidth={3} />
            </div>
          </div>
        </Link>
      </div>
    </div>
  );
}
