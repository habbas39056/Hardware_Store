'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter, useParams } from 'next/navigation';
import { DollarSign, User, Calendar, FileText, CheckCircle2, XCircle, Clock, Package, Printer } from 'lucide-react';
import { Sale, SaleItem, SaleApproval, Profile, Product } from '@/types/supabase';
import { approveSaleByWarehouse, rejectSaleByWarehouse } from '@/app/actions/approval-actions';

// Define types for the data we'll fetch
interface SaleWithDetails extends Sale {
  customer: { name: string; phone?: string } | null;
  sale_items: (SaleItem & { product: Product | null })[];
  sale_approvals: SaleApproval[];
  cash_amount?: number;
  bank_amount?: number;
}

export default function WarehouseSaleDetail() {
  const params = useParams();
  const saleId = params.id as string;
  const [sale, setSale] = useState<SaleWithDetails | null>(null);
  const [userProfile, setUserProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    const fetchSaleData = async () => {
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

        // Fetch sale with related data - warehouse users with no assigned store can access sales from any store
        let query = supabase.from('sales').select(`
          *,
          customer:customers (name, phone),
          sale_items (*, product:products (*)),
          sale_approvals (*)
        `);

        if (profile.role === 'warehouse' && !profile.store_id) {
          // Warehouse users with no assigned store can access sales from any store
          query = query.eq('id', saleId);
        } else {
          // Warehouse users with assigned store or other roles access only their assigned store
          query = query.eq('id', saleId).eq('store_id', profile.store_id);
        }

        const { data: saleData, error: saleError } = await query.single();

        if (saleError) {
          throw new Error('Failed to fetch sale data');
        }

        if (!saleData) {
          setError('Sale not found');
          return;
        }

        setSale(saleData as SaleWithDetails);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'An error occurred');
        console.error('Sale detail error:', err);
      } finally {
        setLoading(false);
      }
    };

    if (saleId) {
      fetchSaleData();
    }
  }, [saleId, router, supabase]);

  const handleApproveItems = async () => {
    if (!sale || !userProfile || isProcessing) return;

    setIsProcessing(true);
    try {
      const result = await approveSaleByWarehouse(sale.id, userProfile.id);

      if (!result.success) {
        throw new Error(result.error || 'Failed to approve items');
      }

      // Refresh the sale data
      const { data: updatedSale, error: saleError } = await supabase
        .from('sales')
        .select(`
          *,
          customer:customers (name, phone),
          sale_items (*, product:products (*)),
          sale_approvals (*)
        `)
        .eq('id', sale.id)
        .single();

      if (saleError) throw new Error(saleError.message);

      setSale(updatedSale as SaleWithDetails);

      alert('Items approved successfully!');
    } catch (err) {
      console.error('Approval error:', err);
      alert('Failed to approve items: ' + (err instanceof Error ? err.message : 'Unknown error'));
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRejectItems = async () => {
    if (!sale || !userProfile || isProcessing) return;

    setIsProcessing(true);
    try {
      const result = await rejectSaleByWarehouse(sale.id, userProfile.id);

      if (!result.success) {
        throw new Error(result.error || 'Failed to reject items');
      }

      // Refresh the sale data
      const { data: updatedSale, error: saleError } = await supabase
        .from('sales')
        .select(`
          *,
          customer:customers (name, phone),
          sale_items (*, product:products (*)),
          sale_approvals (*)
        `)
        .eq('id', sale.id)
        .single();

      if (saleError) throw new Error(saleError.message);

      setSale(updatedSale as SaleWithDetails);

      alert('Items rejected successfully!');
    } catch (err) {
      console.error('Rejection error:', err);
      alert('Failed to reject items: ' + (err instanceof Error ? err.message : 'Unknown error'));
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePrintReceipt = () => {
    window.open(`/warehouse-sales/print/${params.id}`, '_blank');
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-slate-500">Loading sale details...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8 max-w-4xl mx-auto">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
          <div className="text-red-600 text-lg font-semibold">Error Loading Sale</div>
          <p className="text-red-500 mt-2">{error}</p>
          <button
            onClick={() => router.back()}
            className="mt-4 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  if (!sale) {
    return (
      <div className="p-8 max-w-4xl mx-auto">
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 text-center">
          <div className="text-yellow-600 text-lg font-semibold">Sale Not Found</div>
          <p className="text-yellow-500 mt-2">The requested sale could not be found.</p>
          <button
            onClick={() => router.back()}
            className="mt-4 px-4 py-2 bg-yellow-600 text-white rounded hover:bg-yellow-700"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  // Determine warehouse approval status
  const warehouseApproval = sale.sale_approvals.find(
    approval => approval.approver_type === 'warehouse'
  );

  let warehouseStatus = 'Unknown';
  let warehouseStatusColor = 'bg-gray-200 text-gray-700';

  if (warehouseApproval) {
    if (warehouseApproval.approval_status === 'approved') {
      warehouseStatus = 'Approved';
      warehouseStatusColor = 'bg-green-100 text-green-800';
    } else if (warehouseApproval.approval_status === 'rejected') {
      warehouseStatus = 'Rejected';
      warehouseStatusColor = 'bg-red-100 text-red-800';
    } else {
      warehouseStatus = 'Pending';
      warehouseStatusColor = 'bg-yellow-100 text-yellow-800';
    }
  } else if (sale.warehouse_approved) {
    warehouseStatus = 'Approved';
    warehouseStatusColor = 'bg-green-100 text-green-800';
  } else {
    warehouseStatus = 'Awaiting Approval';
    warehouseStatusColor = 'bg-yellow-100 text-yellow-800';
  }

  return (
    <div className="p-8 max-w-4xl mx-auto min-h-screen bg-gray-50">
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden mb-6">
        {/* Print styles for receipt */}
        <style jsx>{`
          @media print {
            body { margin: 0; }
            .no-print { display: none !important; }
            aside, nav, .sidebar, .navigation, [class*="sidebar"], [class*="nav"], [class*="navigation"] { display: none !important; }
            .receipt-container { width: 100%; max-width: 100%; box-shadow: none; margin: 0; padding: 1rem; }
          }
        `}</style>

        {/* Header */}
        <div className="bg-slate-900 text-white p-6">
          <div className="flex justify-between items-start">
            <div>
              <h1 className="text-2xl font-black uppercase tracking-tight">Sale Detail</h1>
              <p className="text-slate-300 mt-1">Warehouse Item Verification</p>
            </div>
            <div className="text-right">
              <div className="text-sm text-slate-300">Receipt #</div>
              <div className="text-xl font-black">{sale.receipt_number || sale.id.substring(0, 8)}</div>
            </div>
          </div>
        </div>

        {/* Sale Info */}
        <div className="p-6 border-b border-gray-100">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h3 className="font-bold text-slate-900 mb-3 flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                Transaction Info
              </h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">Date:</span>
                  <span className="font-medium">{new Date(sale.created_at).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Warehouse Status:</span>
                  <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${warehouseStatusColor}`}>
                    {warehouseStatus}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Cashier Status:</span>
                  <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                    sale.cashier_approved ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'
                  }`}>
                    {sale.cashier_approved ? 'Paid & Approved' : 'Pending'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Overall Status:</span>
                  <span className="font-medium">{sale.sale_status || 'pending'}</span>
                </div>
                {sale.is_credit_sale && (
                  <div className="flex justify-between">
                    <span className="text-slate-600">Type:</span>
                    <span className="font-medium text-blue-600">Credit Sale</span>
                  </div>
                )}
              </div>
            </div>

            <div>
              <h3 className="font-bold text-slate-900 mb-3 flex items-center gap-2">
                <User className="w-4 h-4" />
                Customer Info
              </h3>
              <div className="space-y-2 text-sm">
                <div>
                  <span className="text-slate-600">Name:</span>
                  <div className="font-medium">
                    {sale.customer?.name || (sale.is_credit_sale ? sale.credit_customer_name : 'Cash Customer')}
                  </div>
                </div>
                {sale.customer?.phone && (
                  <div>
                    <span className="text-slate-600">Phone:</span>
                    <div className="font-medium">{sale.customer.phone}</div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Items */}
        <div className="p-6 border-b border-gray-100">
          <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
            <Package className="w-4 h-4" />
            Items
          </h3>

          <div className="space-y-3">
            {sale.sale_items.map((item, index) => (
              <div key={index} className="flex justify-between items-center py-2 border-b border-gray-50 last:border-b-0">
                <div className="flex-1">
                  <div className="font-medium text-slate-900">
                    {item.product?.name || item.product_id}
                  </div>
                  <div className="text-sm text-slate-600">
                    SKU: {item.product?.sku || 'N/A'} • Qty: {item.quantity} × Rs {item.unit_price.toFixed(2)}
                  </div>
                </div>
                <div className="text-right font-semibold text-slate-900">
                  Rs {(item.quantity * item.unit_price).toFixed(2)}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Totals */}
        <div className="p-6 border-b border-gray-100">
          <div className="space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-600">Subtotal:</span>
              <span className="font-medium">Rs {sale.total_amount.toFixed(2)}</span>
            </div>
            {sale.discount && sale.discount > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-600">Discount:</span>
                <span className="font-medium text-red-600">-Rs {sale.discount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-bold text-slate-900 pt-2 border-t border-gray-200">
              <span>Total:</span>
              <span>Rs {(sale.final_amount || sale.total_amount - (sale.discount || 0)).toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* Payment Info */}
        <div className="p-6">
          <h3 className="font-bold text-slate-900 mb-3 flex items-center gap-2">
            <DollarSign className="w-4 h-4" />
            Payment Information
          </h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-600">Payment Type:</span>
              <span className="font-medium">
                {sale.payment_type === 'split' ? 'SPLIT PAYMENT' : (sale.payment_type || 'Cash').toUpperCase()}
              </span>
            </div>
            {sale.payment_type === 'split' ? (
              <>
                <div className="flex justify-between">
                  <span className="text-slate-600 pl-4">Cash Part:</span>
                  <span className="font-medium">Rs {(sale.cash_amount || 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600 pl-4">Bank Part:</span>
                  <span className="font-medium">Rs {(sale.bank_amount || 0).toFixed(2)}</span>
                </div>
              </>
            ) : (
              <div className="flex justify-between">
                <span className="text-slate-600">Amount Paid:</span>
                <span className="font-medium">
                  Rs {(sale.cash_amount || sale.bank_amount || (sale.amount_paid || (sale.final_amount || sale.total_amount - (sale.discount || 0)))).toFixed(2)}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <div className="flex flex-wrap gap-4">
          {!warehouseApproval && (
            <>
              <button
                onClick={handleApproveItems}
                disabled={isProcessing}
                className="flex items-center gap-2 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <CheckCircle2 size={18} />
                {isProcessing ? 'Processing...' : 'Approve Items'}
              </button>

              <button
                onClick={handleRejectItems}
                disabled={isProcessing}
                className="flex items-center gap-2 px-6 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <XCircle size={18} />
                {isProcessing ? 'Processing...' : 'Reject Items'}
              </button>
            </>
          )}

          <button
            onClick={handlePrintReceipt}
            className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
          >
            <Printer size={18} />
            Print Receipt
          </button>

          <button
            onClick={() => router.back()}
            className="px-6 py-3 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors font-medium"
          >
            Go Back
          </button>
        </div>
      </div>
    </div>
  );
}