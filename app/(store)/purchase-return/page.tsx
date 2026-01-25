"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Plus, Package, DollarSign, Calendar, User, Receipt } from "lucide-react";

interface GRN {
  id: string;
  rp_number: string;
  vendor_name: string;
  received_at: string;
  grn_items: Array<{
    id: string;
    product_name: string;
    received_qty: number;
    unit_cost: number;
  }>;
}

interface PurchaseReturn {
  id: string;
  rp_number: string;
  vendor_name: string;
  total_return_amount: number;
  return_reason: string;
  created_at: string;
}

const PurchaseReturnPage = () => {
  const [grns, setGrns] = useState<GRN[]>([]);
  const [returns, setReturns] = useState<PurchaseReturn[]>([]);
  const [selectedGrn, setSelectedGrn] = useState<GRN | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [filteredGrns, setFilteredGrns] = useState<GRN[]>([]);
  const [filteredReturns, setFilteredReturns] = useState<PurchaseReturn[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [returnData, setReturnData] = useState({
    grnId: "",
    rpNumber: "",
    vendorName: "",
    returnReason: "",
    returnNotes: "",
    returnItems: [] as Array<{
      grnItemId: string;
      productName: string;
      quantityReturned: number;
      maxQuantity: number;
    }>
  });

  useEffect(() => {
    fetchGrns();
    fetchReturns();
  }, []);

  useEffect(() => {
    filterGrns();
    filterReturns();
  }, [searchTerm, grns, returns]);

  const fetchGrns = async () => {
    try {
      const supabase = createClient();

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from("profiles")
        .select("store_id")
        .eq("id", user.id)
        .single();

      if (!profile) return;

      const { data, error } = await supabase
        .from("grns")
        .select(`
          id,
          rp_number,
          vendor_name,
          received_at,
          grn_items (
            id,
            product_name,
            received_qty,
            unit_cost
          )
        `)
        .eq("store_id", profile.store_id)
        .order("received_at", { ascending: false });

      if (error) throw error;

      setGrns(data || []);
    } catch (error) {
      console.error("Error fetching GRNs:", error);
    }
  };

  const fetchReturns = async () => {
    try {
      const supabase = createClient();

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from("profiles")
        .select("store_id")
        .eq("id", user.id)
        .single();

      if (!profile) return;

      // First get the GRNs for the store to get their IDs
      const { data: grnsData, error: grnsError } = await supabase
        .from("grns")
        .select("id, rp_number, vendor_name")
        .eq("store_id", profile.store_id);

      if (grnsError) throw grnsError;

      // Get purchase returns
      const { data: returnsData, error } = await supabase
        .from("purchase_returns")
        .select(`
          id,
          grn_id,
          return_reason,
          total_return_amount,
          created_at
        `)
        .in("grn_id", grnsData.map(grn => grn.id))
        .order("created_at", { ascending: false });

      if (error) throw error;

      // Combine the data to match the PurchaseReturn interface
      const combinedData = returnsData.map(returnItem => {
        const grnInfo = grnsData.find(grn => grn.id === returnItem.grn_id);
        return {
          ...returnItem,
          rp_number: grnInfo?.rp_number || '',
          vendor_name: grnInfo?.vendor_name || ''
        };
      });

      setReturns(combinedData || []);
    } catch (error) {
      console.error("Error fetching returns:", error);
    }
  };

  const filterGrns = () => {
    if (!searchTerm) {
      setFilteredGrns(grns);
      return;
    }

    const filtered = grns.filter(grn =>
      grn.rp_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      grn.vendor_name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    setFilteredGrns(filtered);
  };

  const filterReturns = () => {
    if (!searchTerm) {
      setFilteredReturns(returns);
      return;
    }

    const filtered = returns.filter(ret =>
      ret.rp_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ret.vendor_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ret.return_reason.toLowerCase().includes(searchTerm.toLowerCase())
    );

    setFilteredReturns(filtered);
  };

  const handleSearchGrn = (rpNumber: string) => {
    const foundGrn = grns.find(grn => grn.rp_number === rpNumber);
    if (foundGrn) {
      setSelectedGrn(foundGrn);
      setReturnData({
        ...returnData,
        grnId: foundGrn.id,
        rpNumber: foundGrn.rp_number,
        vendorName: foundGrn.vendor_name,
        returnItems: foundGrn.grn_items.map(item => ({
          grnItemId: item.id,
          productName: item.product_name,
          quantityReturned: 0,
          maxQuantity: item.received_qty
        }))
      });
      setIsDialogOpen(true);
    } else {
      alert("GRN not found!");
    }
  };

  const handleQuantityChange = (index: number, value: number) => {
    const updatedItems = [...returnData.returnItems];
    const maxQty = updatedItems[index].maxQuantity;

    if (value <= maxQty) {
      updatedItems[index].quantityReturned = Math.max(0, value);
      setReturnData({ ...returnData, returnItems: updatedItems });
    }
  };

  const handleSubmitReturn = async () => {
    try {
      const supabase = createClient();

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Prepare return items data
      const returnItemsData = returnData.returnItems
        .filter(item => item.quantityReturned > 0) // Only include items with quantity > 0
        .map(item => ({
          grn_item_id: item.grnItemId,
          product_id: "", // This would need to be retrieved from the GRN item
          product_name: item.productName,
          quantity_returned: item.quantityReturned,
          unit_cost: selectedGrn?.grn_items.find(i => i.id === item.grnItemId)?.unit_cost || 0,
          item_return_amount: item.quantityReturned * (selectedGrn?.grn_items.find(i => i.id === item.grnItemId)?.unit_cost || 0)
        }));

      if (returnItemsData.length === 0) {
        alert("Please select at least one item with quantity to return.");
        return;
      }

      // Insert purchase return record
      const { data: returnRecord, error: returnError } = await supabase
        .from("purchase_returns")
        .insert({
          grn_id: returnData.grnId,
          vendor_name: returnData.vendorName,
          return_reason: returnData.returnReason,
          return_notes: returnData.returnNotes,
          processed_by: user.id
        })
        .select()
        .single();

      if (returnError) throw returnError;

      // Insert return items
      if (returnItemsData.length > 0) {
        const { error: itemsError } = await supabase
          .from("purchase_return_items")
          .insert(returnItemsData.map(item => ({
            return_id: returnRecord.id,
            grn_item_id: item.grn_item_id,
            product_id: "", // Need to get this from the GRN item
            product_name: item.product_name,
            quantity_returned: item.quantity_returned,
            unit_cost: item.unit_cost,
            item_return_amount: item.item_return_amount
          })));

        if (itemsError) throw itemsError;
      }

      alert("Return processed successfully!");
      setIsDialogOpen(false);
      setReturnData({
        grnId: "",
        rpNumber: "",
        vendorName: "",
        returnReason: "",
        returnNotes: "",
        returnItems: []
      });
      setSelectedGrn(null);

      // Refresh data
      fetchGrns();
      fetchReturns();
    } catch (error) {
      console.error("Error processing return:", error);
      alert("Error processing return: " + (error as Error).message);
    }
  };

  const grnColumns = [
    {
      accessorKey: "rp_number",
      header: "RP Number",
    },
    {
      accessorKey: "vendor_name",
      header: "Vendor",
    },
    {
      accessorKey: "received_at",
      header: "Received Date",
      cell: ({ row }: { row: any }) => (
        <div>
          {new Date(row.original.received_at).toLocaleDateString()}
        </div>
      ),
    },
    {
      header: "Actions",
      cell: ({ row }: { row: any }) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setSelectedGrn(row.original);
            setReturnData({
              ...returnData,
              grnId: row.original.id,
              rpNumber: row.original.rp_number,
              vendorName: row.original.vendor_name,
              returnItems: row.original.grn_items.map((item: any) => ({
                grnItemId: item.id,
                productName: item.product_name,
                quantityReturned: 0,
                maxQuantity: item.received_qty
              }))
            });
            setIsDialogOpen(true);
          }}
        >
          <Package className="h-4 w-4 mr-2" />
          Return
        </Button>
      ),
    },
  ];

  const returnsColumns = [
    {
      accessorKey: "rp_number",
      header: "RP Number",
    },
    {
      accessorKey: "vendor_name",
      header: "Vendor",
    },
    {
      accessorKey: "total_return_amount",
      header: "Return Amount",
      cell: ({ row }: { row: any }) => (
        <div>
          ₹{row.original.total_return_amount.toLocaleString('en-IN')}
        </div>
      ),
    },
    {
      accessorKey: "return_reason",
      header: "Reason",
    },
    {
      accessorKey: "created_at",
      header: "Date",
      cell: ({ row }: { row: any }) => (
        <div>
          {new Date(row.original.created_at).toLocaleDateString()}
        </div>
      ),
    },
  ];

  return (
    <div className="container mx-auto py-6 px-4 sm:px-6 lg:px-8">
      <Card className="shadow-lg">
        <CardHeader className="border-b">
          <CardTitle className="text-2xl font-bold text-gray-800">
            Purchase Returns
          </CardTitle>
          <p className="text-sm text-gray-600 mt-2">
            Process returns for purchased items
          </p>
        </CardHeader>
        <CardContent className="p-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Search and Process Return Section */}
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Package className="h-5 w-5" />
                    Process New Return
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex gap-2">
                      <Input
                        placeholder="Enter RP number..."
                        value={returnData.rpNumber}
                        onChange={(e) => setReturnData({...returnData, rpNumber: e.target.value})}
                        className="flex-1"
                      />
                      <Button
                        onClick={() => handleSearchGrn(returnData.rpNumber)}
                        disabled={!returnData.rpNumber.trim()}
                      >
                        <Search className="h-4 w-4 mr-2" />
                        Search
                      </Button>
                    </div>

                    {selectedGrn && (
                      <div className="mt-4 p-4 bg-gray-50 rounded-lg">
                        <h3 className="font-semibold text-gray-800 mb-2">GRN Details:</h3>
                        <p><span className="font-medium">RP Number:</span> {selectedGrn.rp_number}</p>
                        <p><span className="font-medium">Vendor:</span> {selectedGrn.vendor_name}</p>
                        <p><span className="font-medium">Received Date:</span> {new Date(selectedGrn.received_at).toLocaleDateString()}</p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Recent GRNs */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Receipt className="h-5 w-5" />
                    Recent GRNs
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="relative mb-4">
                    <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                    <Input
                      placeholder="Search GRNs..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-8"
                    />
                  </div>
                  <div className="rounded-md border max-h-96 overflow-y-auto">
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50 sticky top-0">
                          <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                              RP Number
                            </th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                              Vendor
                            </th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                              Received Date
                            </th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                              Actions
                            </th>
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                          {filteredGrns.slice(0, 10).map((grn, index) => (
                            <tr key={index}>
                              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                {grn.rp_number}
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                {grn.vendor_name}
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                {new Date(grn.received_at).toLocaleDateString()}
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap text-sm">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    setSelectedGrn(grn);
                                    setReturnData({
                                      ...returnData,
                                      grnId: grn.id,
                                      rpNumber: grn.rp_number,
                                      vendorName: grn.vendor_name,
                                      returnItems: grn.grn_items.map((item: any) => ({
                                        grnItemId: item.id,
                                        productName: item.product_name,
                                        quantityReturned: 0,
                                        maxQuantity: item.received_qty
                                      }))
                                    });
                                    setIsDialogOpen(true);
                                  }}
                                >
                                  <Package className="h-4 w-4 mr-2" />
                                  Return
                                </Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Returns History */}
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <DollarSign className="h-5 w-5" />
                    Return History
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="rounded-md border">
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                              RP Number
                            </th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                              Vendor
                            </th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                              Return Amount
                            </th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                              Reason
                            </th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                              Date
                            </th>
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                          {filteredReturns.map((ret, index) => (
                            <tr key={index}>
                              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                {ret.rp_number}
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                {ret.vendor_name}
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                ₹{ret.total_return_amount.toLocaleString('en-IN')}
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                {ret.return_reason}
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                {new Date(ret.created_at).toLocaleDateString()}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Return Processing Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Process Return for GRN #{returnData.rpNumber}</DialogTitle>
          </DialogHeader>

          {selectedGrn && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="returnReason">Return Reason</Label>
                  <Select
                    value={returnData.returnReason}
                    onValueChange={(value) => setReturnData({...returnData, returnReason: value})}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select reason" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="defective">Defective</SelectItem>
                      <SelectItem value="excess_delivery">Excess Delivery</SelectItem>
                      <SelectItem value="wrong_product">Wrong Product</SelectItem>
                      <SelectItem value="quality_issue">Quality Issue</SelectItem>
                      <SelectItem value="vendor_error">Vendor Error</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="returnNotes">Return Notes</Label>
                  <Input
                    id="returnNotes"
                    value={returnData.returnNotes}
                    onChange={(e) => setReturnData({...returnData, returnNotes: e.target.value})}
                    placeholder="Additional notes about the return..."
                  />
                </div>
              </div>

              <div>
                <h3 className="font-semibold text-lg mb-4">Items to Return</h3>
                <div className="space-y-4">
                  {returnData.returnItems.map((item, index) => (
                    <div key={index} className="border rounded-lg p-4">
                      <div className="flex justify-between items-center mb-2">
                        <h4 className="font-medium">{item.productName}</h4>
                        <span className="text-sm text-gray-500">Available: {item.maxQuantity}</span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <Label>Quantity to Return</Label>
                          <Input
                            type="number"
                            min="0"
                            max={item.maxQuantity}
                            value={item.quantityReturned}
                            onChange={(e) => handleQuantityChange(index, parseInt(e.target.value) || 0)}
                            className="w-full"
                          />
                        </div>
                        <div className="flex items-end">
                          <span className="text-sm font-medium">
                            Amount: ₹{(item.quantityReturned * (selectedGrn.grn_items.find(i => i.id === item.grnItemId)?.unit_cost || 0)).toFixed(2)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4">
                <Button
                  variant="outline"
                  onClick={() => setIsDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleSubmitReturn}
                  disabled={returnData.returnItems.every(item => item.quantityReturned === 0)}
                >
                  Process Return
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PurchaseReturnPage;