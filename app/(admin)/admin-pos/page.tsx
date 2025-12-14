import { createClient } from "@/lib/supabase/server";
import { updatePOStatus } from "@/app/actions/po-actions";
import { CheckCircle, XCircle, Clock, FileText } from "lucide-react";

export default async function AdminPOPage() {
  const supabase = await createClient();

  // 1. Fetch Purchase Orders with Store Name and Items
  const { data: orders, error } = await supabase
    .from("purchase_orders")
    .select(
      `
      id, 
      status, 
      created_at,
      stores (name, location),
      po_items (product_name, quantity)
    `
    )
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching POs:", error);
    return (
      <div className="p-8 text-red-500">
        Error loading requests. Check console.
      </div>
    );
  }

  return (
    <div className="p-8 max-w-6xl mx-auto">
      <h1 className="text-3xl font-bold mb-8 flex items-center gap-2">
        <FileText className="w-8 h-8" /> Stock Requests
      </h1>

      <div className="grid gap-6">
        {orders?.map((po) => {
          // FIX: Supabase sometimes returns joined data as an array.
          // We check if it's an array and grab the first item, or use it directly.
          const storeData = Array.isArray(po.stores) ? po.stores[0] : po.stores;

          return (
            <div
              key={po.id}
              className={`bg-white p-6 rounded-lg shadow border-l-4 ${
                po.status === "pending"
                  ? "border-yellow-400"
                  : po.status === "approved"
                  ? "border-green-500"
                  : "border-red-500"
              }`}
            >
              {/* Header: Store Name & Status */}
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h2 className="text-xl font-bold text-gray-800">
                    {/* Safe access to store name */}
                    {storeData?.name || "Unknown Store"}
                  </h2>
                  <p className="text-sm text-gray-500">
                    {/* Safe access to location */}
                    {storeData?.location || "No Location"}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">
                    {new Date(po.created_at).toLocaleDateString()}
                  </p>
                </div>

                <div
                  className={`px-3 py-1 rounded-full text-sm font-bold capitalize flex items-center gap-2 ${
                    po.status === "pending"
                      ? "bg-yellow-100 text-yellow-700"
                      : po.status === "approved"
                      ? "bg-green-100 text-green-700"
                      : "bg-red-100 text-red-700"
                  }`}
                >
                  {po.status === "pending" && <Clock size={16} />}
                  {po.status === "approved" && <CheckCircle size={16} />}
                  {po.status === "rejected" && <XCircle size={16} />}
                  {po.status}
                </div>
              </div>

              {/* Items List */}
              <div className="bg-gray-50 p-4 rounded mb-4">
                <h3 className="text-xs font-bold text-gray-500 uppercase mb-2">
                  Requested Items
                </h3>
                <ul className="list-disc list-inside space-y-1">
                  {po.po_items?.map((item: any, idx: number) => (
                    <li key={idx} className="text-gray-700">
                      <span className="font-bold">{item.quantity}x</span>{" "}
                      {item.product_name}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Admin Buttons (Only show for Pending items) */}
              {po.status === "pending" && (
                <div className="flex gap-4 mt-4 border-t pt-4">
                  <form action={updatePOStatus}>
                    <input type="hidden" name="poId" value={po.id} />
                    <input type="hidden" name="status" value="approved" />
                    <button className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 font-medium transition">
                      <CheckCircle size={18} /> Approve
                    </button>
                  </form>

                  <form action={updatePOStatus}>
                    <input type="hidden" name="poId" value={po.id} />
                    <input type="hidden" name="status" value="rejected" />
                    <button className="flex items-center gap-2 bg-red-100 text-red-600 px-4 py-2 rounded hover:bg-red-200 font-medium transition">
                      <XCircle size={18} /> Reject
                    </button>
                  </form>
                </div>
              )}
            </div>
          );
        })}

        {orders?.length === 0 && (
          <p className="text-center text-gray-500 py-10">No requests found.</p>
        )}
      </div>
    </div>
  );
}
