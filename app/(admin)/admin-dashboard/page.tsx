import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import ProductImage from "@/components/ProductImage";
import {
  Store,
  Package,
  FileText,
  Activity,
  Image as ImageIcon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";

// Define types for the data we'll fetch
interface Sale {
  id: string;
  receipt_number: string;
  final_amount: number;
  created_at: string;
  customer: { name: string } | null;
}

interface TopProduct {
  product: { name: string } | null;
  total_sold: number;
}

interface SaleItem {
  product_id: string;
  product: { name: string };
  quantity: number;
}

export default async function AdminDashboard() {
  const supabase = await createClient();

  // Verify Admin Access
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "admin") {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="text-center p-10 bg-white border-2 border-red-100 rounded-3xl shadow-xl">
          <AlertTriangle className="h-16 w-16 text-red-500 mx-auto mb-4" />
          <h1 className="text-3xl font-black text-slate-900 uppercase">
            Access Denied
          </h1>
          <p className="text-slate-500 font-medium mt-2">
            You do not have permission to view this page.
          </p>
        </div>
      </div>
    );
  }

  // 1. Fetch Data
  const { count: totalStores } = await supabase
    .from("stores")
    .select("*", { count: "exact", head: true });
  const { count: totalProducts } = await supabase
    .from("products")
    .select("*", { count: "exact", head: true });

  // Pending POs
  const { count: pendingPOs } = await supabase
    .from("purchase_orders")
    .select("*", { count: "exact", head: true })
    .eq("status", "pending");

  // Recent Sales
  const { data: recentSalesRaw, error: salesError } = await supabase
    .from("sales")
    .select(`
      id,
      receipt_number,
      final_amount,
      created_at,
      customer:customers (name)
    `)
    .order("created_at", { ascending: false })
    .limit(5);
  const recentSales = recentSalesRaw as Sale[] | null;

  // Sales Statistics
  const { count: totalSales } = await supabase
    .from("sales")
    .select("*", { count: "exact", head: true });

  const { data: salesStats } = await supabase
    .from("sales")
    .select("final_amount")
    .gte("created_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()); // Last 30 days

  const monthlyRevenue = salesStats?.reduce((sum, sale) => sum + (sale.final_amount || 0), 0) || 0;

  // Get top selling products for the last 30 days
  // First get the sales_ids for the last 30 days
  const { data: recentSalesIds } = await supabase
    .from("sales")
    .select("id")
    .gte("created_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());

  const saleIds = recentSalesIds?.map(sale => sale.id) || [];

  const { data: allSaleItems, error: topProductsError } = await supabase
    .from("sale_items")
    .select(`
      product_id,
      product:products!inner (name),
      quantity
    `)
    .in("sale_id", saleIds) // Filter by recent sales
    .gt("quantity", 0); // Only include items with positive quantities
  const allSaleItemsTyped = allSaleItems as SaleItem[] | null;

  // Manually group and sum on the client side
  const groupedProducts = allSaleItemsTyped?.reduce((acc, item: SaleItem) => {
    const productId = item.product_id;
    if (!acc[productId]) {
      acc[productId] = {
        product: item.product,
        total_sold: 0
      };
    }
    acc[productId].total_sold += item.quantity;
    return acc;
  }, {} as Record<string, { product: { name: string }, total_sold: number }>);

  // Convert to array and sort
  const topProducts = Object.values(groupedProducts || {})
    .sort((a, b) => b.total_sold - a.total_sold)
    .slice(0, 5);

  return (
    <div className="p-4 md:p-8 max-w-[1600px] mx-auto min-h-screen bg-gray-50">
      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-6 md:mb-10 border-b-2 border-gray-200 pb-6 md:pb-8 gap-4">
        <div>
          <h1 className="text-3xl md:text-5xl font-black text-slate-900 uppercase tracking-tighter leading-none">
            Admin Dashboard
          </h1>
          <p className="text-slate-900 font-bold text-sm md:text-lg mt-1 md:mt-2">
            System Overview & Management
          </p>
        </div>
        <div className="bg-slate-900 text-white px-4 md:px-6 py-2 md:py-3 rounded-full font-bold text-[10px] md:text-sm uppercase tracking-wide shadow-lg">
          {new Date().toLocaleDateString("en-US", {
            weekday: "short",
            year: "numeric",
            month: "short",
            day: "numeric",
          })}
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 mb-8 md:mb-10">
        {/* Card 1: System Status */}
        <div className="bg-white p-4 md:p-6 rounded-3xl border-2 border-green-100 shadow-sm flex flex-col justify-between h-32 md:h-40 group hover:border-green-300 transition-colors">
          <div className="flex justify-between items-start">
            <div className="p-2 md:p-3 bg-green-100 text-green-700 rounded-xl">
              <Activity size={20} className="md:size-6" strokeWidth={3} />
            </div>
            <span className="bg-green-100 text-green-800 text-[10px] font-black px-2 md:px-3 py-1 rounded-full uppercase">
              Online
            </span>
          </div>
          <div>
            <div className="text-xl md:text-3xl font-black text-slate-900">Active</div>
            <p className="text-slate-900 font-bold text-[10px] uppercase tracking-widest mt-1">
              System Status
            </p>
          </div>
        </div>

        {/* Card 2: Total Stores */}
        <div className="bg-white p-4 md:p-6 rounded-3xl border-2 border-slate-100 shadow-sm flex flex-col justify-between h-32 md:h-40 group hover:border-purple-300 transition-colors">
          <div className="flex justify-between items-start">
            <div className="p-2 md:p-3 bg-purple-100 text-purple-700 rounded-xl">
              <Store size={20} className="md:size-6" strokeWidth={3} />
            </div>
          </div>
          <div>
            <div className="text-2xl md:text-4xl font-black text-slate-900">
              {totalStores || 0}
            </div>
            <p className="text-slate-900 font-bold text-[10px] uppercase tracking-widest mt-1">
              Total Stores
            </p>
          </div>
        </div>

        {/* Card 3: Total Products */}
        <div className="bg-white p-4 md:p-6 rounded-3xl border-2 border-slate-100 shadow-sm flex flex-col justify-between h-32 md:h-40 group hover:border-blue-300 transition-colors">
          <div className="flex justify-between items-start">
            <div className="p-2 md:p-3 bg-blue-100 text-blue-700 rounded-xl">
              <Package size={20} className="md:size-6" strokeWidth={3} />
            </div>
          </div>
          <div>
            <div className="text-2xl md:text-4xl font-black text-slate-900">
              {totalProducts || 0}
            </div>
            <p className="text-slate-900 font-bold text-[10px] uppercase tracking-widest mt-1">
              Total Products
            </p>
          </div>
        </div>

        {/* Card 4: Pending Approvals */}
        <div className="bg-white p-4 md:p-6 rounded-3xl border-2 border-slate-100 shadow-sm flex flex-col justify-between h-32 md:h-40 group hover:border-orange-300 transition-colors">
          <div className="flex justify-between items-start">
            <div className="p-2 md:p-3 bg-orange-100 text-orange-700 rounded-xl">
              <FileText size={20} className="md:size-6" strokeWidth={3} />
            </div>
            {(pendingPOs || 0) > 0 && (
              <span className="bg-orange-100 text-orange-800 text-[10px] font-black px-2 md:px-3 py-1 rounded-full uppercase animate-pulse">
                Action
              </span>
            )}
          </div>
          <div>
            <div className="text-2xl md:text-4xl font-black text-slate-900">
              {pendingPOs || 0}
            </div>
            <p className="text-slate-900 font-bold text-[10px] uppercase tracking-widest mt-1">
              Approvals
            </p>
          </div>
        </div>
      </div>

      {/* Sales History Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 md:gap-8 mb-8 md:mb-10">
        {/* Left: Recent Sales */}
        <div className="lg:col-span-12 xl:col-span-5 bg-slate-900 text-white rounded-3xl p-6 md:p-8 shadow-xl flex flex-col justify-between relative overflow-hidden">
          {/* Decorative Circle */}
          <div className="absolute -top-20 -right-20 w-48 md:w-64 h-48 md:h-64 bg-slate-800 rounded-full blur-3xl opacity-50 pointer-events-none"></div>

          <div>
            <div className="flex items-center gap-3 mb-6">
              <FileText className="text-blue-400 size-5 md:size-7" />
              <h2 className="text-xl md:text-2xl font-black uppercase tracking-tight">
                Recent Sales
              </h2>
            </div>

            <div className="space-y-4">
              {salesError ? (
                <div className="text-center py-4 text-gray-400 text-sm">
                  Error loading sales data
                </div>
              ) : recentSales && recentSales.length > 0 ? (
                <div className="space-y-3">
                  {recentSales.map((sale) => (
                    <div key={sale.id} className="bg-slate-800/50 p-3 rounded-xl border border-slate-700">
                      <div className="flex justify-between items-center gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-white text-sm md:text-base truncate">{sale.receipt_number}</div>
                          <div className="text-[10px] md:text-xs text-slate-400">
                            {new Date(sale.created_at).toLocaleDateString()}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-black text-green-400 text-sm md:text-base">
                            Rs {sale.final_amount?.toFixed(2)}
                          </div>
                          <div className="text-[10px] md:text-xs text-slate-400 truncate max-w-[80px] md:max-w-[120px]">
                            {sale.customer?.name || 'Cash Sale'}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-4 text-gray-400 text-sm italic">
                  No recent sales found
                </div>
              )}
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-800">
            <Link
              href="/admin-sales"
              className="flex items-center justify-between text-[10px] md:text-sm font-bold uppercase hover:text-blue-400 transition-colors"
            >
              <span>View All Sales</span>
              <ArrowRight size={18} />
            </Link>
          </div>
        </div>

        {/* Right: Sales Overview */}
        <div className="lg:col-span-12 xl:col-span-7 bg-white rounded-3xl border-2 border-slate-100 p-6 md:p-8 shadow-sm">
          <h2 className="text-lg md:text-xl font-black text-slate-900 uppercase tracking-tight mb-6 flex items-center gap-2">
            <Activity size={24} className="text-blue-600" />
            Sales Overview
          </h2>

          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 md:gap-6">
              <div className="bg-blue-50 p-4 md:p-6 rounded-2xl border border-blue-100">
                <div className="text-2xl md:text-3xl font-black text-blue-700">
                  {totalSales || 0}
                </div>
                <div className="text-xs font-bold text-blue-600 uppercase mt-1">
                  Total Sales
                </div>
              </div>
              <div className="bg-green-50 p-4 md:p-6 rounded-2xl border border-green-100">
                <div className="text-xl md:text-3xl font-black text-green-700 truncate">
                  Rs {monthlyRevenue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                </div>
                <div className="text-xs font-bold text-green-600 uppercase mt-1">
                  Monthly Revenue
                </div>
              </div>
            </div>

            <div>
              <h3 className="font-black text-base md:text-lg text-slate-900 uppercase mb-3">
                Top Products (30D)
              </h3>
              {topProducts && topProducts.length > 0 ? (
                <div className="space-y-2 md:space-y-3">
                  {topProducts.map((item, index) => (
                    <div key={index} className="flex justify-between items-center p-3 bg-gray-50 rounded-xl gap-2">
                      <div className="font-bold text-slate-700 text-xs md:text-sm truncate">
                        {item.product?.name || 'Unknown Product'}
                      </div>
                      <div className="font-black text-slate-900 text-xs md:text-sm shrink-0">
                        {item.total_sold} sold
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-4 text-gray-400 text-sm italic">
                  No top selling products found
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Quick Links */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 md:gap-6">
        <Link
          href="/admin-pos"
          className="bg-white p-6 md:p-8 rounded-3xl shadow-sm border-2 border-slate-100 hover:border-orange-500 hover:shadow-md transition-all group"
        >
          <div className="h-10 w-10 md:h-12 md:w-12 bg-orange-50 text-orange-600 rounded-2xl flex items-center justify-center mb-4 group-hover:bg-orange-600 group-hover:text-white transition-colors">
            <FileText size={20} className="md:size-6" strokeWidth={3} />
          </div>
          <h3 className="font-black text-lg md:text-xl text-slate-900 uppercase mb-1 md:mb-2">
            Purchase Orders
          </h3>
          <p className="text-slate-500 font-medium text-xs md:text-sm">
            Review incoming stock requests and approve POs.
          </p>
        </Link>

        <Link
          href="/admin-stores"
          className="bg-white p-6 md:p-8 rounded-3xl shadow-sm border-2 border-slate-100 hover:border-purple-500 hover:shadow-md transition-all group"
        >
          <div className="h-10 w-10 md:h-12 md:w-12 bg-purple-50 text-purple-600 rounded-2xl flex items-center justify-center mb-4 group-hover:bg-purple-600 group-hover:text-white transition-colors">
            <Store size={20} className="md:size-6" strokeWidth={3} />
          </div>
          <h3 className="font-black text-lg md:text-xl text-slate-900 uppercase mb-1 md:mb-2">
            Store Manager
          </h3>
          <p className="text-slate-500 font-medium text-xs md:text-sm">
            Manage store locations and assign users.
          </p>
        </Link>
      </div>
    </div>
  );
}