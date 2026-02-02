import Link from "next/link";
import { getPOsWithImageRefs } from "@/app/actions/po-actions"; // Ensure this path matches your project

import Image from "next/image";
import { PlusCircle, Package, AlertCircle } from "lucide-react";

export default async function StorePOListPage() {
  // 1. Fetch Data
  const { purchaseOrders, error } = await getPOsWithImageRefs();

  if (error) {
    return (
      <div className="p-6 text-red-600 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2">
        <AlertCircle size={20} />
        <p>Error loading orders: {error}</p>
      </div>
    );
  }

  const pos = purchaseOrders || [];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Purchase Orders</h1>
          <p className="text-gray-500 text-sm mt-1">
            Manage your inventory requests
          </p>
        </div>
        <Link
          href="/pos/create" // CORRECTED: Removed (store)
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors shadow-sm"
        >
          <PlusCircle size={18} />
          <span>New Request</span>
        </Link>
      </div>

      {/* List / Table */}
      <div className="bg-white rounded-xl border shadow-sm overflow-hidden">
        {pos.length === 0 ? (
          <div className="text-center py-16 px-4">
            <div className="bg-gray-50 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
              <Package className="text-gray-400 w-8 h-8" />
            </div>
            <h3 className="text-lg font-medium text-gray-900">No orders yet</h3>
            <p className="text-gray-500 mb-6">
              Create your first purchase order to restock inventory.
            </p>
            <Link
              href="/pos/create" // CORRECTED: Removed (store)
              className="text-blue-600 font-medium hover:underline"
            >
              Create Order &rarr;
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-gray-600 font-medium border-b uppercase text-xs">
                <tr>
                  <th className="px-6 py-4">PO Details</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Priority</th>
                  <th className="px-6 py-4 text-center">Items</th>
                  <th className="px-6 py-4 text-center">Date</th>
                  <th className="px-6 py-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {pos.map((po: any) => (
                  <tr
                    key={po.id}
                    className="hover:bg-gray-50 transition-colors"
                  >
                    {/* ID & Note */}
                    <td className="px-6 py-4">
                      <div className="font-medium text-gray-900">
                        PO {po.po_number || `#${po.id.slice(0, 8)}`}
                      </div>
                      {po.admin_note && (
                        <div className="text-xs text-blue-600 mt-1 flex items-center gap-1">
                          <AlertCircle size={12} /> Admin Replied
                        </div>
                      )}
                    </td>

                    {/* Status Badge */}
                    <td className="px-6 py-4">
                      <StatusBadge status={po.status} />
                    </td>

                    {/* Priority Badge */}
                    <td className="px-6 py-4">
                      <PriorityBadge priority={po.priority} />
                    </td>

                    {/* Item Preview (Images) */}
                    <td className="px-6 py-4">
                      <div className="flex justify-center -space-x-2">
                        {po.purchase_order_items
                          .slice(0, 3)
                          .map((item: any, i: number) => (
                            <div
                              key={i}
                              className="relative w-8 h-8 rounded-full border-2 border-white bg-gray-100 overflow-hidden"
                              title={item.product_name}
                            >
                              {item.image_url ? (
                                <Image
                                  src={item.image_url}
                                  alt="img"
                                  fill
                                  className="object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-[8px] text-gray-400">
                                  IMG
                                </div>
                              )}
                            </div>
                          ))}
                        {po.purchase_order_items.length > 3 && (
                          <div className="w-8 h-8 rounded-full border-2 border-white bg-gray-100 flex items-center justify-center text-xs text-gray-500 font-medium">
                            +{po.purchase_order_items.length - 3}
                          </div>
                        )}
                      </div>
                      <div className="text-center text-xs text-gray-500 mt-1">
                        {po.purchase_order_items.reduce(
                          (acc: number, item: any) => acc + item.requested_qty,
                          0
                        )}{" "}
                        Units
                      </div>
                    </td>

                    {/* Date */}
                    <td className="px-6 py-4 text-center text-gray-500">
                      {new Date(po.created_at).toLocaleDateString()}
                    </td>

                    {/* Action Button */}
                    <td className="px-6 py-4 text-right">
                      <Link
                        href={`/pos/${po.id}`} // CORRECTED: Removed (store)
                        className="text-blue-600 font-medium hover:text-blue-800 text-xs bg-blue-50 px-3 py-1.5 rounded-full"
                      >
                        View Details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: any = {
    pending: "bg-yellow-100 text-yellow-800",
    admin_reviewed: "bg-blue-100 text-blue-800",
    store_accepted: "bg-purple-100 text-purple-800",
    completed: "bg-green-100 text-green-800",
    rejected: "bg-red-100 text-red-800",
  };
  return (
    <span
      className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
        styles[status] || "bg-gray-100"
      }`}
    >
      {status.replace("_", " ").toUpperCase()}
    </span>
  );
}

function PriorityBadge({ priority }: { priority: string }) {
  const styles: any = {
    high: "bg-red-100 text-red-800",
    low: "bg-green-100 text-green-800",
  };
  return (
    <span
      className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
        styles[priority] || "bg-gray-100"
      }`}
    >
      {priority.toUpperCase()} PRIORITY
    </span>
  );
}
