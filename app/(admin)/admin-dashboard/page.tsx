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

  // Products with images
  const { data: productsWithImages } = await supabase
    .from("products")
    .select("id, name, image_url")
    .not("image_url", "is", null)
    .limit(6);

  // Image Health Calculation
  const { count: productsWithoutImagesCount } = await supabase
    .from("products")
    .select("*", { count: "exact", head: true })
    .is("image_url", null);

  const realImgCount = (totalProducts || 0) - (productsWithoutImagesCount || 0);
  const imagePercentage = totalProducts
    ? Math.round((realImgCount / totalProducts) * 100)
    : 0;

  // Pending POs
  const { count: pendingPOs } = await supabase
    .from("purchase_orders")
    .select("*", { count: "exact", head: true })
    .eq("status", "pending");

  return (
    <div className="p-8 max-w-[1600px] mx-auto min-h-screen bg-gray-50">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 border-b-2 border-gray-200 pb-8 gap-4">
        <div>
          <h1 className="text-5xl font-black text-slate-900 uppercase tracking-tighter leading-none">
            Admin Dashboard
          </h1>
          <p className="text-slate-500 font-bold text-lg mt-2">
            System Overview & Management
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
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
        {/* Card 1: System Status */}
        <div className="bg-white p-6 rounded-3xl border-2 border-green-100 shadow-sm flex flex-col justify-between h-40 group hover:border-green-300 transition-colors">
          <div className="flex justify-between items-start">
            <div className="p-3 bg-green-100 text-green-700 rounded-xl">
              <Activity size={24} strokeWidth={3} />
            </div>
            <span className="bg-green-100 text-green-800 text-xs font-black px-3 py-1 rounded-full uppercase">
              Online
            </span>
          </div>
          <div>
            <div className="text-3xl font-black text-slate-900">Active</div>
            <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mt-1">
              System Status
            </p>
          </div>
        </div>

        {/* Card 2: Total Stores */}
        <div className="bg-white p-6 rounded-3xl border-2 border-slate-100 shadow-sm flex flex-col justify-between h-40 group hover:border-purple-300 transition-colors">
          <div className="flex justify-between items-start">
            <div className="p-3 bg-purple-100 text-purple-700 rounded-xl">
              <Store size={24} strokeWidth={3} />
            </div>
          </div>
          <div>
            <div className="text-4xl font-black text-slate-900">
              {totalStores || 0}
            </div>
            <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mt-1">
              Total Stores
            </p>
          </div>
        </div>

        {/* Card 3: Total Products */}
        <div className="bg-white p-6 rounded-3xl border-2 border-slate-100 shadow-sm flex flex-col justify-between h-40 group hover:border-blue-300 transition-colors">
          <div className="flex justify-between items-start">
            <div className="p-3 bg-blue-100 text-blue-700 rounded-xl">
              <Package size={24} strokeWidth={3} />
            </div>
          </div>
          <div>
            <div className="text-4xl font-black text-slate-900">
              {totalProducts || 0}
            </div>
            <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mt-1">
              Total Products
            </p>
          </div>
        </div>

        {/* Card 4: Pending Approvals */}
        <div className="bg-white p-6 rounded-3xl border-2 border-slate-100 shadow-sm flex flex-col justify-between h-40 group hover:border-orange-300 transition-colors">
          <div className="flex justify-between items-start">
            <div className="p-3 bg-orange-100 text-orange-700 rounded-xl">
              <FileText size={24} strokeWidth={3} />
            </div>
            {(pendingPOs || 0) > 0 && (
              <span className="bg-orange-100 text-orange-800 text-xs font-black px-3 py-1 rounded-full uppercase animate-pulse">
                Action Needed
              </span>
            )}
          </div>
          <div>
            <div className="text-4xl font-black text-slate-900">
              {pendingPOs || 0}
            </div>
            <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mt-1">
              Pending Approvals
            </p>
          </div>
        </div>
      </div>

      {/* Inventory & Image Health Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-10">
        {/* Left: Image Stats */}
        <div className="lg:col-span-5 bg-slate-900 text-white rounded-3xl p-8 shadow-xl flex flex-col justify-between relative overflow-hidden">
          {/* Decorative Circle */}
          <div className="absolute -top-20 -right-20 w-64 h-64 bg-slate-800 rounded-full blur-3xl opacity-50 pointer-events-none"></div>

          <div>
            <div className="flex items-center gap-3 mb-6">
              <ImageIcon className="text-blue-400" size={28} />
              <h2 className="text-2xl font-black uppercase tracking-tight">
                Image Health
              </h2>
            </div>

            <div className="space-y-6">
              <div>
                <div className="flex justify-between text-sm font-bold uppercase mb-2">
                  <span className="text-slate-400">Database Coverage</span>
                  <span className="text-white">{imagePercentage}%</span>
                </div>
                <div className="w-full bg-slate-800 rounded-full h-4 overflow-hidden">
                  <div
                    className="bg-blue-500 h-full rounded-full transition-all duration-1000 ease-out"
                    style={{ width: `${imagePercentage}%` }}
                  ></div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-800/50 p-4 rounded-2xl border border-slate-700">
                  <div className="text-2xl font-black text-green-400">
                    {realImgCount}
                  </div>
                  <div className="text-xs font-bold text-slate-500 uppercase mt-1">
                    With Images
                  </div>
                </div>
                <div className="bg-slate-800/50 p-4 rounded-2xl border border-slate-700">
                  <div className="text-2xl font-black text-orange-400">
                    {productsWithoutImagesCount || 0}
                  </div>
                  <div className="text-xs font-bold text-slate-500 uppercase mt-1">
                    Missing Images
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-800">
            <Link
              href="/admin-products"
              className="flex items-center justify-between text-sm font-bold uppercase hover:text-blue-400 transition-colors"
            >
              <span>Manage Product Images</span>
              <ArrowRight size={18} />
            </Link>
          </div>
        </div>

        {/* Right: Recent Products with Images */}
        <div className="lg:col-span-7 bg-white rounded-3xl border-2 border-slate-100 p-8 shadow-sm">
          <h2 className="text-xl font-black text-slate-900 uppercase tracking-tight mb-6 flex items-center gap-2">
            <CheckCircle2 size={24} className="text-blue-600" />
            Recently Updated Products
          </h2>

          {productsWithImages && productsWithImages.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
              {productsWithImages.map((product) => (
                <div key={product.id} className="group">
                  <div className="relative aspect-square mb-3 bg-gray-50 rounded-xl border-2 border-gray-100 overflow-hidden group-hover:border-blue-500 transition-all">
                    {product.image_url ? (
                      <ProductImage
                        src={product.image_url}
                        alt={product.name}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-300">
                        <ImageIcon size={24} />
                      </div>
                    )}
                  </div>
                  <div className="text-xs font-bold text-slate-600 uppercase truncate px-1 group-hover:text-blue-600 transition-colors">
                    {product.name}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-10 text-gray-400 italic">
              No products with images found.
            </div>
          )}
        </div>
      </div>

      {/* Quick Links - Modified to 2 Columns */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Link
          href="/admin-pos"
          className="bg-white p-8 rounded-3xl shadow-sm border-2 border-slate-100 hover:border-orange-500 hover:shadow-md transition-all group"
        >
          <div className="h-12 w-12 bg-orange-50 text-orange-600 rounded-2xl flex items-center justify-center mb-4 group-hover:bg-orange-600 group-hover:text-white transition-colors">
            <FileText size={24} strokeWidth={3} />
          </div>
          <h3 className="font-black text-xl text-slate-900 uppercase mb-2">
            Purchase Orders
          </h3>
          <p className="text-slate-500 font-medium text-sm">
            Review incoming stock requests and approve POs.
          </p>
        </Link>

        <Link
          href="/admin-stores"
          className="bg-white p-8 rounded-3xl shadow-sm border-2 border-slate-100 hover:border-purple-500 hover:shadow-md transition-all group"
        >
          <div className="h-12 w-12 bg-purple-50 text-purple-600 rounded-2xl flex items-center justify-center mb-4 group-hover:bg-purple-600 group-hover:text-white transition-colors">
            <Store size={24} strokeWidth={3} />
          </div>
          <h3 className="font-black text-xl text-slate-900 uppercase mb-2">
            Store Manager
          </h3>
          <p className="text-slate-500 font-medium text-sm">
            Manage store locations and assign users to branches.
          </p>
        </Link>
      </div>
    </div>
  );
}
