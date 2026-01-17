'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Search, Package, PackageCheck, Clock, CheckCircle2, XCircle, Eye } from 'lucide-react';
import { Sale, SaleApproval, Profile } from '@/types/supabase';
import { approveSaleByWarehouse, rejectSaleByWarehouse } from '@/app/actions/approval-actions';

// Define types for the data we'll fetch
interface SaleWithDetails extends Sale {
  customer: { name: string } | null;
  sale_approvals: SaleApproval[];
}

export default function WarehouseSales() {
  const [userProfile, setUserProfile] = useState<Profile | null>(null);
  const [sales, setSales] = useState<SaleWithDetails[]>([]);
  const [filteredSales, setFilteredSales] = useState<SaleWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    const fetchSalesData = async () => {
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

        // Fetch sales - warehouse users with no assigned store can access all stores
        let query = supabase.from('sales').select(`
          *,
          customer:customers (name),
          sale_approvals (*)
        `);

        if (profile.role === 'warehouse' && !profile.store_id) {
          // Warehouse users with no assigned store can access all sales
          query = query.order('created_at', { ascending: false });
        } else {
          // Warehouse users with assigned store or other roles access only their assigned store
          query = query.eq('store_id', profile.store_id).order('created_at', { ascending: false });
        }

        const { data: salesData, error: salesError } = await query;

        if (salesError) {
          throw new Error('Failed to fetch sales data');
        }

        setSales(salesData || []);
        setFilteredSales(salesData || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'An error occurred');
        console.error('Warehouse sales error:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchSalesData();
  }, [router, supabase]);

  useEffect(() => {
    let filtered = sales;

    // Apply search filter
    if (searchTerm) {
      filtered = filtered.filter(sale =>
        sale.receipt_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        sale.customer?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        sale.id.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Apply date filter
    if (dateFilter) {
      filtered = filtered.filter(sale =>
        new Date(sale.created_at).toDateString() === new Date(dateFilter).toDateString()
      );
    }

    // Apply status filter
    if (statusFilter !== 'all') {
      filtered = filtered.filter(sale => {
        if (statusFilter === 'pending') {
          return !sale.warehouse_approved && sale.sale_status !== 'completed';
        } else if (statusFilter === 'approved') {
          return sale.warehouse_approved ||
            sale.sale_approvals.some(approval =>
              approval.approver_type === 'warehouse' && approval.approval_status === 'approved'
            );
        } else if (statusFilter === 'rejected') {
          return sale.sale_approvals.some(approval =>
            approval.approver_type === 'warehouse' && approval.approval_status === 'rejected'
          );
        }
        return true;
      });
    }

    setFilteredSales(filtered);
  }, [sales, searchTerm, dateFilter, statusFilter]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-slate-500">Loading sales data...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8 max-w-6xl mx-auto">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
          <div className="text-red-600 text-lg font-semibold">Error Loading Sales</div>
          <p className="text-red-500 mt-2">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!userProfile) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="text-center p-10 bg-white border-2 border-red-100 rounded-3xl shadow-xl">
          <XCircle className="h-16 w-16 text-red-500 mx-auto mb-4" />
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
    <div className="p-8 max-w-6xl mx-auto min-h-screen bg-gray-50">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-4xl font-black text-slate-900 uppercase tracking-tight mb-2">
          Sales Records
        </h1>
        <p className="text-slate-600">Manage and review all sales transactions</p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl p-6 mb-8 shadow-sm border border-gray-100">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Search</label>
            <div className="relative">
              <input
                type="text"
                placeholder="Receipt #, Customer..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
              <Search className="absolute left-3 top-2.5 h-5 w-5 text-gray-400" />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Date</label>
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Status</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending Approval</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>

          <div className="flex items-end">
            <button
              onClick={() => {
                setSearchTerm('');
                setDateFilter('');
                setStatusFilter('all');
              }}
              className="w-full px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
            >
              Clear Filters
            </button>
          </div>
        </div>
      </div>

      {/* Sales Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left py-4 px-6 font-bold text-slate-700 uppercase text-sm tracking-wide">Receipt #</th>
                <th className="text-left py-4 px-6 font-bold text-slate-700 uppercase text-sm tracking-wide">Customer</th>
                <th className="text-left py-4 px-6 font-bold text-slate-700 uppercase text-sm tracking-wide">Amount</th>
                <th className="text-left py-4 px-6 font-bold text-slate-700 uppercase text-sm tracking-wide">Date</th>
                <th className="text-left py-4 px-6 font-bold text-slate-700 uppercase text-sm tracking-wide">Warehouse Status</th>
                <th className="text-left py-4 px-6 font-bold text-slate-700 uppercase text-sm tracking-wide">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredSales.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 px-6 text-slate-500">
                    {loading ? 'Loading sales...' : 'No sales found matching your filters.'}
                  </td>
                </tr>
              ) : (
                filteredSales.map((sale) => {
                  const warehouseApproval = sale.sale_approvals.find(
                    approval => approval.approver_type === 'warehouse'
                  );

                  let statusDisplay = 'Unknown';
                  let statusColor = 'bg-gray-200 text-gray-700';

                  if (warehouseApproval) {
                    if (warehouseApproval.approval_status === 'approved') {
                      statusDisplay = 'Approved';
                      statusColor = 'bg-green-100 text-green-800';
                    } else if (warehouseApproval.approval_status === 'rejected') {
                      statusDisplay = 'Rejected';
                      statusColor = 'bg-red-100 text-red-800';
                    } else {
                      statusDisplay = 'Pending';
                      statusColor = 'bg-yellow-100 text-yellow-800';
                    }
                  } else if (sale.warehouse_approved) {
                    statusDisplay = 'Approved';
                    statusColor = 'bg-green-100 text-green-800';
                  } else {
                    statusDisplay = 'Awaiting Approval';
                    statusColor = 'bg-yellow-100 text-yellow-800';
                  }

                  return (
                    <tr key={sale.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-4 px-6 font-medium text-slate-900">
                        {sale.receipt_number || `#${sale.id.slice(0, 8)}`}
                      </td>
                      <td className="py-4 px-6 text-slate-600">
                        {sale.customer?.name || 'Cash Sale'}
                      </td>
                      <td className="py-4 px-6 font-semibold text-slate-900">
                        Rs {(sale.final_amount || 0).toFixed(2)}
                      </td>
                      <td className="py-4 px-6 text-slate-600">
                        {new Date(sale.created_at).toLocaleDateString()}
                      </td>
                      <td className="py-4 px-6">
                        <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${statusColor}`}>
                          {statusDisplay}
                        </span>
                      </td>
                      <td className="py-4 px-6">
                        <div className="flex gap-2">
                          <Link
                            href={`/warehouse-sales/view/${sale.id}`}
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="View Details"
                          >
                            <Eye size={18} />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-600">Total Sales</p>
              <p className="text-2xl font-bold text-slate-900">{filteredSales.length}</p>
            </div>
            <Package className="h-8 w-8 text-blue-500" />
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-600">Total Amount</p>
              <p className="text-2xl font-bold text-slate-900">
                Rs {filteredSales.reduce((sum, sale) => sum + (sale.final_amount || 0), 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
              </p>
            </div>
            <PackageCheck className="h-8 w-8 text-green-500" />
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-600">Pending Approval</p>
              <p className="text-2xl font-bold text-slate-900">
                {filteredSales.filter(sale =>
                  !sale.warehouse_approved &&
                  !sale.sale_approvals.some(approval =>
                    approval.approver_type === 'warehouse' && approval.approval_status === 'approved'
                  )
                ).length}
              </p>
            </div>
            <Clock className="h-8 w-8 text-yellow-500" />
          </div>
        </div>
      </div>
    </div>
  );
}