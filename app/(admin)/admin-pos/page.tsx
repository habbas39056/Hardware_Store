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
    <div className="min-h-screen bg-gray-50 p-4 md:p-8 pb-20 font-sans">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6 md:mb-10 border-b-2 md:border-b-4 border-black pb-4 md:pb-8">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
            <div>
              <div className="flex items-center gap-3 md:gap-4 mb-2">
                <div className="bg-black text-white p-1.5 md:p-2 rounded-none shrink-0">
                  <FileText size={24} className="md:size-10" strokeWidth={3} />
                </div>
                <h1 className="text-2xl md:text-5xl font-black text-black uppercase tracking-tighter">
                  PO Review
                </h1>
              </div>
              <p className="text-black font-black text-[10px] md:text-lg ml-1 md:ml-16 uppercase tracking-wide">
                Manage Incoming Stock Requests
              </p>
            </div>

            {/* Summary Stats */}
            <div className="grid grid-cols-2 gap-3 md:gap-4 w-full md:w-auto">
              <StatCard
                title="Pending"
                value={pendingCount}
                icon={<Clock size={16} className="md:size-6" />}
              />
              <StatCard
                title="Reviewed"
                value={reviewedCount}
                icon={<CheckCircle2 size={16} className="md:size-6" />}
              />
            </div>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="flex overflow-x-auto scrollbar-hide gap-2 mb-8 -mx-4 px-4 md:mx-0 md:px-0">
          <FilterLink
            href="/admin-pos"
            active={!priorityFilter || priorityFilter === "all"}
            label="All Orders"
          />
          <FilterLink
            href="/admin-pos?priority=high"
            active={priorityFilter === "high"}
            label="High"
            activeColor="bg-red-500"
          />
          <FilterLink
            href="/admin-pos?priority=low"
            active={priorityFilter === "low"}
            label="Low"
            activeColor="bg-blue-500"
          />
          <FilterLink
            href="/admin-pos?priority=unreviewed"
            active={priorityFilter === "unreviewed"}
            label="Drafts"
            activeColor="bg-orange-500"
          />
        </div>

        {/* Orders Table */}
        <div className="border-2 md:border-4 border-black bg-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] md:shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] overflow-hidden">
          <div className="overflow-x-auto scrollbar-hide">
            <table className="w-full text-left border-collapse">
              <thead className="bg-black text-white">
                <tr>
                  <th className="py-4 px-4 md:px-6 font-black uppercase text-[10px] md:text-xs whitespace-nowrap">
                    Order
                  </th>
                  <th className="py-4 px-4 md:px-6 font-black uppercase text-[10px] md:text-xs whitespace-nowrap hidden sm:table-cell">
                    Requester
                  </th>
                  <th className="py-4 px-4 md:px-6 font-black uppercase text-[10px] md:text-xs whitespace-nowrap">
                    Status
                  </th>
                  <th className="py-4 px-4 md:px-6 font-black uppercase text-[10px] md:text-xs whitespace-nowrap hidden md:table-cell">
                    Priority
                  </th>
                  <th className="py-4 px-4 md:px-6 font-black uppercase text-[10px] md:text-xs whitespace-nowrap text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y-2 md:divide-y-4 divide-black">
                {purchaseOrdersWithImages && purchaseOrdersWithImages.length > 0 ? (
                  purchaseOrdersWithImages.map((po: PurchaseOrderWithItems) => {
                    const statusDisplay = getStatusDisplay(po.status);
                    return (
                      <tr key={po.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-4 px-4 md:px-6">
                           <div className="flex flex-col">
                            <span className="font-black text-black text-[11px] md:text-sm uppercase tracking-tight">
                              {po.po_number || `#${po.id.substring(0, 8)}`}
                            </span>
                            <span className="text-[8px] md:text-[10px] font-bold text-slate-400 mt-0.5">
                              {new Date(po.created_at).toLocaleDateString()}
                            </span>
                          </div>
                        </td>
                        <td className="py-4 px-4 md:px-6 hidden sm:table-cell">
                          <div className="flex flex-col">
                            <span className="font-black text-black text-xs uppercase">
                              {po.profiles?.full_name || "N/A"}
                            </span>
                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">
                               {po.store_id.substring(0, 8)}
                            </span>
                          </div>
                        </td>
                        <td className="py-4 px-4 md:px-6">
                           <span className={`inline-flex items-center gap-1.5 px-2 py-1 border-2 border-black font-black text-[8px] md:text-[10px] uppercase tracking-tighter shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] ${statusDisplay.bg} ${statusDisplay.textCol}`}>
                            {statusDisplay.icon}
                            {statusDisplay.text}
                          </span>
                        </td>
                        <td className="py-4 px-4 md:px-6 hidden md:table-cell">
                          <span className={`font-black text-[10px] uppercase border-b-2 ${po.priority === 'high' ? 'border-red-500 text-red-500' : 'border-green-500 text-green-500'}`}>
                            {po.priority || 'LOW'}
                          </span>
                        </td>
                        <td className="py-4 px-4 md:px-6 text-right">
                          <Link
                            href={`/admin-pos/${po.id}`}
                            className="bg-black text-white text-[10px] md:text-xs font-black py-2 px-3 md:px-4 uppercase border-2 border-black hover:bg-white hover:text-black transition-all active:translate-y-0.5 inline-flex items-center gap-2"
                          >
                            Review
                            <ArrowRight size={12} strokeWidth={3} />
                          </Link>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                   <tr>
                    <td colSpan={5} className="py-12 md:py-20 text-center">
                      <div className="flex flex-col items-center justify-center opacity-20">
                        <CheckCircle2 size={48} className="md:size-16 mb-2" strokeWidth={3} />
                        <p className="text-sm md:text-xl font-black uppercase tracking-widest">
                          Inbox Clear
                        </p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon }: { title: string; value: string | number; icon: React.ReactNode }) {
  return (
    <div className="bg-white p-3 md:p-5 border-2 md:border-4 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] md:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[8px] md:text-[10px] font-black uppercase text-slate-400 tracking-widest leading-none mb-1 md:mb-2 italic">
            {title}
          </p>
          <p className="text-sm md:text-2xl font-black text-black tracking-tight leading-none truncate">{value}</p>
        </div>
        <div className="bg-black text-white p-1.5 md:p-3 shrink-0 rounded-none">{icon}</div>
      </div>
    </div>
  );
}

function FilterLink({ href, active, label, activeColor = "bg-black" }: { href: string; active: boolean; label: string; activeColor?: string }) {
  return (
    <Link
      href={href}
      className={`px-4 py-2 flex-shrink-0 text-[10px] md:text-xs font-black uppercase tracking-widest border-2 border-black transition-all ${
        active 
          ? `${activeColor} text-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] -translate-y-0.5` 
          : "bg-white text-black hover:bg-slate-50"
      }`}
    >
      {label}
    </Link>
  );
}
