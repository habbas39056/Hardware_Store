'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Package,
  PackageCheck,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Clock,
  Warehouse
} from 'lucide-react';
import { Sale, SaleApproval, Profile, Product } from '@/types/supabase';
import { approveSaleByWarehouse, rejectSaleByWarehouse } from '@/app/actions/approval-actions';

// Define types for the data we'll fetch
interface SaleWithDetails extends Sale {
  customer: { name: string } | null;
  sale_items: { product: Product | null; quantity: number; unit_price: number }[];
  sale_approvals: SaleApproval[];
}

export default function WarehouseDashboard() {
  const [userProfile, setUserProfile] = useState<Profile | null>(null);
  const [sales, setSales] = useState<SaleWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    const fetchUserData = async () => {
      try {
        // Get user session
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          router.push('/login');
          return;
        }

        // Fetch user profile
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('id, email, role, store_id, full_name')
          .eq('id', user.id)
          .single();

        if (profileError) {
          throw new Error('Failed to fetch user profile');
        }

        if (!profile || (profile.role !== 'warehouse' && profile.role !== 'admin')) {
          router.push('/login');
          return;
        }

        setUserProfile(profile);

        // Fetch pending sales that need warehouse approval - warehouse users with no assigned store can access all stores
        let query = supabase.from('sales').select(`
          *,
          customer:customers (name),
          sale_items (*, product:products (*)),
          sale_approvals (*)
        `);

        if (profile.role === 'warehouse' && !profile.store_id) {
          // Warehouse users with no assigned store can access all sales
          query = query.or('sale_status.eq.pending,sale_status.eq.cashier_pending').order('created_at', { ascending: false });
        } else {
          // Warehouse users with assigned store or other roles access only their assigned store
          query = query.eq('store_id', profile.store_id)
                       .or('sale_status.eq.pending,sale_status.eq.cashier_pending')
                       .order('created_at', { ascending: false });
        }

        const { data: salesData, error: salesError } = await query;

        if (salesError) {
          throw new Error('Failed to fetch sales data');
        }

        setSales(salesData || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'An error occurred');
        console.error('Warehouse dashboard error:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchUserData();
  }, [router, supabase]);

  const handleApproveSale = async (saleId: string) => {
    if (!userProfile) return;

    try {
      const result = await approveSaleByWarehouse(saleId, userProfile.id);

      if (!result.success) {
        throw new Error(result.error || 'Failed to approve sale');
      }

      // Update local state
      setSales(prev => prev.map(sale =>
        sale.id === saleId
          ? { ...sale, sale_approvals: [...sale.sale_approvals, {
              id: 'new',
              sale_id: saleId,
              approver_type: 'warehouse',
              approver_id: userProfile.id,
              approval_status: 'approved',
              approved_at: new Date().toISOString(),
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
            }] }
          : sale
      ));

      // Show success notification
      alert('Sale approved successfully!');
    } catch (err) {
      console.error('Approval error:', err);
      alert('Failed to approve sale: ' + (err instanceof Error ? err.message : 'Unknown error'));
    }
  };

  const handleRejectSale = async (saleId: string) => {
    if (!userProfile) return;

    try {
      const result = await rejectSaleByWarehouse(saleId, userProfile.id);

      if (!result.success) {
        throw new Error(result.error || 'Failed to reject sale');
      }

      // Update local state
      setSales(prev => prev.map(sale =>
        sale.id === saleId
          ? { ...sale, sale_approvals: [...sale.sale_approvals, {
              id: 'new',
              sale_id: saleId,
              approver_type: 'warehouse',
              approver_id: userProfile.id,
              approval_status: 'rejected',
              approved_at: new Date().toISOString(),
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
            }] }
          : sale
      ));

      // Show success notification
      alert('Sale rejected successfully!');
    } catch (err) {
      console.error('Rejection error:', err);
      alert('Failed to reject sale: ' + (err instanceof Error ? err.message : 'Unknown error'));
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-slate-500">Loading warehouse dashboard...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="text-center p-10 bg-white border-2 border-red-100 rounded-3xl shadow-xl">
          <AlertTriangle className="h-16 w-16 text-red-500 mx-auto mb-4" />
          <h1 className="text-3xl font-black text-slate-900 uppercase">
            Error Loading Dashboard
          </h1>
          <p className="text-slate-500 font-medium mt-2">
            {error}
          </p>
        </div>
      </div>
    );
  }

  if (!userProfile) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="text-center p-10 bg-white border-2 border-red-100 rounded-3xl shadow-xl">
          <AlertTriangle className="h-16 w-16 text-red-500 mx-auto mb-4" />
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
  const pendingSales = sales.filter(sale =>
    !sale.warehouse_approved &&
    sale.sale_status !== 'completed' &&
    sale.sale_status !== 'cancelled'
  ).length;

  const approvedSales = sales.filter(sale =>
    sale.warehouse_approved ||
    sale.sale_approvals.some(approval =>
      approval.approver_type === 'warehouse' &&
      approval.approval_status === 'approved'
    )
  ).length;

  const totalSalesValue = sales.reduce((sum, sale) => sum + (sale.final_amount || 0), 0);

  return (
    <div className="p-8 max-w-[1600px] mx-auto min-h-screen bg-gray-50">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 border-b-2 border-gray-200 pb-8 gap-4">
        <div>
          <h1 className="text-5xl font-black text-slate-900 uppercase tracking-tighter leading-none">
            Warehouse Dashboard
          </h1>
          <p className="text-slate-500 font-bold text-lg mt-2">
            Inventory Management & Sales Approval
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
        {/* Card 1: Pending Sales */}
        <div className="bg-white p-6 rounded-3xl border-2 border-yellow-100 shadow-sm flex flex-col justify-between h-40 group hover:border-yellow-300 transition-colors">
          <div className="flex justify-between items-start">
            <div className="p-3 bg-yellow-100 text-yellow-700 rounded-xl">
              <Clock size={24} strokeWidth={3} />
            </div>
            {pendingSales > 0 && (
              <span className="bg-yellow-100 text-yellow-800 text-xs font-black px-3 py-1 rounded-full uppercase animate-pulse">
                Action Needed
              </span>
            )}
          </div>
          <div>
            <div className="text-3xl font-black text-slate-900">{pendingSales}</div>
            <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mt-1">
              Pending Approvals
            </p>
          </div>
        </div>

        {/* Card 2: Approved Sales */}
        <div className="bg-white p-6 rounded-3xl border-2 border-green-100 shadow-sm flex flex-col justify-between h-40 group hover:border-green-300 transition-colors">
          <div className="flex justify-between items-start">
            <div className="p-3 bg-green-100 text-green-700 rounded-xl">
              <CheckCircle2 size={24} strokeWidth={3} />
            </div>
          </div>
          <div>
            <div className="text-3xl font-black text-slate-900">{approvedSales}</div>
            <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mt-1">
              Approved Sales
            </p>
          </div>
        </div>

        {/* Card 3: Total Sales Value */}
        <div className="bg-white p-6 rounded-3xl border-2 border-blue-100 shadow-sm flex flex-col justify-between h-40 group hover:border-blue-300 transition-colors">
          <div className="flex justify-between items-start">
            <div className="p-3 bg-blue-100 text-blue-700 rounded-xl">
              <Package size={24} strokeWidth={3} />
            </div>
          </div>
          <div>
            <div className="text-3xl font-black text-slate-900">
              Rs {totalSalesValue.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
            </div>
            <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mt-1">
              Total Value
            </p>
          </div>
        </div>

        {/* Card 4: Total Sales */}
        <div className="bg-white p-6 rounded-3xl border-2 border-slate-100 shadow-sm flex flex-col justify-between h-40 group hover:border-purple-300 transition-colors">
          <div className="flex justify-between items-start">
            <div className="p-3 bg-purple-100 text-purple-700 rounded-xl">
              <PackageCheck size={24} strokeWidth={3} />
            </div>
          </div>
          <div>
            <div className="text-4xl font-black text-slate-900">
              {sales.length}
            </div>
            <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mt-1">
              Total Sales
            </p>
          </div>
        </div>
      </div>

      {/* Sales Processing Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-10">
        {/* Left: Pending Sales for Approval */}
        <div className="lg:col-span-7 bg-white rounded-3xl border-2 border-slate-100 p-8 shadow-sm">
          <h2 className="text-xl font-black text-slate-900 uppercase tracking-tight mb-6 flex items-center gap-2">
            <Clock size={24} className="text-yellow-600" />
            Sales Awaiting Approval
          </h2>

          <div className="space-y-4">
            {sales.length === 0 ? (
              <div className="text-center py-8 text-gray-400 italic">
                No pending sales for warehouse approval
              </div>
            ) : (
              sales.map((sale) => {
                const warehouseApproval = sale.sale_approvals.find(
                  approval => approval.approver_type === 'warehouse'
                );

                return (
                  <div
                    key={sale.id}
                    className={`p-4 rounded-xl border ${
                      warehouseApproval?.approval_status === 'approved'
                        ? 'border-green-200 bg-green-50'
                        : warehouseApproval?.approval_status === 'rejected'
                        ? 'border-red-200 bg-red-50'
                        : 'border-gray-200 bg-gray-50'
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <div>
                        <div className="font-bold text-slate-900">{sale.receipt_number || `Sale #${sale.id.slice(0, 8)}`}</div>
                        <div className="text-sm text-slate-500">
                          {new Date(sale.created_at).toLocaleDateString()} •{' '}
                          {sale.customer?.name || 'Cash Sale'}
                        </div>

                        {/* Show items in the sale */}
                        <div className="mt-2 text-xs text-slate-600">
                          <div className="font-medium">Items:</div>
                          {sale.sale_items.slice(0, 3).map((item, idx) => (
                            <div key={idx} className="ml-2">
                              • {item.product?.name || 'Unknown Product'} x{item.quantity}
                            </div>
                          ))}
                          {sale.sale_items.length > 3 && (
                            <div className="ml-2 text-slate-500">
                              +{sale.sale_items.length - 3} more items...
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-black text-lg text-slate-900">
                          Rs {(sale.final_amount || 0).toFixed(2)}
                        </div>
                        {warehouseApproval?.approval_status === 'approved' ? (
                          <div className="text-xs text-green-600 font-bold uppercase">
                            Approved
                          </div>
                        ) : warehouseApproval?.approval_status === 'rejected' ? (
                          <div className="text-xs text-red-600 font-bold uppercase">
                            Rejected
                          </div>
                        ) : (
                          <div className="text-xs text-yellow-600 font-bold uppercase">
                            Awaiting Approval
                          </div>
                        )}
                      </div>
                    </div>

                    {!warehouseApproval && (
                      <div className="flex gap-2 mt-3">
                        <button
                          onClick={() => handleApproveSale(sale.id)}
                          className="flex-1 bg-green-600 hover:bg-green-700 text-white py-2 px-4 rounded-lg font-bold text-sm transition-colors flex items-center justify-center gap-2"
                        >
                          <CheckCircle2 size={16} />
                          Approve Items
                        </button>
                        <button
                          onClick={() => handleRejectSale(sale.id)}
                          className="flex-1 bg-red-600 hover:bg-red-700 text-white py-2 px-4 rounded-lg font-bold text-sm transition-colors flex items-center justify-center gap-2"
                        >
                          <XCircle size={16} />
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Sales Overview */}
        <div className="lg:col-span-5 bg-slate-900 text-white rounded-3xl p-8 shadow-xl flex flex-col justify-between relative overflow-hidden">
          {/* Decorative Circle */}
          <div className="absolute -top-20 -right-20 w-64 h-64 bg-slate-800 rounded-full blur-3xl opacity-50 pointer-events-none"></div>

          <div>
            <div className="flex items-center gap-3 mb-6">
              <Warehouse className="text-blue-400" size={28} />
              <h2 className="text-2xl font-black uppercase tracking-tight">
                Sales Summary
              </h2>
            </div>

            <div className="space-y-4">
              <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700">
                <div className="flex justify-between items-center">
                  <div className="text-slate-300">Pending Approvals</div>
                  <div className="font-black text-yellow-400 text-xl">{pendingSales}</div>
                </div>
              </div>

              <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700">
                <div className="flex justify-between items-center">
                  <div className="text-slate-300">Approved Today</div>
                  <div className="font-black text-green-400 text-xl">{approvedSales}</div>
                </div>
              </div>

              <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700">
                <div className="flex justify-between items-center">
                  <div className="text-slate-300">Total Value</div>
                  <div className="font-black text-blue-400 text-xl">
                    Rs {totalSalesValue.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-800">
            <Link
              href="/warehouse-sales"
              className="flex items-center justify-between text-sm font-bold uppercase hover:text-blue-400 transition-colors"
            >
              <span>View All Sales</span>
              <ArrowRight size={18} />
            </Link>
          </div>
        </div>
      </div>

      {/* Quick Links */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Link
          href="/warehouse-sales"
          className="bg-white p-8 rounded-3xl shadow-sm border-2 border-slate-100 hover:border-blue-500 hover:shadow-md transition-all group"
        >
          <div className="h-12 w-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mb-4 group-hover:bg-blue-600 group-hover:text-white transition-colors">
            <PackageCheck size={24} strokeWidth={3} />
          </div>
          <h3 className="font-black text-xl text-slate-900 uppercase mb-2">
            Sales Approvals
          </h3>
          <p className="text-slate-500 font-medium text-sm">
            Review and approve sales transactions.
          </p>
        </Link>

        <Link
          href="/warehouse-sales"
          className="bg-white p-8 rounded-3xl shadow-sm border-2 border-slate-100 hover:border-green-500 hover:shadow-md transition-all group"
        >
          <div className="h-12 w-12 bg-green-50 text-green-600 rounded-2xl flex items-center justify-center mb-4 group-hover:bg-green-600 group-hover:text-white transition-colors">
            <Package size={24} strokeWidth={3} />
          </div>
          <h3 className="font-black text-xl text-slate-900 uppercase mb-2">
            All Sales
          </h3>
          <p className="text-slate-500 font-medium text-sm">
            View all sales records and approval history.
          </p>
        </Link>

        <Link
          href="/warehouse-inventory"
          className="bg-white p-8 rounded-3xl shadow-sm border-2 border-slate-100 hover:border-purple-500 hover:shadow-md transition-all group"
        >
          <div className="h-12 w-12 bg-purple-50 text-purple-600 rounded-2xl flex items-center justify-center mb-4 group-hover:bg-purple-600 group-hover:text-white transition-colors">
            <Package size={24} strokeWidth={3} />
          </div>
          <h3 className="font-black text-xl text-slate-900 uppercase mb-2">
            Inventory
          </h3>
          <p className="text-slate-500 font-medium text-sm">
            View and manage warehouse inventory.
          </p>
        </Link>

        <Link
          href="/warehouse-inventory/add"
          className="bg-white p-8 rounded-3xl shadow-sm border-2 border-slate-100 hover:border-orange-500 hover:shadow-md transition-all group"
        >
          <div className="h-12 w-12 bg-orange-50 text-orange-600 rounded-2xl flex items-center justify-center mb-4 group-hover:bg-orange-600 group-hover:text-white transition-colors">
            <Package size={24} strokeWidth={3} />
          </div>
          <h3 className="font-black text-xl text-slate-900 uppercase mb-2">
            Add Inventory
          </h3>
          <p className="text-slate-500 font-medium text-sm">
            Add new products to warehouse inventory.
          </p>
        </Link>
      </div>
    </div>
  );
}