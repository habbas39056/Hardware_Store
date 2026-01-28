"use client";

import React, { useState, useRef, ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { createGRN } from "@/app/actions/grn-actions";
import { getPendingPOsForGRN } from "@/app/actions/grn-actions";
import { PurchaseOrder, PurchaseOrderItem, Store } from "@/types/supabase";
import { toast } from "sonner";
import { uploadGRNImage, validateGRNImageFile } from "@/lib/utils/grn-storage";
import { createClient } from "@/lib/supabase/client";

// Extended interface for POs that include their items
interface PurchaseOrderWithItems extends PurchaseOrder {
  purchase_order_items?: PurchaseOrderItem[];
}

interface NewReceivePurchaseFormProps {
  initialPoId?: string;
  onClose?: () => void;
}

interface ExtraItem {
  id: string;
  product_name: string;
  quantity: number;
  unit: string;
  notes?: string;
}

interface SplitLocation {
  location: string;
  qty: number;
}

export default function NewReceivePurchaseForm({
  initialPoId,
  onClose,
}: NewReceivePurchaseFormProps) {
  const router = useRouter();
  const [selectedPO, setSelectedPO] = useState<PurchaseOrderWithItems | null>(
    initialPoId ? null : null,
  );
  const [poItems, setPoItems] = useState<PurchaseOrderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Form state
  const [rpNumber, setRpNumber] = useState(
    initialPoId
      ? `GRN-${initialPoId.substring(0, 8)}-${new Date()
          .toISOString()
          .split("T")[0]
          .replace(/-/g, "")}`
      : "",
  );
  const [receivedDate, setReceivedDate] = useState(
    new Date().toISOString().split("T")[0],
  );
  const [driverName, setDriverName] = useState("");
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [receivedQuantities, setReceivedQuantities] = useState<
    Record<string, number>
  >({});
  const [extraItems, setExtraItems] = useState<ExtraItem[]>([]);
  const [splitInventory, setSplitInventory] = useState<
    Record<string, SplitLocation[]>
  >({});
  const [showSplitModal, setShowSplitModal] = useState<string | null>(null);
  const [warehouses, setWarehouses] = useState<Store[]>([]);
  const [loadingWarehouses, setLoadingWarehouses] = useState(false);

  // Image states
  const [driverImagePreview, setDriverImagePreview] = useState<string | null>(
    null,
  );
  const [vehicleImagePreview, setVehicleImagePreview] = useState<string | null>(
    null,
  );
  const [driverImageFile, setDriverImageFile] = useState<File | null>(null);
  const [vehicleImageFile, setVehicleImageFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [driverImageUrl, setDriverImageUrl] = useState<string | null>(null);
  const [vehicleImageUrl, setVehicleImageUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fileInputDriverRef = useRef<HTMLInputElement>(null);
  const fileInputVehicleRef = useRef<HTMLInputElement>(null);

  // Load warehouses - get them from warehouse users
  const loadWarehouses = async () => {
    setLoadingWarehouses(true);
    try {
      const supabase = await createClient();

      // Get stores that have warehouse users assigned to them
      const { data: warehouseUsers, error: usersError } = await supabase
        .from("profiles")
        .select(
          `
          id,
          full_name,
          warehouse_id
        `,
        )
        .eq("role", "warehouse")
        .order("full_name", { ascending: true });

      if (usersError) {
        console.error("Error loading warehouse users:", usersError);
        toast.error("Failed to load warehouse users");

        // Fallback: load all stores if warehouse users query fails
        const { data: storesData, error: storesError } = await supabase
          .from("stores")
          .select("*")
          .order("name", { ascending: true });

        if (storesError) {
          console.error("Error loading stores:", storesError);
          toast.error("Failed to load warehouses");
        } else {
          setWarehouses(storesData || []);
        }
      } else {
        // Use warehouse user names as the warehouse options
        // Each warehouse user represents an independent warehouse
        const warehouseOptions = warehouseUsers
          .map((user) => ({
            id: user.id, // Use the user profile ID as the identifier for this "warehouse"
            name: user.full_name || `Warehouse User ${user.id.substring(0, 8)}`,
            location: "", // Could be extended with more details if needed
            created_at: new Date().toISOString(), // Add required field
          }))
          .filter((wh) => wh.id); // Filter out entries without an ID

        setWarehouses(warehouseOptions);
      }
    } catch (error) {
      console.error("Error loading warehouses:", error);
      toast.error("Failed to load warehouses");
    } finally {
      setLoadingWarehouses(false);
    }
  };

  // Load pending POs if initial PO ID is not provided
  React.useEffect(() => {
    if (!initialPoId) {
      loadPendingPOs();
    } else {
      // If initial PO ID is provided, load that specific PO's items
      loadPOItems(initialPoId);
    }
    // Load warehouses as well
    loadWarehouses();
  }, [initialPoId]);

  const loadPendingPOs = async () => {
    setLoading(true);
    try {
      const result = await getPendingPOsForGRN();
      if (result.success && result.purchaseOrders) {
        setPoOptions(result.purchaseOrders);

        // Set the first PO as selected if we have one
        if (result.purchaseOrders.length > 0) {
          // Since purchaseOrders from getPendingPOsForGRN has items included, we can use it directly
          const firstPO = result.purchaseOrders[0];
          setSelectedPO(firstPO);
          setPoItems(firstPO.purchase_order_items || []);

          // Initialize received quantities to 0 for all items
          const initialQuantities: Record<string, number> = {};
          firstPO.purchase_order_items?.forEach((item: PurchaseOrderItem) => {
            initialQuantities[item.id] = 0;
          });
          setReceivedQuantities(initialQuantities);

          // Set the RP number based on the selected PO if not already set
          if (!rpNumber) {
            setRpNumber(
              `GRN-${firstPO.id.substring(0, 8)}-${new Date()
                .toISOString()
                .split("T")[0]
                .replace(/-/g, "")}`,
            );
          }
        }
      } else {
        toast.error("Failed to load pending purchase orders: " + result.error);
      }
    } catch (error) {
      toast.error("Error loading purchase orders");
    } finally {
      setLoading(false);
    }
  };

  const loadPOItems = async (poId: string) => {
    setLoading(true);
    try {
      // Load all pending POs for the dropdown options
      const pendingResult = await getPendingPOsForGRN();
      if (pendingResult.success && pendingResult.purchaseOrders) {
        setPoOptions(pendingResult.purchaseOrders);
      }

      // Load the specific PO by ID regardless of status
      const supabase = await createClient();

      const { data: selectedPO, error: poError } = await supabase
        .from("purchase_orders")
        .select(
          `
          id,
          created_at,
          status,
          admin_note,
          purchase_order_items (
            id,
            product_id,
            product_name,
            requested_qty,
            approved_qty,
            received_qty
          )
        `,
        )
        .eq("id", poId)
        .single();

      if (poError || !selectedPO) {
        toast.error("Selected purchase order not found");
        setLoading(false);
        return;
      }

      setSelectedPO(selectedPO as PurchaseOrderWithItems);
      setPoItems(selectedPO.purchase_order_items || []);

      // Initialize received quantities to 0 for all items
      const initialQuantities: Record<string, number> = {};
      selectedPO.purchase_order_items?.forEach((item: PurchaseOrderItem) => {
        initialQuantities[item.id] = 0;
      });
      setReceivedQuantities(initialQuantities);

      // Set the RP number based on the selected PO
      if (!rpNumber) {
        setRpNumber(
          `GRN-${selectedPO.id.substring(0, 8)}-${new Date()
            .toISOString()
            .split("T")[0]
            .replace(/-/g, "")}`,
        );
      }
    } catch (error) {
      toast.error("Error loading PO items");
    } finally {
      setLoading(false);
    }
  };

  // State for PO options
  const [poOptions, setPoOptions] = useState<PurchaseOrderWithItems[]>([]);

  const handlePOChange = (e: ChangeEvent<HTMLSelectElement>) => {
    const poId = e.target.value;
    if (poId) {
      const selected = poOptions.find((po) => po.id === poId);
      if (selected) {
        setSelectedPO(selected);
        setPoItems(selected.purchase_order_items || []);

        // Reset received quantities when PO changes
        const initialQuantities: Record<string, number> = {};
        selected.purchase_order_items?.forEach((item: PurchaseOrderItem) => {
          initialQuantities[item.id] = 0;
        });
        setReceivedQuantities(initialQuantities);

        // Update the RP number based on the selected PO
        setRpNumber(
          `GRN-${selected.id.substring(0, 8)}-${new Date()
            .toISOString()
            .split("T")[0]
            .replace(/-/g, "")}`,
        );
      }
    }
  };

  const handleReceivedQuantityChange = (itemId: string, value: string) => {
    const numValue = parseInt(value) || 0;
    setReceivedQuantities((prev) => ({
      ...prev,
      [itemId]: numValue,
    }));
  };

  const addExtraItem = () => {
    const newItem: ExtraItem = {
      id: Date.now().toString(),
      product_name: "",
      quantity: 0,
      unit: "",
    };
    setExtraItems([...extraItems, newItem]);
  };

  const updateExtraItem = (
    id: string,
    field: keyof ExtraItem,
    value: string | number,
  ) => {
    setExtraItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item)),
    );
  };

  const removeExtraItem = (id: string) => {
    setExtraItems((prev) => prev.filter((item) => item.id !== id));
  };

  const toggleSplitModal = (itemId: string) => {
    if (showSplitModal === itemId) {
      setShowSplitModal(null);
    } else {
      setShowSplitModal(itemId);
    }
  };

  const handleSplitLocationChange = (
    itemId: string,
    index: number,
    field: keyof SplitLocation,
    value: string,
  ) => {
    setSplitInventory((prev) => {
      const currentSplits = prev[itemId] || [];
      const updatedSplits = [...currentSplits];

      if (updatedSplits[index]) {
        updatedSplits[index] = {
          ...updatedSplits[index],
          [field]: field === "qty" ? parseInt(value) || 0 : value,
        };
      } else {
        updatedSplits[index] = {
          location: "",
          qty: 0,
        };
        (updatedSplits[index] as any)[field] =
          field === "qty" ? parseInt(value) || 0 : value;
      }

      return {
        ...prev,
        [itemId]: updatedSplits,
      };
    });
  };

  const addSplitLocation = (itemId: string) => {
    setSplitInventory((prev) => {
      const currentSplits = prev[itemId] || [];
      return {
        ...prev,
        [itemId]: [...currentSplits, { location: "", qty: 0 }],
      };
    });
  };

  const removeSplitLocation = (itemId: string, index: number) => {
    setSplitInventory((prev) => {
      const currentSplits = prev[itemId] || [];
      const updatedSplits = currentSplits.filter((_, i) => i !== index);
      return {
        ...prev,
        [itemId]: updatedSplits,
      };
    });
  };

  const calculateTotalSplitQty = (itemId: string) => {
    const splits = splitInventory[itemId] || [];
    return splits.reduce((total, split) => total + split.qty, 0);
  };

  const handleSplitSave = (itemId: string) => {
    const totalSplit = calculateTotalSplitQty(itemId);

    let receivedQty = 0;
    if (itemId.startsWith("extra-")) {
      const extraItem = extraItems.find(
        (item) => `extra-${item.id}` === itemId,
      );
      receivedQty = extraItem?.quantity || 0;
    } else {
      receivedQty = receivedQuantities[itemId] || 0;
    }

    if (totalSplit !== receivedQty) {
      toast.error(
        `Total split quantity (${totalSplit}) must equal received quantity (${receivedQty})`,
      );
      return;
    }

    setShowSplitModal(null);
    toast.success("Split inventory saved successfully");
  };

  const handleImageUpload = async (
    e: ChangeEvent<HTMLInputElement>,
    type: "driver" | "vehicle",
  ) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];

      // Validate file type and size using our utility
      const validation = validateGRNImageFile(file, 10);
      if (!validation.isValid) {
        toast.error(validation.error || "Invalid image file");
        return;
      }

      setUploading(true);

      try {
        // Create a preview URL for the user to see
        const previewUrl = URL.createObjectURL(file);

        if (type === "driver") {
          setDriverImagePreview(previewUrl);
          setDriverImageFile(file);
        } else {
          setVehicleImagePreview(previewUrl);
          setVehicleImageFile(file);
        }

        toast.success(
          `${
            type === "driver" ? "Driver" : "Vehicle"
          } image selected successfully`,
        );
      } catch (error) {
        toast.error(`Error processing ${type} image`);
      } finally {
        setUploading(false);
      }
    }
  };

  const triggerFileInput = (type: "driver" | "vehicle") => {
    if (type === "driver" && fileInputDriverRef.current) {
      fileInputDriverRef.current.click();
    } else if (type === "vehicle" && fileInputVehicleRef.current) {
      fileInputVehicleRef.current.click();
    }
  };

  const removeImage = (type: "driver" | "vehicle") => {
    if (type === "driver") {
      setDriverImagePreview(null);
      setDriverImageFile(null);
      if (fileInputDriverRef.current) {
        fileInputDriverRef.current.value = "";
      }
    } else {
      setVehicleImagePreview(null);
      setVehicleImageFile(null);
      if (fileInputVehicleRef.current) {
        fileInputVehicleRef.current.value = "";
      }
    }
  };

  const validateForm = () => {
    const errors: Record<string, string> = {};

    if (!rpNumber.trim()) errors.rpNumber = "RP Number is required";
    if (!selectedPO && !initialPoId)
      errors.selectedPO = "Purchase Order is required";

    // Check if at least one item has been received
    const hasReceivedItems =
      Object.values(receivedQuantities).some((qty) => qty > 0) ||
      extraItems.length > 0;
    if (!hasReceivedItems) errors.items = "At least one item must be received";

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      toast.error("Please fix the errors in the form");
      return;
    }

    const formData = new FormData();

    // 1. Core Fields
    formData.append("po_id", initialPoId || selectedPO?.id || "");
    formData.append("rp_number", rpNumber);
    formData.append("received_date", receivedDate); // Ensure this matches your Server Action key
    formData.append("driver_name", driverName);
    formData.append("vehicle_number", vehicleNumber);
    formData.append("notes", notes);

    // 2. Images
    if (driverImageFile) formData.append("driver_image_file", driverImageFile);
    if (vehicleImageFile)
      formData.append("vehicle_image_file", vehicleImageFile);

    // 3. PO Items
    Object.entries(receivedQuantities).forEach(([itemId, qty], index) => {
      if (qty > 0) {
        formData.append(`received_items[${index}][po_item_id]`, itemId);
        formData.append(
          `received_items[${index}][received_qty]`,
          qty.toString(),
        );

        // Add split inventory data if exists
        if (splitInventory[itemId] && splitInventory[itemId].length > 0) {
          // Map warehouse user IDs to warehouse names for backend processing
          const splitDataWithNames = splitInventory[itemId].map((split) => {
            const warehouse = warehouses.find((w) => w.id === split.location);
            return {
              warehouse_id: split.location, // This is now the warehouse user ID
              warehouse_name: warehouse
                ? warehouse.name
                : "Unknown Warehouse User",
              qty: split.qty,
            };
          });

          formData.append(
            `received_items[${index}][split_locations]`,
            JSON.stringify(splitDataWithNames),
          );
        }
      }
    });

    // 4. Extra Items
    extraItems.forEach((item, index) => {
      if (item.product_name.trim() && item.quantity > 0) {
        // Pass an empty string for product_id to ensure the server treats it as a manual entry
        formData.append(`extra_items[${index}][product_id]`, "");
        formData.append(
          `extra_items[${index}][product_name]`,
          item.product_name,
        );
        formData.append(
          `extra_items[${index}][received_qty]`,
          item.quantity.toString(),
        );
        // Add split inventory data if exists for extra items
        if (
          splitInventory[`extra-${item.id}`] &&
          splitInventory[`extra-${item.id}`].length > 0
        ) {
          // Map warehouse IDs to warehouse names for backend processing
          const splitDataWithNames = splitInventory[`extra-${item.id}`].map(
            (split) => {
              const warehouse = warehouses.find((w) => w.id === split.location);
              return {
                warehouse_id: split.location, // This is now the warehouse user ID
                warehouse_name: warehouse
                  ? warehouse.name
                  : "Unknown Warehouse User",
                qty: split.qty,
              };
            },
          );

          formData.append(
            `extra_items[${index}][split_locations]`,
            JSON.stringify(splitDataWithNames),
          );
        }

        if (item.notes)
          formData.append(`extra_items[${index}][notes]`, item.notes);
      }
    });

    try {
      setSubmitting(true);
      const result = await createGRN(formData);

      if (result.success) {
        toast.success("GRN created successfully!");

        // ORDER MATTERS HERE:
        // 1. Refresh the current page data cache
        router.refresh();

        // 2. Small timeout ensures the refresh starts before navigation
        setTimeout(() => {
          if (onClose) {
            onClose();
          } else {
            router.push("/store-receive-purchase");
          }
        }, 100);
      } else {
        console.error("GRN Action Error:", result.error);
        toast.error(result.error || "Failed to create GRN");
      }
    } catch (error) {
      console.error("Submit Exception:", error);
      toast.error("An error occurred while creating the GRN");
    } finally {
      setSubmitting(false);
    }
  };
  // Use the poItems state which is updated when PO changes
  const displayPoItems = poItems || [];

  return (
    <Card className="w-full max-w-4xl mx-auto text-black">
      <CardHeader>
        <CardTitle>New Receive Purchase</CardTitle>
        <CardDescription>
          Create a Goods Received Note for a purchase order
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* PO Selection */}
          {!initialPoId && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="po-select"
                  className="block text-sm font-medium mb-1 text-black"
                >
                  Select Purchase Order *
                </label>
                <select
                  id="po-select"
                  value={selectedPO?.id || ""}
                  onChange={handlePOChange}
                  className={`w-full rounded-md border px-3 py-2  ${
                    formErrors.selectedPO ? "border-red-500" : "border-gray-300"
                  }`}
                  disabled={loading}
                >
                  <option value="">Select a purchase order</option>
                  {poOptions.map((po) => (
                    <option key={po.id} value={po.id}>
                      {po.id.slice(0, 8)} -{" "}
                      {new Date(po.created_at).toLocaleDateString()}
                    </option>
                  ))}
                </select>
                {formErrors.selectedPO && (
                  <p className="mt-1 text-sm text-red-600">
                    {formErrors.selectedPO}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="rp-number"
                  className="block text-sm font-medium mb-1"
                >
                  RP Number *
                </label>
                <input
                  type="text"
                  id="rp-number"
                  value={
                    rpNumber ||
                    `GRN-${
                      selectedPO?.id?.substring(0, 8) || "TEMP"
                    }-${new Date()
                      .toISOString()
                      .split("T")[0]
                      .replace(/-/g, "")}`
                  }
                  onChange={(e) => setRpNumber(e.target.value)}
                  className={`w-full rounded-md border px-3 py-2 ${
                    formErrors.rpNumber ? "border-red-500" : "border-gray-300"
                  }`}
                  placeholder="Enter RP number"
                  disabled={!!initialPoId} // Disable if initial PO ID is provided
                />
                {formErrors.rpNumber && (
                  <p className="mt-1 text-sm text-red-600">
                    {formErrors.rpNumber}
                  </p>
                )}
              </div>
            </div>
          )}

          {initialPoId && (
            <div className="bg-blue-50 p-3 rounded-md">
              <p className="text-sm text-blue-800">
                <span className="font-semibold">PO ID:</span> {initialPoId}
              </p>
              <p className="text-sm text-blue-800">
                <span className="font-semibold">RP Number:</span> {rpNumber}
                <input
                  type="text"
                  value={rpNumber}
                  onChange={(e) => setRpNumber(e.target.value)}
                  className="ml-2 w-40 rounded-md border text-black px-2 py-1 text-sm"
                  placeholder="Enter RP number"
                />
              </p>
            </div>
          )}

          {/* Date and Driver/Vehicle Info */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="received-date"
                className="block text-sm font-medium mb-1 text-black"
              >
                Date *
              </label>
              <input
                type="date"
                id="received-date"
                value={receivedDate}
                onChange={(e) => setReceivedDate(e.target.value)}
                className="w-full rounded-md border text-black px-3 py-2"
              />
            </div>

            <div>
              <label
                htmlFor="driver-name"
                className="block text-sm font-medium mb-1 text-black"
              >
                Select a driver
              </label>
              <input
                type="text"
                id="driver-name"
                value={driverName}
                onChange={(e) => setDriverName(e.target.value)}
                className="w-full rounded-md border text-black px-3 py-2"
                placeholder="Enter driver name"
              />
            </div>

            <div>
              <label
                htmlFor="vehicle-number"
                className="block text-sm font-medium mb-1 text-black"
              >
                Select a vehicle
              </label>
              <input
                type="text"
                id="vehicle-number"
                value={vehicleNumber}
                onChange={(e) => setVehicleNumber(e.target.value)}
                className="w-full rounded-md border text-black px-3 py-2"
                placeholder="Enter vehicle number"
              />
            </div>
          </div>

          {/* Notes */}
          <div>
            <label
              htmlFor="notes"
              className="block text-sm font-medium mb-1 text-black"
            >
              Notes
            </label>
            <textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-md border text-black px-3 py-2 min-h-[80px]"
              placeholder="Additional notes about the delivery..."
            />
          </div>

          {/* Image Uploads */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Driver Image */}
            <div className="space-y-2">
              <label className="block text-sm font-medium mb-1 text-black">
                Driver Image
              </label>
              <div
                className="border-2 border-dashed text-black rounded-lg p-6 text-center cursor-pointer hover:border-blue-400 transition-colors"
                onClick={() => triggerFileInput("driver")}
              >
                {driverImagePreview ? (
                  <div className="relative">
                    <img
                      src={driverImagePreview}
                      alt="Driver preview"
                      className="mx-auto h-32 object-contain rounded"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeImage("driver");
                      }}
                      className="absolute top-0 right-0 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs"
                    >
                      ×
                    </button>
                  </div>
                ) : (
                  <div>
                    <svg
                      className="mx-auto h-12 w-12 text-gray-400"
                      stroke="currentColor"
                      fill="none"
                      viewBox="0 0 48 48"
                    >
                      <path
                        d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <p className="mt-2 text-sm text-gray-600">
                      Click to upload driver image
                    </p>
                    <p className="text-xs text-gray-500">
                      PNG, JPG, GIF up to 10MB
                    </p>
                  </div>
                )}
                <input
                  type="file"
                  ref={fileInputDriverRef}
                  onChange={(e) => handleImageUpload(e, "driver")}
                  accept="image/*"
                  className="hidden"
                />
              </div>
            </div>

            {/* Vehicle Image */}
            <div className="space-y-2">
              <label className="block text-sm font-medium mb-1 text-black">
                Vehicle Image
              </label>
              <div
                className="border-2 border-dashed text-black rounded-lg p-6 text-center cursor-pointer hover:border-blue-400 transition-colors"
                onClick={() => triggerFileInput("vehicle")}
              >
                {vehicleImagePreview ? (
                  <div className="relative">
                    <img
                      src={vehicleImagePreview}
                      alt="Vehicle preview"
                      className="mx-auto h-32 object-contain rounded"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeImage("vehicle");
                      }}
                      className="absolute top-0 right-0 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs"
                    >
                      ×
                    </button>
                  </div>
                ) : (
                  <div>
                    <svg
                      className="mx-auto h-12 w-12 text-gray-400"
                      stroke="currentColor"
                      fill="none"
                      viewBox="0 0 48 48"
                    >
                      <path
                        d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <p className="mt-2 text-sm text-gray-600">
                      Click to upload vehicle image
                    </p>
                    <p className="text-xs text-gray-500">
                      PNG, JPG, GIF up to 10MB
                    </p>
                  </div>
                )}
                <input
                  type="file"
                  ref={fileInputVehicleRef}
                  onChange={(e) => handleImageUpload(e, "vehicle")}
                  accept="image/*"
                  className="hidden"
                />
              </div>
            </div>
          </div>

          {/* Line Items from PO */}
          <div>
            <h3 className="text-lg font-medium mb-3 text-black">
              Line Items from PO
            </h3>
            {displayPoItems.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Product
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Ordered Qty
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Approved Qty
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Received Qty *
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {displayPoItems.map((item) => (
                      <tr key={item.id}>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm font-medium text-gray-900">
                            {item.product_name}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {item.requested_qty}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {item.approved_qty || item.requested_qty}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <input
                            type="number"
                            min="0"
                            value={receivedQuantities[item.id] || 0}
                            onChange={(e) =>
                              handleReceivedQuantityChange(
                                item.id,
                                e.target.value,
                              )
                            }
                            className="w-24 rounded-md border text-black px-2 py-1"
                          />
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-white">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => toggleSplitModal(item.id)}
                          >
                            Split Inventory
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-gray-500 italic">
                No items found for the selected purchase order.
              </p>
            )}
          </div>

          {/* Extra Items Section */}
          <div>
            <div className="flex items-center justify-between mb-3 ">
              <h3 className="text-lg font-medium">Extra Items</h3>
              <Button
                className="text-white"
                type="button"
                variant="outline"
                size="sm"
                onClick={addExtraItem}
              >
                + Add Extra Item
              </Button>
            </div>

            {extraItems.length > 0 ? (
              <div className="space-y-3">
                {extraItems.map((item, index) => (
                  <div
                    key={item.id}
                    className="grid grid-cols-1 md:grid-cols-4 gap-3 p-3 border rounded-md"
                  >
                    <div>
                      <label className="block text-xs font-medium text-gray-500 mb-1">
                        Item Name
                      </label>
                      <input
                        type="text"
                        value={item.product_name}
                        onChange={(e) =>
                          updateExtraItem(
                            item.id,
                            "product_name",
                            e.target.value,
                          )
                        }
                        className="w-full rounded-md border text-black px-2 py-1 text-sm"
                        placeholder="Item name"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-gray-500 mb-1">
                        Quantity
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={item.quantity || 0}
                        onChange={(e) =>
                          updateExtraItem(
                            item.id,
                            "quantity",
                            parseInt(e.target.value) || 0,
                          )
                        }
                        className="w-full rounded-md border text-black px-2 py-1 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-gray-500 mb-1">
                        Unit
                      </label>
                      <input
                        type="text"
                        value={item.unit}
                        onChange={(e) =>
                          updateExtraItem(item.id, "unit", e.target.value)
                        }
                        className="w-full rounded-md border text-black px-2 py-1 text-sm"
                        placeholder="Unit"
                      />
                    </div>

                    <div className="flex items-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => toggleSplitModal(`extra-${item.id}`)}
                        className="w-auto text-white"
                      >
                        Split
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={() => removeExtraItem(item.id)}
                        className="w-auto"
                      >
                        Remove
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-500 italic">
                No extra items added. Click "Add Extra Item" to include items
                not in the original PO.
              </p>
            )}
          </div>
        </form>
      </CardContent>

      {/* Split Inventory Modal */}
      {showSplitModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-md w-full max-h-[80vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-medium">Split Inventory</h3>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowSplitModal(null)}
                >
                  ✕
                </Button>
              </div>

              <div className="mb-4">
                <p className="text-sm text-gray-600">
                  Split received items across different warehouses
                </p>
              </div>

              <div className="space-y-3">
                {(splitInventory[showSplitModal] || []).map((split, index) => (
                  <div
                    key={index}
                    className="grid grid-cols-2 gap-2 items-center"
                  >
                    <select
                      value={split.location}
                      onChange={(e) =>
                        handleSplitLocationChange(
                          showSplitModal,
                          index,
                          "location",
                          e.target.value,
                        )
                      }
                      className="w-full rounded-md border text-black px-2 py-1 text-sm"
                    >
                      <option value="">Select Warehouse</option>
                      {warehouses.map((warehouse) => (
                        <option key={warehouse.id} value={warehouse.id}>
                          {warehouse.name}
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="0"
                        value={split.qty}
                        onChange={(e) =>
                          handleSplitLocationChange(
                            showSplitModal,
                            index,
                            "qty",
                            e.target.value,
                          )
                        }
                        placeholder="Qty"
                        className="w-full rounded-md border text-black px-2 py-1 text-sm"
                      />
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={() =>
                          removeSplitLocation(showSplitModal, index)
                        }
                      >
                        -
                      </Button>
                    </div>
                  </div>
                ))}

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full mt-2 text-white"
                  onClick={() => addSplitLocation(showSplitModal)}
                >
                  + Add Location
                </Button>

                <div className="mt-3 p-3 bg-gray-50 rounded-md">
                  <div className="flex justify-between text-sm">
                    <span>Received Qty:</span>
                    {showSplitModal.startsWith("extra-") ? (
                      <span>
                        {extraItems.find(
                          (item) => `extra-${item.id}` === showSplitModal,
                        )?.quantity || 0}
                      </span>
                    ) : (
                      <span>{receivedQuantities[showSplitModal] || 0}</span>
                    )}
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Total Split Qty:</span>
                    <span>{calculateTotalSplitQty(showSplitModal)}</span>
                  </div>
                  {showSplitModal.startsWith("extra-")
                    ? calculateTotalSplitQty(showSplitModal) !==
                        (extraItems.find(
                          (item) => `extra-${item.id}` === showSplitModal,
                        )?.quantity || 0) && (
                        <div className="text-xs text-red-600 mt-1">
                          Quantities must match!
                        </div>
                      )
                    : calculateTotalSplitQty(showSplitModal) !==
                        (receivedQuantities[showSplitModal] || 0) && (
                        <div className="text-xs text-red-600 mt-1">
                          Quantities must match!
                        </div>
                      )}
                </div>
              </div>

              <div className="flex justify-end space-x-2 mt-4">
                <Button
                  className="text-white"
                  type="button"
                  variant="outline"
                  onClick={() => setShowSplitModal(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={() => handleSplitSave(showSplitModal)}
                  disabled={
                    showSplitModal.startsWith("extra-")
                      ? calculateTotalSplitQty(showSplitModal) !==
                        (extraItems.find(
                          (item) => `extra-${item.id}` === showSplitModal,
                        )?.quantity || 0)
                      : calculateTotalSplitQty(showSplitModal) !==
                        (receivedQuantities[showSplitModal] || 0)
                  }
                >
                  Save
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      <CardFooter className="flex justify-end space-x-3">
        <Button onClick={handleSubmit} disabled={submitting}>
          {submitting ? "Processing..." : "Submit GRN"}
        </Button>
      </CardFooter>
    </Card>
  );
}
