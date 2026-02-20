import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { PurchaseOrder, PurchaseOrderItem } from "@/types/supabase";
import Link from "next/link";
import {
  Eye,
  Edit,
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  User,
  Store,
  Calendar,
  ArrowRight,
} from "lucide-react";
import ProductImage from "@/components/ProductImage";

// Define interfaces to match the query result
interface PurchaseOrderItemWithImages extends PurchaseOrderItem {
  image_url?: string | null;
}

interface PurchaseOrderWithItems extends PurchaseOrder {
  purchase_order_items: PurchaseOrderItemWithImages[];
  profiles: {
    full_name: string | null;
  } | null;
  priority?: string;
}

export default async function AdminPOPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const resolvedSearchParams = await searchParams;
  const priorityFilter = resolvedSearchParams.priority as string | undefined;
  const supabase = await createClient();

  // 1. Auth Check
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (!profile || profile.role !== "admin") {
    redirect("/");
  }

  // 2. Fetch POs with priority sorting (high priority first, then by created_at)
  let query = supabase
    .from("purchase_orders")
    .select(
      `
      id,
      po_number,
      created_at,
      status,
      admin_note,
      store_id,
      created_by,
      priority,
      profiles ( full_name ),
      purchase_order_items (
        id,
        product_id,
        product_name,
        requested_qty,
        approved_qty
      )
    `,
    )
    .in("status", ["pending", "admin_reviewed"]);

  // Apply filter based on priority or status if provided
  if (priorityFilter === "high") {
    query = query.eq("priority", "high");
  } else if (priorityFilter === "low") {
    query = query.eq("priority", "low");
  } else if (priorityFilter === "unreviewed") {
    query = query.eq("status", "pending");
  }

  query = query
    .order("priority", { ascending: true }) // 'high' comes before 'low' alphabetically
    .order("created_at", { ascending: false });

  const { data: purchaseOrders, error } = await query;

  if (error) {
    return (
      <div className="p-8 text-center">
        <div className="inline-block p-4 rounded-full bg-red-100 text-red-600 mb-4">
          <AlertCircle size={48} />
        </div>
        <h1 className="text-2xl font-black text-slate-900">System Error</h1>
        <p className="text-slate-500 mt-2">{error.message}</p>
      </div>
    );
  }

  // 3. Fetch Images manually
  const purchaseOrdersWithImages = purchaseOrders
    ? await Promise.all(
      purchaseOrders.map(async (po: any) => {
        const itemsWithImages = await Promise.all(
          po.purchase_order_items.map(async (item: any) => {
            const { data: product } = await supabase
              .from("products")
              .select("image_url")
              .eq("id", item.product_id)
              .single();

            return {
              ...item,
              image_url: product?.image_url || null,
            };
          }),
        );
        return { ...po, purchase_order_items: itemsWithImages };
      }),
    )
    : [];

  // Helper: Status Styles
  const getStatusDisplay = (status: string) => {
    switch (status) {
      case "pending":
        return {
          text: "PENDING REVIEW",
          bg: "bg-amber-100",
          textCol: "text-amber-800",
          border: "border-amber-200",
          icon: <Clock size={16} strokeWidth={3} />,
        };
      case "admin_reviewed":
        return {
          text: "REVIEWED",
          bg: "bg-blue-100",
          textCol: "text-blue-800",
          border: "border-blue-200",
          icon: <CheckCircle2 size={16} strokeWidth={3} />,
        };
      default:
        return {
          text: status.toUpperCase(),
          bg: "bg-gray-100",
          textCol: "text-gray-800",
          border: "border-gray-200",
          icon: <AlertCircle size={16} strokeWidth={3} />,
        };
    }
  };

  const pendingCount = purchaseOrdersWithImages.filter(
    (po) => po.status === "pending",
  ).length;
  const reviewedCount = purchaseOrdersWithImages.filter(
    (po) => po.status === "admin_reviewed",
  ).length;

  return (
    <div className="p-8 max-w-[1600px] mx-auto min-h-screen bg-gray-50">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-10 border-b-2 border-gray-200 pb-8 gap-4">
        <div>
          <h1 className="text-5xl font-black text-slate-900 uppercase tracking-tighter leading-none">
            PO Review
          </h1>
          <p className="text-slate-500 font-bold text-lg mt-2">
            Manage Incoming Stock Requests
          </p>
        </div>

        {/* Summary Stats */}
        <div className="flex gap-4">
          <div className="bg-white p-4 rounded-2xl border-2 border-amber-100 shadow-sm flex items-center gap-4 pr-8">
            <div className="p-3 bg-amber-100 text-amber-700 rounded-xl">
              <Clock size={24} strokeWidth={3} />
            </div>
            <div>
              <div className="text-2xl font-black text-slate-900">
                {pendingCount}
              </div>
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Pending
              </div>
            </div>
          </div>
          <div className="bg-white p-4 rounded-2xl border-2 border-blue-100 shadow-sm flex items-center gap-4 pr-8">
            <div className="p-3 bg-blue-100 text-blue-700 rounded-xl">
              <CheckCircle2 size={24} strokeWidth={3} />
            </div>
            <div>
              <div className="text-2xl font-black text-slate-900">
                {reviewedCount}
              </div>
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Reviewed
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Filter Controls */}
      <div className="flex flex-wrap gap-4 mb-6">
        <Link
          href="/admin-pos"
          className={`px-4 py-2 rounded-lg font-bold uppercase tracking-wide text-sm ${!priorityFilter || priorityFilter === "all"
              ? "bg-slate-900 text-white"
              : "bg-white text-slate-900 border-2 border-slate-200 hover:border-slate-900"
            }`}
        >
          All Orders
        </Link>
        <Link
          href="/admin-pos?priority=high"
          className={`px-4 py-2 rounded-lg font-bold uppercase tracking-wide text-sm ${priorityFilter === "high"
              ? "bg-red-600 text-white"
              : "bg-white text-slate-900 border-2 border-slate-200 hover:border-slate-900"
            }`}
        >
          High Priority
        </Link>
        <Link
          href="/admin-pos?priority=low"
          className={`px-4 py-2 rounded-lg font-bold uppercase tracking-wide text-sm ${priorityFilter === "low"
              ? "bg-blue-600 text-white"
              : "bg-white text-slate-900 border-2 border-slate-200 hover:border-slate-900"
            }`}
        >
          Low Priority
        </Link>
        <Link
          href="/admin-pos?priority=unreviewed"
          className={`px-4 py-2 rounded-lg font-bold uppercase tracking-wide text-sm ${priorityFilter === "unreviewed"
              ? "bg-amber-600 text-white"
              : "bg-white text-slate-900 border-2 border-slate-200 hover:border-slate-900"
            }`}
        >
          Unreviewed
        </Link>
      </div>

      {/* Orders Grid */}
      <div className="bg-white rounded-3xl shadow-sm border-2 border-slate-100 overflow-hidden">
        {purchaseOrdersWithImages && purchaseOrdersWithImages.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead className="bg-slate-50 border-b-2 border-slate-100">
                <tr>
                  <th className="px-8 py-5 text-left text-xs font-black text-slate-400 uppercase tracking-widest">
                    Order Details
                  </th>
                  <th className="px-8 py-5 text-left text-xs font-black text-slate-400 uppercase tracking-widest">
                    Requested By
                  </th>
                  <th className="px-8 py-5 text-left text-xs font-black text-slate-400 uppercase tracking-widest">
                    Status
                  </th>
                  <th className="px-8 py-5 text-left text-xs font-black text-slate-400 uppercase tracking-widest">
                    Priority
                  </th>
                  <th className="px-8 py-5 text-left text-xs font-black text-slate-400 uppercase tracking-widest">
                    Preview Items
                  </th>
                  <th className="px-8 py-5 text-right text-xs font-black text-slate-400 uppercase tracking-widest">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {purchaseOrdersWithImages.map((po: PurchaseOrderWithItems) => {
                  const statusDisplay = getStatusDisplay(po.status);
                  return (
                    <tr
                      key={po.id}
                      className="group hover:bg-blue-50/50 transition-colors"
                    >
                      {/* Order Details */}
                      <td className="px-8 py-6">
                        <div className="flex items-center gap-4">
                          <div className="h-12 w-12 bg-slate-100 rounded-xl flex items-center justify-center text-slate-400 border border-slate-200">
                            <FileText size={24} />
                          </div>
                          <div>
                            <div className="font-black text-slate-900 uppercase">
                              {po.po_number || `#${po.id.substring(0, 8)}`}
                            </div>
                            <div className="flex items-center gap-2 text-xs font-bold text-slate-400 mt-1">
                              <Calendar size={12} />
                              {new Date(po.created_at).toLocaleDateString()}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Requested By */}
                      <td className="px-8 py-6">
                        <div className="font-bold text-slate-700">
                          {po.profiles?.full_name || "Unknown User"}
                        </div>
                        <div className="flex items-center gap-1 text-xs font-bold text-slate-400 mt-1 uppercase">
                          <Store size={12} />
                          Store ID: {po.store_id.substring(0, 4)}...
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-8 py-6">
                        <span
                          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border-2 text-xs font-black ${statusDisplay.bg} ${statusDisplay.textCol} ${statusDisplay.border}`}
                        >
                          {statusDisplay.icon}
                          {statusDisplay.text}
                        </span>
                      </td>

                      {/* Priority */}
                      <td className="px-8 py-6">
                        <span
                          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border-2 text-xs font-black ${po.priority === "high"
                              ? "bg-red-100 text-red-800 border-red-200"
                              : "bg-green-100 text-green-800 border-green-200"
                            }`}
                        >
                          {(po.priority || "low").toUpperCase()}
                        </span>
                      </td>

                      {/* Item Preview */}
                      <td className="px-8 py-6">
                        <div className="flex -space-x-3">
                          {po.purchase_order_items.slice(0, 4).map((item) => (
                            <div
                              key={item.id}
                              className="relative h-10 w-10 rounded-full border-2 border-white shadow-sm overflow-hidden bg-gray-100 hover:scale-110 hover:z-10 transition-transform"
                            >
                              <ProductImage
                                src={item.image_url || null}
                                alt="Item"
                              />
                            </div>
                          ))}
                          {po.purchase_order_items.length > 4 && (
                            <div className="h-10 w-10 rounded-full border-2 border-white bg-slate-900 text-white flex items-center justify-center text-xs font-bold z-10">
                              +{po.purchase_order_items.length - 4}
                            </div>
                          )}
                        </div>
                        <div className="text-xs font-bold text-slate-400 mt-2 pl-1">
                          {po.purchase_order_items.length} Total Items
                        </div>
                      </td>

                      {/* Action */}
                      <td className="px-8 py-6 text-right">
                        <Link
                          href={`/admin-pos/${po.id}`}
                          className="inline-flex items-center gap-2 bg-white border-2 border-slate-200 hover:border-slate-900 text-slate-900 font-black uppercase text-xs tracking-wide px-5 py-3 rounded-xl transition-all shadow-sm hover:shadow-md active:scale-95"
                        >
                          Review Order
                          <ArrowRight size={16} />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-20 text-center flex flex-col items-center justify-center">
            <div className="bg-slate-50 p-6 rounded-full mb-6">
              <CheckCircle2 className="text-slate-300" size={64} />
            </div>
            <h3 className="text-2xl font-black text-slate-900 uppercase">
              All Caught Up!
            </h3>
            <p className="text-slate-500 font-medium mt-2 max-w-md">
              There are no pending purchase orders waiting for your review at
              this moment.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
