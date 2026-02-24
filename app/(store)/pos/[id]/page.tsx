import { createClient } from "@/lib/supabase/server";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  Calendar,
  Package,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import DownloadReceiptButton from "@/components/DownloadReceiptButton";

export default async function StorePOViewPage({
  params,
}: {
  params: Promise<{ id: string }>; // UPDATED: Promise type for Next.js 15
}) {
  const supabase = await createClient();
  const { id } = await params; // UPDATED: Await params

  // 1. Auth Check
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("store_id")
    .eq("id", user.id)
    .single();

  if (!profile?.store_id) redirect("/");

  // 2. Fetch PO Data (Securely filtered by store_id)
  const { data: po, error } = await supabase
    .from("purchase_orders")
    .select(
      `
      *,
      po_number,
      priority,
      purchase_order_items (
        id,
        requested_qty,
        approved_qty,
        received_qty,
        products ( name, image_url, sku )
      )
    `
    )
    .eq("id", id)
    .eq("store_id", profile.store_id) // Security check
    .single();

  if (error || !po) {
    return notFound();
  }

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-8">
      {/* Navigation & Title */}
      <div>
        <Link
          href="/pos" // CORRECTED: Removed (store)
          className="text-gray-500 hover:text-gray-900 flex items-center gap-2 mb-4 text-sm font-medium transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Orders
        </Link>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              Order {po.po_number || `#${po.id.slice(0, 8)}`}
            </h1>
            <div className="flex flex-wrap items-center gap-3 mt-2 text-gray-500 text-sm">
              <span className="flex items-center gap-1">
                <Calendar className="w-4 h-4" />
                {new Date(po.created_at).toLocaleDateString()}
              </span>
              <span>•</span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wide
                ${
                  po.status === "pending"
                    ? "bg-yellow-100 text-yellow-800"
                    : po.status === "admin_reviewed"
                    ? "bg-blue-100 text-blue-800"
                    : po.status === "completed"
                    ? "bg-green-100 text-green-800"
                    : "bg-gray-100"
                }`}
              >
                {po.status.replace("_", " ")}
              </span>
              <span>•</span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wide
                ${
                  po.priority === "high"
                    ? "bg-red-100 text-red-800"
                    : "bg-green-100 text-green-800"
                }`}
              >
                {po.priority.toUpperCase()} PRIORITY
              </span>
            </div>
          </div>

          <div className="flex justify-end">
            <DownloadReceiptButton id={po.id} type="po">
              <button className="px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg text-gray-700 font-medium flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
                Download Receipt
              </button>
            </DownloadReceiptButton>
          </div>
        </div>
      </div>

      {/* Admin Note Banner */}
      {po.admin_note && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex gap-4 shadow-sm">
          <div className="bg-blue-100 p-2 rounded-full h-fit">
            <AlertCircle className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <h3 className="font-semibold text-blue-900 text-sm uppercase tracking-wide">
              Admin Response
            </h3>
            <p className="text-blue-800 mt-1 text-sm leading-relaxed">
              {po.admin_note}
            </p>
          </div>
        </div>
      )}

      {/* Items Table */}
      <div className="bg-white rounded-xl border shadow-sm overflow-hidden">
        <div className="p-4 bg-gray-50 border-b flex justify-between items-center">
          <h2 className="font-semibold text-gray-900">Order Items</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-white text-gray-500 border-b">
              <tr>
                <th className="px-6 py-4 font-medium">Product</th>
                <th className="px-6 py-4 font-medium text-center">Requested</th>
                <th className="px-6 py-4 font-medium text-center">Approved</th>
                <th className="px-6 py-4 font-medium text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {po.purchase_order_items.map((item: any) => {
                const isModified = item.approved_qty !== item.requested_qty;
                const isRejected = item.approved_qty === 0;

                return (
                  <tr
                    key={item.id}
                    className="hover:bg-gray-50 transition-colors"
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-4">
                        <div className="relative w-12 h-12 rounded-lg border bg-gray-50 overflow-hidden shrink-0">
                          {item.products?.image_url ? (
                            <Image
                              src={item.products.image_url}
                              alt="img"
                              fill
                              className="object-cover"
                            />
                          ) : (
                            <Package className="w-6 h-6 m-auto text-gray-300" />
                          )}
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">
                            {item.products?.name || "Unknown Product"}
                          </p>
                          <p className="text-gray-400 text-xs">
                            {item.products?.sku}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-center text-gray-500 font-medium">
                      {item.requested_qty}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span
                        className={`font-bold ${
                          isModified ? "text-orange-600" : "text-gray-900"
                        }`}
                      >
                        {item.approved_qty ?? "-"}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      {isRejected ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                          Rejected
                        </span>
                      ) : isModified ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-800">
                          Modified
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                          <CheckCircle2 className="w-3 h-3" /> Approved
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
