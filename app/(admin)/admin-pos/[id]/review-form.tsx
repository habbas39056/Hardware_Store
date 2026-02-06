"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { updatePOReview } from "@/app/actions/po-actions";
import Image from "next/image";
import {
  Check,
  X,
  Loader2,
  AlertTriangle,
  MessageSquare,
  Save,
} from "lucide-react";

export default function POReviewForm({ po }: { po: any }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState(po.admin_note || "");
  const [vendorId, setVendorId] = useState<string>(po.vendor_id || "");
  const [vendorName, setVendorName] = useState(po.vendor_name || "");
  const [vendorPrice, setVendorPrice] = useState(po.vendor_price || "");
  const [paymentTime, setPaymentTime] = useState(po.payment_time || "");
  const [vendors, setVendors] = useState<{ id: string; name: string }[]>([]);
  const [loadingVendors, setLoadingVendors] = useState(true);

  // Fetch vendors when component mounts
  useEffect(() => {
    const fetchVendors = async () => {
      try {
        const response = await fetch("/api/vendors");
        const data = await response.json();

        if (data.success) {
          setVendors(data.vendors || []);
        } else {
          console.error("Failed to fetch vendors:", data.error);
        }
      } catch (error) {
        console.error("Error fetching vendors:", error);
      } finally {
        setLoadingVendors(false);
      }
    };

    fetchVendors();
  }, []);

  // Initialize state with existing items and their requested quantities
  const [items, setItems] = useState(
    po.purchase_order_items.map((item: any) => ({
      id: item.id,
      product_name: item.products?.name,
      sku: item.products?.sku, // Added SKU for better identification
      current_stock: item.products?.current_stock, // Added Stock for context
      image_url: item.products?.image_url,
      requested_qty: item.requested_qty,
      approved_qty: item.approved_qty ?? item.requested_qty, // Default to requested if null
      vendor_price: item.vendor_price ?? '', // Added vendor price for individual items
    })),
  );

  const handleQtyChange = (id: string, newQty: number) => {
    setItems((prev: any) =>
      prev.map((item: any) =>
        item.id === id ? { ...item, approved_qty: newQty } : item,
      ),
    );
  };

  const handleVendorPriceChange = (id: string, newPrice: string) => {
    setItems((prev: any) =>
      prev.map((item: any) =>
        item.id === id ? { ...item, vendor_price: newPrice } : item,
      ),
    );
  };

  // Quick action: Set approved to 0 (Reject item)
  const handleRejectItem = (id: string) => {
    handleQtyChange(id, 0);
  };

  // Quick action: Reset to requested
  const handleResetItem = (id: string, requested: number) => {
    handleQtyChange(id, requested);
  };

  const handleSubmit = async (status: "admin_reviewed" | "rejected") => {
    setLoading(true);

    // Prepare data for the server action
    const itemsToUpdate = items.map((item: any) => ({
      id: item.id,
      approved_qty: item.approved_qty,
      vendor_price: item.vendor_price ? parseFloat(item.vendor_price) : null,
    }));

    // Calculate total vendor price as sum of individual item prices
    let totalVendorPrice = 0;
    items.forEach((item: any) => {
      if (item.vendor_price) {
        const price = parseFloat(item.vendor_price);
        if (!isNaN(price)) {
          totalVendorPrice += price * (item.approved_qty || 0);
        }
      }
    });

    try {
      const result = await updatePOReview(
        po.id,
        itemsToUpdate,
        status,
        note,
        vendorId || undefined, // Pass vendor ID if selected
        vendorName || undefined, // Pass vendor name for historical reference
        totalVendorPrice || null, // Use calculated total vendor price
        paymentTime || undefined,
      );

      if (result.success) {
        // alert("Review submitted successfully!"); // Replaced with nicer UI feedback if possible, but alert is fine for now
        router.push("/admin-pos");
        router.refresh();
      } else {
        alert("Error: " + result.error);
      }
    } catch (err) {
      alert("Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Priority Indicator */}
      <div className="bg-white p-4 rounded-xl border-2 border-slate-200 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`h-10 w-10 rounded-lg flex items-center justify-center font-bold text-sm ${
              po.priority === "high"
                ? "bg-red-100 text-red-800 border border-red-200"
                : "bg-green-100 text-green-800 border border-green-200"
            }`}>
              {po.priority === "high" ? "H" : "L"}
            </div>
            <div>
              <p className="text-xs font-black text-slate-500 uppercase tracking-wider">
                Priority Level
              </p>
              <p className={`font-bold text-lg ${
                po.priority === "high"
                  ? "text-red-600"
                  : "text-green-600"
              }`}>
                {po.priority.toUpperCase()} PRIORITY
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs font-black text-slate-500 uppercase tracking-wider">
              Order Date
            </p>
            <p className="font-bold text-slate-900">
              {new Date(po.created_at).toLocaleDateString()}
            </p>
          </div>
        </div>
      </div>

      {/* Items Table */}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-slate-50 border-b-2 border-slate-100">
            <tr>
              <th className="px-6 py-4 text-left text-xs font-black text-slate-400 uppercase tracking-widest w-1/2">
                Product Details
              </th>
              <th className="px-6 py-4 text-center text-xs font-black text-slate-400 uppercase tracking-widest">
                Current Stock
              </th>
              <th className="px-6 py-4 text-center text-xs font-black text-slate-400 uppercase tracking-widest">
                Requested
              </th>
              <th className="px-6 py-4 text-center text-xs font-black text-slate-400 uppercase tracking-widest">
                Approved Qty
              </th>
              <th className="px-6 py-4 text-center text-xs font-black text-slate-400 uppercase tracking-widest">
                Vendor Price
              </th>
              <th className="px-6 py-4 text-center text-xs font-black text-slate-400 uppercase tracking-widest">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((item: any) => {
              const isModified = item.approved_qty !== item.requested_qty;
              const isRejected = item.approved_qty === 0;

              return (
                <tr
                  key={item.id}
                  className={`group transition-colors ${
                    isRejected ? "bg-red-50/50" : "hover:bg-blue-50/30"
                  }`}
                >
                  {/* Product Info */}
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-4">
                      <div className="relative h-14 w-14 rounded-xl border-2 border-slate-100 bg-white overflow-hidden shrink-0">
                        {item.image_url ? (
                          <Image
                            src={item.image_url}
                            alt={item.product_name}
                            fill
                            className="object-cover"
                          />
                        ) : (
                          <div className="h-full w-full flex items-center justify-center bg-slate-50 text-slate-300">
                            <span className="text-[10px] font-bold uppercase">
                              No Img
                            </span>
                          </div>
                        )}
                      </div>
                      <div>
                        <div
                          className={`font-black text-sm uppercase ${
                            isRejected
                              ? "text-red-900 line-through opacity-70"
                              : "text-slate-900"
                          }`}
                        >
                          {item.product_name}
                        </div>
                        {item.sku && (
                          <div className="text-xs font-bold text-slate-400 font-mono mt-0.5">
                            SKU: {item.sku}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Current Stock */}
                  <td className="px-6 py-4 text-center">
                    <span
                      className={`inline-block px-2 py-1 rounded text-xs font-bold ${
                        (item.current_stock || 0) < 10
                          ? "bg-red-100 text-red-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {item.current_stock || 0}
                    </span>
                  </td>

                  {/* Requested */}
                  <td className="px-6 py-4 text-center">
                    <div className="text-lg font-black text-slate-900">
                      {item.requested_qty}
                    </div>
                  </td>

                  {/* Approved Input */}
                  <td className="px-6 py-4">
                    <div className="flex justify-center">
                      <input
                        type="number"
                        min="0"
                        className={`w-24 px-3 py-2 text-center font-black rounded-lg border-2 outline-none transition-all
                            ${
                              isModified
                                ? "border-orange-300 bg-orange-50 text-orange-900 focus:border-orange-500"
                                : "border-slate-200 focus:border-blue-500 text-slate-900"
                            }
                            ${
                              isRejected
                                ? "border-red-300 bg-red-100 text-red-900"
                                : ""
                            }
                          `}
                        value={item.approved_qty}
                        onChange={(e) =>
                          handleQtyChange(
                            item.id,
                            parseInt(e.target.value) || 0,
                          )
                        }
                      />
                    </div>
                    {isModified && !isRejected && (
                      <div className="text-[10px] font-bold text-orange-600 text-center mt-1 uppercase tracking-wide">
                        Modified
                      </div>
                    )}
                  </td>

                  {/* Vendor Price Input */}
                  <td className="px-6 py-4">
                    <div className="flex justify-center">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        className="w-24 px-3 py-2 text-center font-black rounded-lg border-2 border-slate-200 focus:border-blue-500 text-slate-900 outline-none transition-all"
                        placeholder="Price"
                        value={item.vendor_price}
                        onChange={(e) =>
                          handleVendorPriceChange(
                            item.id,
                            e.target.value,
                          )
                        }
                      />
                    </div>
                  </td>

                  {/* Quick Actions */}
                  <td className="px-6 py-4 text-center">
                    {isRejected ? (
                      <button
                        onClick={() =>
                          handleResetItem(item.id, item.requested_qty)
                        }
                        className="text-xs font-bold text-slate-500 hover:text-blue-600 underline decoration-dotted uppercase"
                      >
                        Restore
                      </button>
                    ) : (
                      <button
                        onClick={() => handleRejectItem(item.id)}
                        title="Reject Item (Set qty to 0)"
                        className="p-2 rounded-lg text-slate-400 hover:bg-red-100 hover:text-red-600 transition-colors"
                      >
                        <X size={18} strokeWidth={3} />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Footer Section: Notes & Save */}
      <div className="bg-slate-50 p-6 rounded-2xl border-2 border-slate-100">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Note Input */}
          <div>
            <label className="flex items-center gap-2 text-sm font-black text-slate-500 uppercase tracking-wide mb-3">
              <MessageSquare size={16} /> Admin Note
            </label>
            <textarea
              className="w-full p-4 border-2 text-black border-slate-200 rounded-xl focus:border-black focus:ring-0 outline-none font-medium resize-none bg-white transition-all"
              rows={4}
              placeholder="Add a note regarding approvals or rejections..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          {/* Vendor Information Fields - Visible only to admins */}
          <div className="space-y-4">
            <h3 className="text-sm font-black text-slate-500 uppercase tracking-wide mb-3">
              Vendor Information
            </h3>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-black text-slate-400 uppercase tracking-wider block mb-1">
                  Select Vendor
                </label>
                {loadingVendors ? (
                  <div className="w-full p-3 border-2 border-slate-200 rounded-lg bg-slate-100">
                    <p className="text-slate-500 text-center">
                      Loading vendors...
                    </p>
                  </div>
                ) : (
                  <select
                    className="w-full p-3 border-2 text-black border-slate-200 rounded-lg focus:border-black focus:ring-0 outline-none font-medium bg-white transition-all"
                    value={vendorId}
                    onChange={(e) => {
                      const selectedVendorId = e.target.value;
                      setVendorId(selectedVendorId);

                      // Update vendor name based on selection
                      if (selectedVendorId) {
                        const selectedVendor = vendors.find(
                          (v) => v.id === selectedVendorId,
                        );
                        if (selectedVendor) {
                          setVendorName(selectedVendor.name);
                        }
                      } else {
                        setVendorName("");
                      }
                    }}
                  >
                    <option value="">-- Select Vendor --</option>
                    {vendors.map((vendor) => (
                      <option key={vendor.id} value={vendor.id}>
                        {vendor.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="text-xs font-black text-slate-400 uppercase tracking-wider block mb-1">
                  Vendor Price
                </label>
                <input
                  type="number"
                  step="0.01"
                  className="w-full p-3 border-2 text-black border-slate-200 rounded-lg focus:border-black focus:ring-0 outline-none font-medium bg-white transition-all"
                  placeholder="Enter price"
                  value={vendorPrice}
                  onChange={(e) => setVendorPrice(e.target.value)}
                />
              </div>

              <div>
                <label className="text-xs font-black text-slate-400 uppercase tracking-wider block mb-1">
                  Payment Time
                </label>
                <input
                  type="text"
                  className="w-full p-3 border-2 text-black border-slate-200 rounded-lg focus:border-black focus:ring-0 outline-none font-medium bg-white transition-all"
                  placeholder="e.g., Net 30, Due in 15 days, Immediate"
                  value={paymentTime}
                  onChange={(e) => setPaymentTime(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col justify-end items-end gap-4">
            {/* Summary Logic could go here */}

            <div className="flex items-center gap-4 w-full md:w-auto">
              <button
                onClick={() => router.back()}
                disabled={loading}
                className="flex-1 md:flex-none px-6 py-4 font-bold text-slate-500 bg-white border-2 border-slate-200 hover:border-slate-400 hover:text-slate-900 rounded-xl uppercase tracking-wide transition-all"
              >
                Cancel
              </button>

              <button
                onClick={() => handleSubmit("admin_reviewed")}
                disabled={loading}
                className="flex-1 md:flex-none px-8 py-4 bg-slate-900 hover:bg-black text-white font-black uppercase tracking-wide rounded-xl shadow-lg hover:shadow-xl transition-all active:scale-[0.98] flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <>
                    <Loader2 className="animate-spin" size={20} /> Processing...
                  </>
                ) : (
                  <>
                    <Check size={20} strokeWidth={4} /> Approve & Finalize
                  </>
                )}
              </button>
            </div>

            <div className="w-full flex justify-end">
              <button
                onClick={() => {
                  if (
                    confirm(
                      "Are you sure you want to completely reject this entire order?",
                    )
                  ) {
                    handleSubmit("rejected");
                  }
                }}
                disabled={loading}
                className="text-xs font-bold text-red-500 hover:text-red-700 hover:underline uppercase tracking-wide px-2"
              >
                Reject Entire Order
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
