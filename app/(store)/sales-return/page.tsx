"use client";

import { useState, useEffect, useMemo } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Search,
  Package,
  DollarSign,
  History,
  Receipt,
  Trash2,
  Printer,
} from "lucide-react";

interface Sale {
  id: string;
  receipt_number: string;
  total_amount: number;
  final_amount: number;
  created_at: string;
  credit_customer_name: string | null;
  sale_items: Array<{
    id: string;
    product_id: string;
    quantity: number;
    unit_price: number;
    discount_percent?: number;
    product_name?: string;
    products: { name: string } | null;
    sales_return_items: Array<{ quantity_returned: number }>;
  }>;
}

const SalesReturnPage = () => {
  const [sales, setSales] = useState<Sale[]>([]);
  const [returns, setReturns] = useState<any[]>([]);
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [returnData, setReturnData] = useState({
    receiptNumber: "",
    returnReason: "",
    returnNotes: "",
    returnItems: [] as any[],
    refundMethod: "cash" as "cash" | "bank" | "split",
    bankRefundAmount: 0,
  });

  useEffect(() => {
    fetchSales();
    fetchReturns();
  }, []);

  const fetchSales = async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const { data: profile } = await supabase
      .from("profiles")
      .select("store_id")
      .eq("id", user?.id)
      .single();

    // First get the sales records
    const { data: salesData } = await supabase
      .from("sales")
      .select(
        `
        id, receipt_number, credit_customer_name, total_amount, final_amount, created_at
      `,
      )
      .eq("store_id", profile?.store_id)
      .order("created_at", { ascending: false });

    if (!salesData) {
      setSales([]);
      return;
    }

    // Then get the sale items with product names
    const saleIds = salesData.map((sale) => sale.id);
    const { data: saleItemsData } = await supabase
      .from("sale_items")
      .select(
        `
        id, sale_id, product_id, quantity, unit_price, discount_percent, product_name,
        products (name),
        sales_return_items (quantity_returned)
        `,
      )
      .in("sale_id", saleIds);

    // Combine the data to match the expected structure
    const combinedSales = salesData.map((sale) => {
      const items =
        saleItemsData?.filter((item) => item.sale_id === sale.id) || [];

      // Transform items to match the expected interface
      const transformedItems = items.map((item) => ({
        ...item,
        products: Array.isArray(item.products) ? (item.products[0] || null) : (item.products || null),
        sale_id: undefined, // Remove sale_id since it's not in the interface
      }));

      return {
        ...sale,
        sale_items: transformedItems,
      };
    });

    const data = combinedSales;

    setSales(data || []);
  };

  const fetchReturns = async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const { data: profile } = await supabase
      .from("profiles")
      .select("store_id")
      .eq("id", user?.id)
      .single();

    const { data } = await supabase
      .from("sales_returns")
      .select(
        `id, receipt_number, customer_name, total_return_amount, return_reason, created_at, sales!inner(store_id), sales_return_items(product_name)`,
      )
      .eq("sales.store_id", profile?.store_id)
      .order("created_at", { ascending: false });

    setReturns(data || []);
  };

  // Logic: Hide sales that have 0 remaining items (all items have been fully returned)
  const filteredSales = useMemo(() => {
    return sales.filter((sale) => {
      // Check if there are any items in this sale that still have quantity available to return
      const hasReturnableItems = sale.sale_items.some((item) => {
        const totalReturned =
          item.sales_return_items?.reduce(
            (sum, r) => sum + r.quantity_returned,
            0,
          ) || 0;

        // If there are still items that can be returned (original quantity > returned quantity)
        return item.quantity > totalReturned;
      });

      const matchesSearch =
        sale.receipt_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
        sale.credit_customer_name
          ?.toLowerCase()
          .includes(searchTerm.toLowerCase());

      // Show the sale if it has returnable items AND it matches the search
      return hasReturnableItems && matchesSearch;
    });
  }, [sales, searchTerm]);

  const handleOpenReturnDialog = (sale: Sale) => {
    const itemsToReturn = sale.sale_items
      .map((item) => {
        const alreadyReturned =
          item.sales_return_items?.reduce(
            (sum, r) => sum + r.quantity_returned,
            0,
          ) || 0;
        return {
          saleItemId: item.id,
          productName: item.products?.name || item.product_name || "Unknown Product",
          quantityReturned: 0,
          maxQuantity: item.quantity - alreadyReturned,
        };
      })
      .filter((i) => i.maxQuantity > 0); // CRITICAL: Only show items that have stock left

    setSelectedSale(sale);
    setReturnData({
      receiptNumber: sale.receipt_number,
      returnReason: "",
      returnNotes: "",
      returnItems: itemsToReturn,
      refundMethod: "cash",
      bankRefundAmount: 0,
    });
    setIsDialogOpen(true);
  };

  const handleQuantityChange = (index: number, value: number) => {
    const updated = [...returnData.returnItems];
    updated[index].quantityReturned = Math.min(
      updated[index].maxQuantity,
      Math.max(0, value),
    );
    setReturnData({ ...returnData, returnItems: updated });
  };

  const handleSubmitReturn = async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const activeItems = returnData.returnItems.filter(
      (i) => i.quantityReturned > 0,
    );

    if (activeItems.length === 0 || !returnData.returnReason) {
      return alert("Select items and reason.");
    }

    // 1. Calculate total refund value of items
    let totalRefundValue = 0;
    activeItems.forEach((item) => {
      const original = selectedSale?.sale_items.find(
        (si) => si.id === item.saleItemId,
      );
      totalRefundValue += (original?.unit_price || 0) * item.quantityReturned;
    });

    // 1.5 Fetch current sale directly from DB for accurate math
    const { data: currentSale, error: saleError } = await supabase
      .from("sales")
      .select("*")
      .eq("id", selectedSale!.id)
      .single();

    if (saleError || !currentSale) return alert("Error fetching current sale details.");

    const newTotalAmount = Math.max(0, (currentSale.total_amount || 0) - totalRefundValue);
    const newFinalAmount = Math.max(0, newTotalAmount - (currentSale.discount || 0));

    let totalPaid = 0;
    if (currentSale.is_credit_sale) {
      totalPaid = currentSale.credit_amount_paid || 0;
    } else if (currentSale.is_advance_sale) {
      totalPaid = (currentSale.final_amount || 0) - (currentSale.advance_remaining_balance || 0);
    } else {
      totalPaid = (currentSale.cash_amount || 0) + (currentSale.bank_amount || 0);
    }

    const totalRefund = Math.max(0, totalPaid - newFinalAmount);
    let actualCashRefund = 0;
    let actualBankRefund = 0;

    if (totalRefund > 0) {
      if (returnData.refundMethod === "cash") {
        actualCashRefund = totalRefund;
      } else if (returnData.refundMethod === "bank") {
        actualBankRefund = totalRefund;
      } else {
        // Split
        actualBankRefund = Math.min(totalRefund, returnData.bankRefundAmount);
        actualCashRefund = Math.max(0, totalRefund - actualBankRefund);
      }
    }

    // 2. Insert the main return record
    const { data: retRec, error: returnError } = await supabase
      .from("sales_returns")
      .insert({
        sale_id: selectedSale!.id,
        receipt_number: returnData.receiptNumber,
        customer_name: selectedSale?.credit_customer_name || "Walk-in",
        total_return_amount: totalRefundValue, // Log the value of goods returned
        return_reason: returnData.returnReason,
        processed_by: user?.id,
      })
      .select()
      .single();

    if (returnError) return alert(returnError.message);

    // 3. Process each item: Create Return Item Record and update inventory directly
    for (const item of activeItems) {
      const saleItem = selectedSale?.sale_items.find(
        (si) => si.id === item.saleItemId,
      );
      const productId = saleItem?.product_id;

      if (productId) {
        // Create the link record first
        await supabase.from("sales_return_items").insert({
          return_id: retRec.id,
          sale_item_id: item.saleItemId,
          product_id: productId,
          product_name: item.productName,
          quantity_returned: item.quantityReturned,
        });

        const { data: productData, error: fetchError } = await supabase
          .from("products")
          .select("current_stock")
          .eq("id", productId)
          .single();

        if (!fetchError && productData) {
          const newStock = (productData.current_stock || 0) + item.quantityReturned;
          await supabase
            .from("products")
            .update({ current_stock: newStock })
            .eq("id", productId);
        }
      }
    }

    // 4. Create payment-out log entry only if cash is actually refunded
    if (totalRefund > 0) {
      await supabase.from("payment_out_log").insert({
        sales_return_id: retRec.id,
        vendor_name: selectedSale?.credit_customer_name || "Customer",
        total_payable: totalRefund,
        amount_paid: totalRefund,
        remaining_balance: 0,
        cash_amount: actualCashRefund,
        bank_amount: actualBankRefund,
        status: "paid",
        payment_ref: `Return Refund (${returnData.refundMethod.toUpperCase()}) for Sale #${returnData.receiptNumber}`,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
    }

    // 5. Update the original sale items to reflect the returned quantities
    for (const item of activeItems) {
      const originalItem = selectedSale?.sale_items.find(
        (si) => si.id === item.saleItemId,
      );
      if (originalItem) {
        const newQuantity = originalItem.quantity - item.quantityReturned;

        if (newQuantity <= 0) {
          await supabase.from("sale_items").delete().eq("id", item.saleItemId);
        } else {
          await supabase
            .from("sale_items")
            .update({ quantity: newQuantity })
            .eq("id", item.saleItemId);
        }
      }
    }

    // 6. Update the sale master record
    const updatePayload: any = {
      total_amount: newTotalAmount,
      final_amount: newFinalAmount,
    };

    if (currentSale.is_credit_sale) {
      updatePayload.credit_amount_paid = Math.max(0, totalPaid - totalRefund);
      updatePayload.credit_paid = updatePayload.credit_amount_paid >= newFinalAmount;
      if (updatePayload.credit_paid && newFinalAmount === 0) {
        updatePayload.is_credit_sale = false; // Cannot be a credit sale if total is 0
      }
    } else if (currentSale.is_advance_sale) {
      updatePayload.advance_remaining_balance = Math.max(0, newFinalAmount - (totalPaid - totalRefund));
      if (newFinalAmount === 0) {
        updatePayload.advance_completed = true;
        updatePayload.is_advance_sale = false;
      }
    } else {
      // Regular sale, reduce amounts proportionally based on refund logic
      // This is a simplified reduction
      updatePayload.cash_amount = Math.max(0, (currentSale.cash_amount || 0) - actualCashRefund);
      updatePayload.bank_amount = Math.max(0, (currentSale.bank_amount || 0) - actualBankRefund);
    }

    const { error: saleUpdateError } = await supabase
      .from("sales")
      .update(updatePayload)
      .eq("id", selectedSale!.id);

    if (saleUpdateError) {
      console.error("Error updating sale totals:", saleUpdateError);
    }

    // 7. Update local state & close
    setIsDialogOpen(false);
    fetchSales(); // This re-fetches and triggers your filteredSales memo
    fetchReturns();
    alert("Success: Inventory updated and return logged.");
    // Optionally open the print receipt
    if (confirm("Proceed to print return receipt?")) {
      window.open(`/sales-return/print/${retRec.id}`, '_blank');
    }
  };
  return (
    <div className="container mx-auto py-10 px-4 bg-white min-h-screen text-black">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end border-b-4 border-black pb-6 mb-8 gap-4">
        <div>
          <h1 className="text-6xl font-black uppercase italic tracking-tighter leading-none">
            Returns
          </h1>
          <p className="font-bold text-gray-500 uppercase tracking-widest mt-2 flex items-center gap-2 text-xs">
            <Package size={14} /> Reversing sales & restocking warehouse
          </p>
        </div>
        <div className="relative w-full md:w-96">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 text-black"
            size={20}
          />
          <input
            placeholder="SEARCH RECEIPT #..."
            className="w-full pl-10 py-4 border-2 border-black font-black uppercase text-sm outline-none focus:bg-gray-50"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* LEFT: RETURNABLE SALES */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-black text-white p-3 font-black uppercase text-xs tracking-widest flex justify-between">
            <span>Returnable Receipts</span>
            <span>Total: {filteredSales.length}</span>
          </div>
          <div className="border-2 border-black overflow-hidden bg-white">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b-2 border-black uppercase text-[10px] font-black bg-gray-100">
                  <th className="p-4 border-r border-black/10">Date</th>
                  <th className="p-4 border-r border-black/10">Receipt #</th>
                  <th className="p-4 border-r border-black/10">Customer</th>
                  <th className="p-4 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5">
                {filteredSales.map((sale) => (
                  <tr
                    key={sale.id}
                    className="hover:bg-gray-50 font-bold text-sm"
                  >
                    <td className="p-4 whitespace-nowrap text-xs text-gray-500">
                      {new Date(sale.created_at).toLocaleDateString()}
                    </td>
                    <td className="p-4 font-black uppercase">
                      {sale.receipt_number}
                    </td>
                    <td className="p-4 uppercase truncate max-w-[150px]">
                      {sale.credit_customer_name || "Walk-in"}
                    </td>
                    <td className="p-4 text-center">
                      <button
                        onClick={() => handleOpenReturnDialog(sale)}
                        className="bg-black text-white px-6 py-2 text-[10px] font-black uppercase hover:bg-red-600 transition-all active:scale-95"
                      >
                        Open Return
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* RIGHT: RECENT HISTORY */}
        <div className="space-y-4">
          <div className="bg-yellow-400 text-black p-3 font-black uppercase text-xs tracking-widest border-2 border-black">
            History Log
          </div>
          <div className="border-2 border-black h-[500px] overflow-y-auto bg-white divide-y-2 divide-black/10">
            {returns.map((r) => (
              <div key={r.id} className="p-4 space-y-1">
                <div className="flex justify-between font-black uppercase text-xs">
                  <span>{r.receipt_number}</span>
                  <span className="text-blue-600">
                    Rs {r.total_return_amount}
                  </span>
                  <button 
                    onClick={() => window.open(`/sales-return/print/${r.id}`, '_blank')}
                    className="ml-2 p-1 hover:bg-gray-200 rounded transition-colors text-gray-700"
                    title="Print Receipt"
                  >
                    <Printer size={14} />
                  </button>
                </div>
                <div className="flex justify-between text-[10px] font-bold text-gray-500 uppercase">
                  <span>{r.customer_name}</span>
                  <span>{new Date(r.created_at).toLocaleDateString()}</span>
                </div>
                <div className="text-[9px] font-medium text-gray-400 uppercase italic truncate">
                  {r.sales_return_items?.map((i: any) => i.product_name).join(", ")}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* DIALOG */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-3xl border-2 border-black rounded-lg bg-white p-0 shadow-2xl">
          <div className="p-4 bg-black text-white flex justify-between items-center">
            <DialogTitle className="text-xl font-bold uppercase">Process Return</DialogTitle>
            <span className="bg-white text-black px-2 py-1 font-bold text-sm">
              #{returnData.receiptNumber}
            </span>
          </div>

          <div className="p-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="font-bold uppercase text-sm text-black">
                  Return Reason
                </Label>
                <Select
                  value={returnData.returnReason}
                  onValueChange={(v) =>
                    setReturnData({ ...returnData, returnReason: v })
                  }
                >
                  <SelectTrigger className="border border-black-300 rounded text-white h-10 font-normal text-sm bg-neutral-900">
                    <SelectValue placeholder="Select Reason" />
                  </SelectTrigger>

                  {/* Added bg-white and opacity-100 to ensure it's solid */}
                  <SelectContent className="bg-black border border-gray-300 font-normal opacity-100 shadow-md">
                    <SelectItem value="damaged">Damaged Item</SelectItem>
                    <SelectItem value="wrong_product">Wrong Product</SelectItem>
                    <SelectItem value="customer_return">Customer Return</SelectItem>
                    <SelectItem value="excess_stock">Excess Stock</SelectItem>
                    <SelectItem value="quality_issue">Quality Issue</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="font-bold uppercase text-sm text-black">
                  Notes
                </Label>
                <Input
                  className="border border-gray-300 rounded h-10 font-normal text-sm"
                  value={returnData.returnNotes}
                  onChange={(e) =>
                    setReturnData({
                      ...returnData,
                      returnNotes: e.target.value,
                    })
                  }
                />
              </div>
            </div>

            {/* Refund Payment Selection - Only if there is a refund value */}
            {(() => {
              const totalRefundValue = returnData.returnItems.reduce((sum, item) => {
                const original = selectedSale?.sale_items.find(si => si.id === item.saleItemId);
                return sum + (original?.unit_price || 0) * item.quantityReturned;
              }, 0);

              if (totalRefundValue <= 0) return null;

              return (
                <div className="bg-gray-100 p-4 rounded border-2 border-dashed border-gray-300 space-y-4">
                  <p className="font-black uppercase text-sm text-black">Refund Payment Method</p>
                  <div className="grid grid-cols-3 gap-2">
                    {["cash", "bank", "split"].map((m) => (
                      <button
                        key={m}
                        onClick={() => setReturnData({ ...returnData, refundMethod: m as any })}
                        className={`py-2 px-1 font-black text-[10px] uppercase border-2 ${
                          returnData.refundMethod === m ? "bg-black text-white border-black" : "bg-white text-black border-gray-300"
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>

                  {returnData.refundMethod === "split" && (
                    <div className="space-y-2">
                       <Label className="text-[10px] font-bold text-gray-500 uppercase flex justify-between">
                         <span>Bank Refund Amount</span>
                         <span className="text-blue-600">Max: Rs {totalRefundValue.toFixed(2)}</span>
                       </Label>
                       <Input 
                         type="number"
                         value={returnData.bankRefundAmount}
                         onChange={(e) => setReturnData({ ...returnData, bankRefundAmount: parseFloat(e.target.value) || 0 })}
                         className="h-8 text-black font-bold uppercase"
                       />
                       <p className="text-[9px] font-bold text-gray-400 uppercase italic">
                         Remaining (Rs {(totalRefundValue - returnData.bankRefundAmount).toFixed(2)}) will be cash.
                       </p>
                    </div>
                  )}
                </div>
              );
            })()}



            <div className="space-y-4">
              <p className="font-bold uppercase text-sm border-b border-gray-300 pb-1 text-black">
                Return Items List
              </p>
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {returnData.returnItems.map((item, index) => (
                  <div
                    key={index}
                    className="flex flex-col md:flex-row items-start md:items-center justify-between p-3 border border-gray-200 bg-white gap-3"
                  >
                    <div className="flex-1">
                      <p className="font-semibold text-sm text-black">
                        {item.productName}
                      </p>
                      <p className="text-xs text-red-600 mt-1">
                        Left to return: {item.maxQuantity}
                      </p>
                    </div>
                    <div className="flex items-center gap-4 w-full md:w-auto">
                      <div className="flex flex-col items-center">
                        <Label className="text-xs font-medium mb-1 text-black">
                          Return Qty
                        </Label>
                        <input
                          type="number"
                          className="text-black w-16 border border-gray-300 rounded h-8 text-center font-normal text-base"
                          value={item.quantityReturned}
                          onChange={(e) =>
                            handleQuantityChange(
                              index,
                              parseInt(e.target.value) || 0,
                            )
                          }
                        />
                      </div>
                      <div className="text-right flex-1 md:flex-none">
                        <p className="text-xs font-medium text-gray-600">
                          Credit Back
                        </p>
                        <p className="font-semibold text-blue-600">
                          Rs{" "}
                          {(
                            (selectedSale?.sale_items.find(
                              (si) => si.id === item.saleItemId,
                            )?.unit_price || 0) * item.quantityReturned
                          ).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex gap-3 pt-4 border-t border-gray-300 text-black">
              <button
                onClick={() => setIsDialogOpen(false)}
                className="flex-1 py-2 border border-gray-300 font-medium uppercase text-sm hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmitReturn}
                className="flex-1 py-2 bg-black text-white font-medium uppercase text-sm hover:bg-gray-800 transition-colors"
              >
                Confirm Return
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SalesReturnPage;
