import { createClient } from "@/lib/supabase/server";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import POReviewForm from "./review-form";
import {
  ArrowLeft,
  FileText,
  Calendar,
  User,
  Store,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
} from "lucide-react";
import DownloadReceiptButton from "@/components/DownloadReceiptButton";

export default async function POReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const supabase = await createClient();

  // Verify Admin Access
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Await params
  const { id } = await params;

  const { data: po, error } = await supabase
    .from("purchase_orders")
    .select(
      `
      *,
      po_number,
      priority,
      purchase_order_items (
        id,
        po_id,
        product_id,
        product_name,
        requested_qty,
        approved_qty,
        received_qty,
        vendor_price,
        products ( name, image_url, sku, current_stock )
      ),
      profiles:created_by ( full_name )
    `
    )
    .eq("id", id)
    .single();

  if (error || !po) {
    return notFound();
  }

  // Helper: Status Styles
  const getStatusDisplay = (status: string) => {
    switch (status) {
      case "pending":
        return {
          text: "PENDING REVIEW",
          bg: "bg-amber-100",
          textCol: "text-amber-800",
          border: "border-amber-200",
          icon: <Clock size={18} strokeWidth={3} />,
        };
      case "admin_reviewed":
        return {
          text: "REVIEWED",
          bg: "bg-blue-100",
          textCol: "text-blue-800",
          border: "border-blue-200",
          icon: <CheckCircle2 size={18} strokeWidth={3} />,
        };
      case "rejected":
        return {
          text: "REJECTED",
          bg: "bg-red-100",
          textCol: "text-red-800",
          border: "border-red-200",
          icon: <XCircle size={18} strokeWidth={3} />,
        };
      default:
        return {
          text: status.toUpperCase(),
          bg: "bg-gray-100",
          textCol: "text-gray-800",
          border: "border-gray-200",
          icon: <AlertCircle size={18} strokeWidth={3} />,
        };
    }
  };

  const statusStyle = getStatusDisplay(po.status);

  return (
    <div className="min-h-screen bg-gray-50 p-8 pb-20">
      <div className="max-w-5xl mx-auto">
        {/* Navigation */}
        <div className="mb-8">
          <Link
            href="/admin-pos"
            className="inline-flex items-center gap-2 text-slate-500 hover:text-black font-bold uppercase tracking-wide transition-colors"
          >
            <ArrowLeft size={20} strokeWidth={3} />
            Back to List
          </Link>
        </div>

        {/* Header Card */}
        <div className="bg-white rounded-3xl p-8 border-2 border-slate-200 shadow-sm mb-8">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            {/* Title & ID */}
            <div>
              <div className="flex items-center gap-3 mb-2">
                <FileText
                  className="text-blue-600"
                  size={32}
                  strokeWidth={2.5}
                />
                <h1 className="text-4xl font-black text-slate-900 uppercase tracking-tighter">
                  Review Order
                </h1>
              </div>
              <p className="text-slate-400 font-bold font-mono text-sm uppercase tracking-wider ml-1">
                PO: {po.po_number || po.id}
              </p>
            </div>

            {/* Download Button and Status Badge */}
            <div className="flex flex-col sm:flex-row gap-3">
              <DownloadReceiptButton id={po.id} type="po">
                <div className="px-5 py-3 rounded-xl border-2 bg-white hover:bg-gray-50 text-slate-900 font-black uppercase tracking-wide cursor-pointer">
                  <span className="flex items-center gap-3">
                    <FileText size={18} strokeWidth={2.5} />
                    Download Receipt
                  </span>
                </div>
              </DownloadReceiptButton>

              <div
                className={`px-5 py-3 rounded-xl border-2 flex items-center gap-3 font-black uppercase tracking-wide ${statusStyle.bg} ${statusStyle.textCol} ${statusStyle.border}`}
              >
                {statusStyle.icon}
                {statusStyle.text}
              </div>
            </div>
          </div>

          {/* Context Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8 pt-8 border-t-2 border-slate-100">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 bg-slate-50 rounded-xl flex items-center justify-center text-slate-400 border border-slate-200">
                <User size={20} strokeWidth={2.5} />
              </div>
              <div>
                <p className="text-xs font-black text-slate-400 uppercase tracking-wider">
                  Created By
                </p>
                <p className="font-bold text-slate-900">
                  {po.profiles?.full_name || "Unknown User"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="h-12 w-12 bg-slate-50 rounded-xl flex items-center justify-center text-slate-400 border border-slate-200">
                <Calendar size={20} strokeWidth={2.5} />
              </div>
              <div>
                <p className="text-xs font-black text-slate-400 uppercase tracking-wider">
                  Date Requested
                </p>
                <p className="font-bold text-slate-900">
                  {new Date(po.created_at).toLocaleDateString()}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="h-12 w-12 bg-slate-50 rounded-xl flex items-center justify-center text-slate-400 border border-slate-200">
                <Store size={20} strokeWidth={2.5} />
              </div>
              <div>
                <p className="text-xs font-black text-slate-400 uppercase tracking-wider">
                  Store ID
                </p>
                <p className="font-bold text-slate-900 font-mono">
                  {po.store_id.substring(0, 8)}...
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className={`h-12 w-12 rounded-xl flex items-center justify-center border ${
                po.priority === "high"
                  ? "bg-red-100 text-red-800 border-red-200"
                  : "bg-green-100 text-green-800 border-green-200"
              }`}>
                {po.priority === "high" ? "🔥" : "✅"}
              </div>
              <div>
                <p className="text-xs font-black text-slate-400 uppercase tracking-wider">
                  Priority
                </p>
                <p className={`font-bold ${
                  po.priority === "high"
                    ? "text-red-600"
                    : "text-green-600"
                }`}>
                  {po.priority.toUpperCase()}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Review Form Component */}
        <div className="bg-white rounded-3xl border-2 border-slate-200 shadow-lg overflow-hidden">
          <div className="bg-slate-900 p-6 border-b border-slate-800">
            <h2 className="text-xl font-black text-white uppercase tracking-tight">
              Order Details & Action
            </h2>
            <p className="text-slate-400 text-sm font-medium mt-1">
              Review quantities and approve items below.
            </p>
          </div>

          <div className="p-0">
            <POReviewForm po={po} />
          </div>
        </div>
      </div>
    </div>
  );
}
