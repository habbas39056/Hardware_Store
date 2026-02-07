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

interface GRNItem {
  id: string;
  po_item_id: string;
  product_id: string;
  product_name: string;
  received_qty: number;
  unit_cost: number;
  split_locations: any;
  is_split: boolean;
  purchase_return_items: Array<{ quantity_returned: number }>;
}

interface GRN {
  id: string;
  rp_number: string;
  received_at: string;
  created_at: string;
  grn_items: GRNItem[];
}

const GRNReturnPage = () => {
  const [grns, setGrns] = useState<GRN[]>([]);
  const [returns, setReturns] = useState<any[]>([]);
  const [selectedGRN, setSelectedGRN] = useState<GRN | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [returnData, setReturnData] = useState({
    rpNumber: "",
    returnReason: "",
    returnNotes: "",
    returnItems: [] as any[],
  });

  useEffect(() => {
    fetchGRNs();
    fetchReturns();
  }, []);

  const fetchGRNs = async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    
    if (!user) return;

    const { data: profile } = await supabase
      .from("profiles")
      .select("store_id")
      .eq("id", user?.id)
      .single();

    if (!profile) return;

    try {
      // First get the GRNs records
      const { data: grnsData, error: grnError } = await supabase
        .from("grns")
        .select(
          `
          id, rp_number, received_at, created_at
        `,
        )
        .eq("store_id", profile?.store_id)
        .order("created_at", { ascending: false });

      if (grnError) {
        console.error("Error fetching GRNs:", grnError);
        setGrns([]);
        return;
      }

      if (!grnsData) {
        setGrns([]);
        return;
      }

      // Then get the GRN items with product names
      const grnIds = grnsData.map((grn) => grn.id);
      if (grnIds.length === 0) {
        setGrns(grnsData.map(grn => ({ ...grn, grn_items: [] })));
        return;
      }

      const { data: grnItemsData, error: itemsError } = await supabase
        .from("grn_items")
        .select(
          `
          id, grn_id, po_item_id, product_id, product_name, received_qty, split_locations, is_split,
          purchase_return_items (quantity_returned)
          `,
        )
        .in("grn_id", grnIds);

      if (itemsError) {
        console.error("Error fetching GRN items:", itemsError);
        setGrns(grnsData.map(grn => ({ ...grn, grn_items: [] })));
        return;
      }

      // Get unique PO item IDs to fetch costs
      const poItemIds = [...new Set(grnItemsData?.flatMap(item => item.po_item_id).filter(id => id) || [])];
      
      // Fetch purchase order items to get unit costs
      let poItemCosts: Record<string, number> = {};
      if (poItemIds.length > 0) {
        const { data: poItems, error: poItemsError } = await supabase
          .from("purchase_order_items")
          .select("id, unit_cost, unit_price")
          .in("id", poItemIds);
          
        if (!poItemsError && poItems) {
          poItemCosts = poItems.reduce((acc, item) => {
            // Use unit_cost if available, otherwise use unit_price
            acc[item.id] = item.unit_cost || item.unit_price || 0;
            return acc;
          }, {} as Record<string, number>);
        }
      }

      // Combine the data to match the expected structure
      const combinedGRNs = grnsData.map((grn) => {
        const items =
          grnItemsData?.filter((item) => item.grn_id === grn.id) || [];

        // Transform items to match the expected interface and add cost information
        const transformedItems = items.map((item) => ({
          ...item,
          grn_id: undefined, // Remove grn_id since it's not in the interface
        }));

        return {
          ...grn,
          grn_items: transformedItems,
        };
      });

      // Add cost information to the GRN items
      const grnsWithCosts = combinedGRNs.map(grn => ({
        ...grn,
        grn_items: grn.grn_items.map(item => ({
          ...item,
          unit_cost: poItemCosts[item.po_item_id] || 0
        }))
      }));

      setGrns(grnsWithCosts || []);
    } catch (error) {
      console.error("Unexpected error in fetchGRNs:", error);
      setGrns([]);
    }
  };

  const fetchReturns = async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    
    if (!user) return;

    const { data: profile } = await supabase
      .from("profiles")
      .select("store_id")
      .eq("id", user?.id)
      .single();

    if (!profile) return;

    try {
      // First get the GRNs for the store to get their IDs
      const { data: grnIds, error: grnError } = await supabase
        .from("grns")
        .select("id")
        .eq("store_id", profile?.store_id);

      if (grnError) {
        console.error("Error fetching GRN IDs:", grnError);
        setReturns([]);
        return;
      }

      if (!grnIds || grnIds.length === 0) {
        setReturns([]);
        return;
      }

      const { data, error } = await supabase
        .from("purchase_returns")
        .select(
          `id, vendor_name, total_return_amount, return_reason, created_at, grns (rp_number)`
        )
        .in("grn_id", grnIds.map(g => g.id))
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching returns:", error);
        setReturns([]);
        return;
      }

      setReturns(data || []);
    } catch (error) {
      console.error("Unexpected error in fetchReturns:", error);
      setReturns([]);
    }
  };

  // Logic: Hide GRNs that have 0 remaining items (all items have been fully returned)
  const filteredGRNs = useMemo(() => {
    return grns.filter((grn) => {
      // Check if there are any items in this GRN that still have quantity available to return
      const hasReturnableItems = grn.grn_items.some((item) => {
        const totalReturned =
          item.purchase_return_items?.reduce(
            (sum, r) => sum + r.quantity_returned,
            0,
          ) || 0;

        // If there are still items that can be returned (original quantity > returned quantity)
        return item.received_qty > totalReturned;
      });

      const matchesSearch =
        grn.rp_number.toLowerCase().includes(searchTerm.toLowerCase());

      // Show the GRN if it has returnable items AND it matches the search
      return hasReturnableItems && matchesSearch;
    });
  }, [grns, searchTerm]);

  const handleOpenReturnDialog = (grn: GRN) => {
    const itemsToReturn = grn.grn_items
      .map((item) => {
        const alreadyReturned =
          item.purchase_return_items?.reduce(
            (sum, r) => sum + r.quantity_returned,
            0,
          ) || 0;
        return {
          grnItemId: item.id,
          productName: item.product_name,
          quantityReturned: 0,
          maxQuantity: item.received_qty - alreadyReturned,
          splitLocations: item.split_locations,
          isSplit: item.is_split,
        };
      })
      .filter((i) => i.maxQuantity > 0); // CRITICAL: Only show items that have stock left

    setSelectedGRN(grn);
    setReturnData({
      rpNumber: grn.rp_number,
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

    if (!user) return;

    // Get user profile to access store_id
    const { data: profile } = await supabase
      .from("profiles")
      .select("store_id")
      .eq("id", user.id)
      .single();

    if (!profile) return;

    const activeItems = returnData.returnItems.filter(
      (i) => i.quantityReturned > 0,
    );

    if (activeItems.length === 0 || !returnData.returnReason) {
      return alert("Select items and reason.");
    }

    // 1. Calculate total refund
    let totalRefund = 0;
    activeItems.forEach((item) => {
      const original = selectedGRN?.grn_items.find(
        (gi) => gi.id === item.grnItemId,
      );
      totalRefund += (original?.unit_cost || 0) * item.quantityReturned;
    });

    // 2. Insert the main return record
    const { data: retRec, error: returnError } = await supabase
      .from("purchase_returns")
      .insert({
        grn_id: selectedGRN!.id,
        vendor_name: "Vendor", // Using generic vendor name since store users shouldn't see specific vendor details
        return_reason: returnData.returnReason,
        return_notes: returnData.returnNotes,
        processed_by: user?.id,
        total_return_amount: totalRefund,
      })
      .select()
      .single();

    if (returnError) return alert(returnError.message);

    // 3. Process each item: Create Return Item Record and update inventory directly
    for (const item of activeItems) {
      // Get the product_id for this GRN item
      const grnItem = selectedGRN?.grn_items.find(
        (gi) => gi.id === item.grnItemId,
      );
      const productId = grnItem?.product_id;

      if (productId) {
        // Create the link record first
        await supabase.from("purchase_return_items").insert({
          return_id: retRec.id,
          grn_item_id: item.grnItemId,
          product_id: productId,
          product_name: item.productName,
          quantity_returned: item.quantityReturned,
          unit_cost: grnItem?.unit_cost || 0,
          item_return_amount: (grnItem?.unit_cost || 0) * item.quantityReturned,
        });

        // Handle inventory removal based on split locations if present
        if (grnItem?.is_split && grnItem?.split_locations) {
          // For split items, we need to proportionally remove from each warehouse based on the quantity being returned
          // Calculate the ratio of items being returned vs total items in this GRN item
          const returnRatio = item.quantityReturned / grnItem.received_qty;

          for (const splitLocation of grnItem.split_locations) {
            // Calculate how many of this specific split location's items should be returned
            const itemsFromThisLocation = Math.round(splitLocation.qty * returnRatio);

            if (itemsFromThisLocation > 0) {
              // Update warehouse-specific inventory
              // Note: splitLocation has warehouse_id field based on the schema you provided
              const { data: warehouseInventory, error: warehouseFetchError } = await supabase
                .from("warehouse_inventory")
                .select("qty, extra_qty")
                .eq("product_id", productId)
                .eq("warehouse_id", splitLocation.warehouse_id)  // Use warehouse_id instead of location
                .single();

              if (!warehouseFetchError && warehouseInventory) {
                // Calculate new quantities after return
                let newQty = warehouseInventory.qty;
                let newExtraQty = warehouseInventory.extra_qty;

                // Reduce the appropriate quantity based on what was returned
                if (itemsFromThisLocation <= newQty) {
                  newQty -= itemsFromThisLocation;
                } else {
                  // If itemsFromThisLocation > newQty, reduce extra_qty as well
                  const remainingQty = itemsFromThisLocation - newQty;
                  newQty = 0;
                  newExtraQty = Math.max(0, newExtraQty - remainingQty);
                }

                // Update warehouse inventory
                const { error: warehouseUpdateError } = await supabase
                  .from("warehouse_inventory")
                  .update({
                    qty: newQty,
                    extra_qty: newExtraQty,
                    updated_at: new Date().toISOString()
                  })
                  .eq("product_id", productId)
                  .eq("warehouse_id", splitLocation.warehouse_id);  // Use warehouse_id instead of location

                if (warehouseUpdateError) {
                  console.error("Error updating warehouse inventory:", warehouseUpdateError);
                }
              } else {
                console.error("Error fetching warehouse inventory:", warehouseFetchError);
              }
            }
          }
          // Main product stock will be handled by the database trigger when purchase_return_items is inserted
        } else {
          // For non-split items, main product stock will be handled by the database trigger when purchase_return_items is inserted
        }
      }
    }

    // 4. Create payment-out log entry for the refund
    await supabase.from("payment_out_log").insert({
      grn_return_id: retRec.id, // Custom field for GRN returns
      vendor_name: "Vendor", // Using generic vendor name since store users shouldn't see specific vendor details 
      total_payable: totalRefund,
      amount_paid: totalRefund,
      remaining_balance: 0,
      cash_amount: totalRefund, 
      bank_amount: 0,
      status: "paid",
      payment_ref: `Return Refund for GRN #${returnData.rpNumber}`,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    // 4.1 Add warehouse inventory logs for returned items
    for (const item of activeItems) {
      const grnItem = selectedGRN?.grn_items.find(
        (gi) => gi.id === item.grnItemId,
      );
      
      if (grnItem?.is_split && grnItem?.split_locations) {
        // For split items, calculate proportional returns and log for each warehouse
        const returnRatio = item.quantityReturned / grnItem.received_qty;
        
        for (const splitLocation of grnItem.split_locations) {
          const itemsFromThisLocation = Math.round(splitLocation.qty * returnRatio);
          
          if (itemsFromThisLocation > 0) {
            await supabase.from("warehouse_inventory_logs").insert({
              warehouse_id: splitLocation.warehouse_id,  // Use warehouse_id instead of location
              store_id: null, // This is a return, not tied to a specific store
              grn_id: selectedGRN?.id,
              grn_item_id: item.grnItemId,
              product_id: grnItem.product_id,
              qty_removed: itemsFromThisLocation, // Logging the actual quantity removed from this location
              is_extra: false,
              notes: `GRN Return: ${returnData.returnReason}`,
              created_at: new Date().toISOString()
            });
          }
        }
      } else {
        // Log the return for non-split items
        await supabase.from("warehouse_inventory_logs").insert({
          warehouse_id: profile?.store_id, // Using store_id as the default warehouse
          store_id: null,
          grn_id: selectedGRN?.id,
          grn_item_id: item.grnItemId,
          product_id: grnItem?.product_id,
          qty_removed: item.quantityReturned, // Logging as removed since it's a return
          is_extra: false,
          notes: `GRN Return: ${returnData.returnReason}`,
          created_at: new Date().toISOString()
        });
      }
    }

    // 5. Update the original GRN items to reflect the returned quantities
    for (const item of activeItems) {
      const originalItem = selectedGRN?.grn_items.find(
        (gi) => gi.id === item.grnItemId,
      );
      if (originalItem) {
        const newQuantity = originalItem.received_qty - item.quantityReturned;

        if (newQuantity <= 0) {
          // If quantity becomes 0 or negative, delete the item
          const { error: deleteError } = await supabase
            .from("grn_items")
            .delete()
            .eq("id", item.grnItemId);

          if (deleteError) {
            console.error("Error deleting GRN item:", deleteError);
          }
        } else {
          // Otherwise, update the quantity
          const { error: updateError } = await supabase
            .from("grn_items")
            .update({ received_qty: newQuantity })
            .eq("id", item.grnItemId);

          if (updateError) {
            console.error("Error updating GRN item:", updateError);
          }
        }
      }
    }

    // 6. Update local state & close
    setIsDialogOpen(false);
    fetchGRNs(); // This re-fetches and triggers your filteredGRNs memo
    fetchReturns();
    alert("Success: Inventory updated and return logged.");
  };

  return (
    <div className="container mx-auto py-10 px-4 bg-white min-h-screen text-black">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end border-b-4 border-black pb-6 mb-8 gap-4">
        <div>
          <h1 className="text-6xl font-black uppercase italic tracking-tighter leading-none">
            GRN Returns
          </h1>
          <p className="font-bold text-gray-500 uppercase tracking-widest mt-2 flex items-center gap-2 text-xs">
            <Package size={14} /> Returning received goods & adjusting inventory
          </p>
        </div>
        <div className="relative w-full md:w-96">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 text-black"
            size={20}
          />
          <input
            placeholder="SEARCH RP #..."
            className="w-full pl-10 py-4 border-2 border-black font-black uppercase text-sm outline-none focus:bg-gray-50"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* LEFT: RETURNABLE GRNs */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-black text-white p-3 font-black uppercase text-xs tracking-widest flex justify-between">
            <span>Returnable GRNs</span>
            <span>Total: {filteredGRNs.length}</span>
          </div>
          <div className="border-2 border-black overflow-hidden bg-white">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b-2 border-black uppercase text-[10px] font-black bg-gray-100">
                  <th className="p-4 border-r border-black/10">Date</th>
                  <th className="p-4 border-r border-black/10">RP #</th>
                  <th className="p-4 border-r border-black/10">ID</th>
                  <th className="p-4 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5">
                {filteredGRNs.map((grn) => (
                  <tr
                    key={grn.id}
                    className="hover:bg-gray-50 font-bold text-sm"
                  >
                    <td className="p-4 whitespace-nowrap text-xs text-gray-500">
                      {new Date(grn.created_at).toLocaleDateString()}
                    </td>
                    <td className="p-4 font-black uppercase">
                      {grn.rp_number}
                    </td>
                    <td className="p-4 uppercase truncate max-w-[150px]">
                      {grn.id.substring(0, 8)}...
                    </td>
                    <td className="p-4 text-center">
                      <button
                        onClick={() => handleOpenReturnDialog(grn)}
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
                  <span>{r.grns?.rp_number}</span>
                  <span className="text-blue-600">
                    Rs {r.total_return_amount}
                  </span>
                </div>
                <div className="flex justify-between text-[10px] font-bold text-gray-500 uppercase">
                  <span>{r.vendor_name}</span>
                  <span>{new Date(r.created_at).toLocaleDateString()}</span>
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
            <h2 className="text-xl font-bold uppercase">Process GRN Return</h2>
            <span className="bg-white text-black px-2 py-1 font-bold text-sm">
              #{returnData.rpNumber}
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
                  <SelectTrigger className="border border-black-300 rounded text-white h-10 font-normal text-sm">
                    <SelectValue placeholder="Select Reason" />
                  </SelectTrigger>
                  <SelectContent className="border border-gray-300 font-normal">
                    <SelectItem value="defective">Defective Item</SelectItem>
                    <SelectItem value="excess_delivery">Excess Delivery</SelectItem>
                    <SelectItem value="wrong_product">Wrong Product</SelectItem>
                    <SelectItem value="quality_issue">Quality Issue</SelectItem>
                    <SelectItem value="vendor_error">Vendor Error</SelectItem>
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
                      {item.isSplit && (
                        <p className="text-xs text-blue-600 mt-1">
                          Split across warehouses
                        </p>
                      )}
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
                            (selectedGRN?.grn_items.find(
                              (gi) => gi.id === item.grnItemId,
                            )?.unit_cost || 0) * item.quantityReturned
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

export default GRNReturnPage;