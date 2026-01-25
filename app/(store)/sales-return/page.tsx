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
    const saleIds = salesData.map(sale => sale.id);
    const { data: saleItemsData } = await supabase
      .from("sale_items")
      .select(
        `
        id, sale_id, product_id, quantity, unit_price, discount_percent,
        products (name),
        sales_return_items (quantity_returned)
        `
      )
      .in("sale_id", saleIds);

    // Combine the data to match the expected structure
    const combinedSales = salesData.map(sale => {
      const items = saleItemsData?.filter(item => item.sale_id === sale.id) || [];

      // Transform items to match the expected interface
      const transformedItems = items.map(item => ({
        ...item,
        products: item.products?.[0] || null, // Take the first product or null
        sale_id: undefined // Remove sale_id since it's not in the interface
      }));

      return {
        ...sale,
        sale_items: transformedItems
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
        `id, receipt_number, customer_name, total_return_amount, return_reason, created_at, sales!inner(store_id)`,
      )
      .eq("sales.store_id", profile?.store_id)
      .order("created_at", { ascending: false });

    setReturns(data || []);
  };

  // Logic: Hide sales that have 0 remaining items
  const filteredSales = useMemo(() => {
    return sales.filter((sale) => {
      const remainingQty = sale.sale_items.reduce((acc, item) => {
        const returned =
          item.sales_return_items?.reduce(
            (sum, r) => sum + r.quantity_returned,
            0,
          ) || 0;
        return acc + (item.quantity - returned);
      }, 0);

      const matchesSearch =
        sale.receipt_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
        sale.credit_customer_name
          ?.toLowerCase()
          .includes(searchTerm.toLowerCase());

      return remainingQty > 0 && matchesSearch;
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
          productName: item.products?.name || "Unknown Product",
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

    // 1. Calculate total refund
    let totalRefund = 0;
    activeItems.forEach((item) => {
      const original = selectedSale?.sale_items.find(
        (si) => si.id === item.saleItemId,
      );
      totalRefund += (original?.unit_price || 0) * item.quantityReturned;
    });

    // 2. Insert the main return record
    const { data: retRec, error: returnError } = await supabase
      .from("sales_returns")
      .insert({
        sale_id: selectedSale!.id,
        receipt_number: returnData.receiptNumber,
        customer_name: selectedSale?.credit_customer_name || "Walk-in",
        total_return_amount: totalRefund,
        return_reason: returnData.returnReason,
        processed_by: user?.id,
      })
      .select()
      .single();

    if (returnError) return alert(returnError.message);

    // 3. Process each item: Update Inventory + Create Return Item Record
    for (const item of activeItems) {
      // Create the link record
      await supabase.from("sales_return_items").insert({
        return_id: retRec.id,
        sale_item_id: item.saleItemId,
        product_id: selectedSale?.sale_items.find(
          (si) => si.id === item.saleItemId,
        )?.product_id,
        product_name: item.productName,
        quantity_returned: item.quantityReturned,
      });

      // RESTOCK: Add back to inventory
      const productId = selectedSale?.sale_items.find(
        (si) => si.id === item.saleItemId,
      )?.product_id;
      await supabase.rpc("increment_stock", {
        p_id: productId,
        qty: item.quantity_returned,
      });
    }

    // 4. Update local state & close
    setIsDialogOpen(false);
    fetchSales(); // This re-fetches and triggers your filteredSales memo
    fetchReturns();
    alert("Success: Inventory updated and sale adjusted.");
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
                </div>
                <div className="flex justify-between text-[10px] font-bold text-gray-500 uppercase">
                  <span>{r.customer_name}</span>
                  <span>{new Date(r.created_at).toLocaleDateString()}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* DIALOG */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-3xl border-4 border-black rounded-none shadow-[20px_20px_0px_0px_rgba(0,0,0,1)] bg-white p-0">
          <div className="p-6 bg-black text-white flex justify-between items-center">
            <h2 className="text-2xl font-black uppercase italic tracking-tighter">
              Process Return
            </h2>
            <span className="bg-white text-black px-3 py-1 font-black text-xs">
              #{returnData.receiptNumber}
            </span>
          </div>

          <div className="p-8 space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label className="font-black uppercase text-[10px]">
                  Return Reason
                </Label>
                <Select
                  value={returnData.returnReason}
                  onValueChange={(v) =>
                    setReturnData({ ...returnData, returnReason: v })
                  }
                >
                  <SelectTrigger className="border-2 border-black rounded-none h-12 font-black uppercase text-xs">
                    <SelectValue placeholder="SELECT REASON" />
                  </SelectTrigger>
                  <SelectContent className="border-2 border-black font-black uppercase">
                    <SelectItem value="damaged">Damaged Item</SelectItem>
                    <SelectItem value="wrong">Wrong Product</SelectItem>
                    <SelectItem value="customer">Customer Return</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="font-black uppercase text-[10px]">
                  Notes
                </Label>
                <Input
                  className="border-2 border-black rounded-none h-12 font-black uppercase text-xs"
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

            <div className="space-y-4">
              <p className="font-black uppercase text-xs border-b-2 border-black pb-2">
                Return Items List
              </p>
              <div className="space-y-3">
                {returnData.returnItems.map((item, index) => (
                  <div
                    key={index}
                    className="flex flex-col md:flex-row items-start md:items-center justify-between p-4 border-2 border-black bg-gray-50 gap-4"
                  >
                    <div className="flex-1">
                      <p className="font-black uppercase text-sm leading-none">
                        {item.productName}
                      </p>
                      <p className="text-[10px] font-bold text-red-600 mt-1 uppercase italic">
                        Left to return: {item.maxQuantity}
                      </p>
                    </div>
                    <div className="flex items-center gap-6 w-full md:w-auto">
                      <div className="flex flex-col items-center">
                        <Label className="text-[9px] font-black uppercase mb-1">
                          Return Qty
                        </Label>
                        <input
                          type="number"
                          className="w-20 border-2 border-black h-10 text-center font-black text-lg focus:bg-white"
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
                        <p className="text-[9px] font-black uppercase text-gray-500">
                          Credit Back
                        </p>
                        <p className="font-black text-blue-600">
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

            <div className="flex gap-4 pt-6 border-t-2 border-black">
              <button
                onClick={() => setIsDialogOpen(false)}
                className="flex-1 py-4 border-2 border-black font-black uppercase text-sm hover:bg-gray-100 transition-all"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmitReturn}
                className="flex-1 py-4 bg-black text-white font-black uppercase text-sm hover:bg-red-600 transition-all shadow-[6px_6px_0px_0px_rgba(0,0,0,0.3)]"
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
