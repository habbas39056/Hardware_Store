"use client";

import React, { useState, useRef, ChangeEvent, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { createAdminGRN, getApprovedItemsForAdminGRN, getVendors } from "@/app/actions/grn-actions";
import { toast } from "sonner";
import { validateGRNImageFile } from "@/lib/utils/grn-storage";
import { processImageForUpload } from "@/lib/utils/image-compression";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface AvailableItem {
    id: string;
    po_id: string;
    product_id: string;
    product_name: string;
    requested_qty: number;
    approved_qty: number | null;
    received_qty: number;
    remaining_qty: number;
    purchase_orders: {
        id: string;
        po_number: string;
        created_at: string;
        vendor_name?: string;
    };
}

interface NewReceivePurchaseFormProps {
    onClose?: () => void;
}

interface ExtraItem {
    id: string;
    product_name: string;
    quantity: number;
    unit: string;
    vendor_price: number;
    notes?: string;
}

interface Vendor {
    id: string;
    name: string;
}

interface SplitLocation {
    location: string;
    qty: number;
}

export default function AdminReceivePurchaseForm({
    onClose,
}: NewReceivePurchaseFormProps) {
    const router = useRouter();

    // Step State: 0 = Selection, 1 = Details
    const [step, setStep] = useState<0 | 1>(0);

    // Data State
    const [availableItems, setAvailableItems] = useState<AvailableItem[]>([]);
    const [vendors, setVendors] = useState<Vendor[]>([]);
    const [loading, setLoading] = useState(true);
    const [formErrors, setFormErrors] = useState<Record<string, string>>({});

    // Selection State
    const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set());

    // Form State
    const [rpNumber, setRpNumber] = useState("");
    const [receivedDate, setReceivedDate] = useState(
        new Date().toISOString().split("T")[0],
    );
    const [driverName, setDriverName] = useState("");
    const [vehicleNumber, setVehicleNumber] = useState("");
    const [notes, setNotes] = useState("");

    const [receivedQuantities, setReceivedQuantities] = useState<Record<string, number>>({});
    const [itemVendorPrices, setItemVendorPrices] = useState<Record<string, number>>({});
    // Per-item vendor and payment due date
    const [itemVendorIds, setItemVendorIds] = useState<Record<string, string>>({});
    const [itemPaymentDueDates, setItemPaymentDueDates] = useState<Record<string, string>>({});

    // Extra Items
    const [extraItems, setExtraItems] = useState<ExtraItem[]>([]);

    // Split Inventory (replicated from store GRN form)
    const [splitInventory, setSplitInventory] = useState<
        Record<string, SplitLocation[]>
    >({});
    const [showSplitModal, setShowSplitModal] = useState<string | null>(null);
    const [warehouses, setWarehouses] = useState<any[]>([]);
    const [loadingWarehouses, setLoadingWarehouses] = useState(false);

    // Image states
    const [driverImagePreview, setDriverImagePreview] = useState<string | null>(null);
    const [vehicleImagePreview, setVehicleImagePreview] = useState<string | null>(null);
    const [driverImageFile, setDriverImageFile] = useState<File | null>(null);
    const [vehicleImageFile, setVehicleImageFile] = useState<File | null>(null);
    const [uploading, setUploading] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [isProcessingImage, setIsProcessingImage] = useState(false);

    const fileInputDriverRef = useRef<HTMLInputElement>(null);
    const fileInputVehicleRef = useRef<HTMLInputElement>(null);

    // Load warehouses (same as store GRN)
    const loadWarehouses = async () => {
        setLoadingWarehouses(true);
        try {
            const supabase = createClient();
            const { data: warehouseUsers, error: usersError } = await supabase
                .from("profiles")
                .select(`id, full_name, warehouse_id`)
                .eq("role", "warehouse")
                .order("full_name", { ascending: true });

            if (usersError) {
                console.error("Error loading warehouse users:", usersError);
                const { data: storesData } = await supabase.from("stores").select("*");
                setWarehouses(storesData || []);
            } else {
                const warehouseOptions = warehouseUsers.map((user) => ({
                    id: user.id,
                    name: user.full_name || `Warehouse User ${user.id.substring(0, 8)}`,
                }));
                setWarehouses(warehouseOptions);
            }
        } catch (error) {
            console.error("Error loading warehouses:", error);
        } finally {
            setLoadingWarehouses(false);
        }
    };

    // Load available items and vendors
    useEffect(() => {
        loadData();
        loadWarehouses();
    }, []);

    const loadData = async () => {
        setLoading(true);
        try {
            const [itemsResult, vendorsResult] = await Promise.all([
                getApprovedItemsForAdminGRN(),
                getVendors()
            ]);

            if (itemsResult.success && itemsResult.items) {
                setAvailableItems(itemsResult.items as AvailableItem[]);
            } else {
                toast.error("Failed to load approved PO items: " + itemsResult.error);
            }

            if (vendorsResult.success && vendorsResult.data) {
                setVendors(vendorsResult.data);
            }

        } catch (error) {
            toast.error("Error loading data");
        } finally {
            setLoading(false);
        }
    };

    // Handlers

    const toggleItemSelection = (itemId: string) => {
        const newSelected = new Set(selectedItemIds);
        if (newSelected.has(itemId)) {
            newSelected.delete(itemId);
        } else {
            newSelected.add(itemId);
            // Default quantity to approved/requested if not set
            if (!receivedQuantities[itemId]) {
                const item = availableItems.find(i => i.id === itemId);
                if (item) {
                    setReceivedQuantities(prev => ({
                        ...prev,
                        [itemId]: item.approved_qty ?? item.requested_qty
                    }));
                }
            }
        }
        setSelectedItemIds(newSelected);
    };

    const handleReceivedQuantityChange = (itemId: string, value: string) => {
        const numValue = parseInt(value) || 0;
        setReceivedQuantities((prev) => ({
            ...prev,
            [itemId]: numValue,
        }));
    };

    const handleVendorPriceChange = (itemId: string, value: string) => {
        const numValue = parseFloat(value) || 0;
        setItemVendorPrices(prev => ({
            ...prev,
            [itemId]: numValue
        }));
    }

    const handleItemVendorChange = (itemId: string, value: string) => {
        setItemVendorIds(prev => ({ ...prev, [itemId]: value }));
    };

    const handleItemPaymentDueDateChange = (itemId: string, value: string) => {
        setItemPaymentDueDates(prev => ({ ...prev, [itemId]: value }));
    };

    // Image Upload Handlers
    const handleImageUpload = async (
        e: ChangeEvent<HTMLInputElement>,
        type: "driver" | "vehicle",
    ) => {
        if (e.target.files && e.target.files[0]) {
            const originalFile = e.target.files[0];

            // Validate initial type/existence mostly
            if (!originalFile) return;

            setIsProcessingImage(true);
            toast.info(`Processing ${type} image...`);

            try {
                // Compress & Convert
                const processedFile = await processImageForUpload(originalFile);

                // Final validation on processed file
                const validation = validateGRNImageFile(processedFile, 25); // 25MB limit for final file

                if (!validation.isValid) {
                    toast.error(validation.error || "Invalid image file");
                    return;
                }

                const previewUrl = URL.createObjectURL(processedFile);

                if (type === "driver") {
                    setDriverImagePreview(previewUrl);
                    setDriverImageFile(processedFile);
                } else {
                    setVehicleImagePreview(previewUrl);
                    setVehicleImageFile(processedFile);
                }
                toast.success(`${type === "driver" ? "Driver" : "Vehicle"} image ready`);

            } catch (error) {
                console.error("Image processing error:", error);
                toast.error("Failed to process image. Try a simpler image.");
            } finally {
                setIsProcessingImage(false);
                // Clear input value to allow re-selecting same file if needed
                e.target.value = "";
            }
        }
    };

    const triggerFileInput = (type: "driver" | "vehicle") => {
        if (type === "driver" && fileInputDriverRef.current) fileInputDriverRef.current.click();
        else if (type === "vehicle" && fileInputVehicleRef.current) fileInputVehicleRef.current.click();
    };

    const removeImage = (type: "driver" | "vehicle") => {
        if (type === "driver") {
            setDriverImagePreview(null);
            setDriverImageFile(null);
            if (fileInputDriverRef.current) fileInputDriverRef.current.value = "";
        } else {
            setVehicleImagePreview(null);
            setVehicleImageFile(null);
            if (fileInputVehicleRef.current) fileInputVehicleRef.current.value = "";
        }
    };

    // Extra Items logic
    const addExtraItem = () => {
        setExtraItems([...extraItems, {
            id: Date.now().toString(),
            product_name: "",
            quantity: 0,
            unit: "",
            vendor_price: 0
        }]);
    };

    const updateExtraItem = (id: string, field: keyof ExtraItem, value: any) => {
        setExtraItems(prev => prev.map(item => item.id === id ? { ...item, [field]: value } : item));
    };

    const removeExtraItem = (id: string) => {
        setExtraItems(prev => prev.filter(item => item.id !== id));
    };

    const calculateTotalVendorPrice = () => {
        let total = 0;
        selectedItemIds.forEach(id => {
            total += (itemVendorPrices[id] || 0) * (receivedQuantities[id] || 0);
        });
        extraItems.forEach(item => {
            total += (item.vendor_price || 0) * (item.quantity || 0);
        });
        return total;
    }

    // ---- Split Inventory Logic (replicated from store GRN) ----

    const toggleSplitModal = (itemId: string) => {
        setShowSplitModal(showSplitModal === itemId ? null : itemId);
    };

    const handleSplitLocationChange = (itemId: string, index: number, field: keyof SplitLocation, value: string) => {
        setSplitInventory(prev => {
            const current = prev[itemId] ? [...prev[itemId]] : [];
            if (!current[index]) current[index] = { location: "", qty: 0 };

            current[index] = {
                ...current[index],
                [field]: field === "qty" ? parseInt(value) || 0 : value
            };

            return { ...prev, [itemId]: current };
        })
    };

    const addSplitLocation = (itemId: string) => {
        setSplitInventory(prev => ({
            ...prev,
            [itemId]: [...(prev[itemId] || []), { location: "", qty: 0 }]
        }));
    };

    const removeSplitLocation = (itemId: string, index: number) => {
        setSplitInventory(prev => ({
            ...prev,
            [itemId]: (prev[itemId] || []).filter((_, i) => i !== index)
        }));
    };

    const calculateTotalSplitQty = (itemId: string) => {
        return (splitInventory[itemId] || []).reduce((sum, split) => sum + split.qty, 0);
    };

    const handleSplitSave = (itemId: string) => {
        const totalSplit = calculateTotalSplitQty(itemId);
        let targetQty = 0;

        if (itemId.startsWith("extra-")) {
            const extra = extraItems.find(i => `extra-${i.id}` === itemId);
            targetQty = extra?.quantity || 0;
        } else {
            targetQty = receivedQuantities[itemId] || 0;
        }

        if (totalSplit !== targetQty) {
            toast.error(`Total split quantity (${totalSplit}) must match received quantity (${targetQty})`);
            return;
        }

        // Validate if any split has empty location
        const hasEmptyLocation = (splitInventory[itemId] || []).some(s => !s.location);
        if (hasEmptyLocation) {
            toast.error("Please select a warehouse for all split locations");
            return;
        }

        setShowSplitModal(null);
        toast.success("Split inventory saved");
    };


    // Validation & Submit
    const validateForm = () => {
        const errors: Record<string, string> = {};

        if (selectedItemIds.size === 0 && extraItems.length === 0) {
            errors.items = "Select at least one matching item or add an extra item.";
        }

        // Validate quantities and COMPULSORY splits for selected items
        let qtyError = false;
        selectedItemIds.forEach(id => {
            const qty = receivedQuantities[id] || 0;
            if (qty <= 0) {
                errors[`qty-${id}`] = "Quantity must be > 0";
                qtyError = true;
            }

            // Per-item vendor is required
            if (!itemVendorIds[id]) {
                errors[`vendor-${id}`] = "Vendor is required";
                qtyError = true;
            }

            // COMPULSORY: Every item must have a valid split
            if (!splitInventory[id] || splitInventory[id].length === 0) {
                errors[`split-${id}`] = "Warehouse split is required for all items";
                qtyError = true;
            } else {
                const totalSplit = calculateTotalSplitQty(id);
                const received = receivedQuantities[id] || 0;
                if (totalSplit !== received) {
                    errors[`split-${id}`] = `Split total (${totalSplit}) must match received (${received})`;
                    qtyError = true;
                }

                // Check for empty locations in splits
                const hasEmpty = splitInventory[id].some(s => !s.location);
                if (hasEmpty) {
                    errors[`split-${id}`] = "Missing warehouse selection";
                    qtyError = true;
                }
            }
        });

        // COMPULSORY: Validate splits for extra items too
        extraItems.forEach(item => {
            if (item.quantity > 0) {
                const splitKey = `extra-${item.id}`;
                if (!splitInventory[splitKey] || splitInventory[splitKey].length === 0) {
                    errors[`split-${splitKey}`] = "Warehouse split is required for all items";
                    qtyError = true;
                } else {
                    const totalSplit = calculateTotalSplitQty(splitKey);
                    if (totalSplit !== item.quantity) {
                        errors[`split-${splitKey}`] = `Split total (${totalSplit}) must match quantity (${item.quantity})`;
                        qtyError = true;
                    }
                    const hasEmpty = splitInventory[splitKey].some(s => !s.location);
                    if (hasEmpty) {
                        errors[`split-${splitKey}`] = "Missing warehouse selection";
                        qtyError = true;
                    }
                }
            }
        });

        if (qtyError) errors.items = "Please fix quantity/split errors.";

        setFormErrors(errors);
        return Object.keys(errors).length === 0;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!validateForm()) {
            toast.error("Please fix form errors");
            return;
        }

        const formData = new FormData();
        const firstItemId = Array.from(selectedItemIds)[0];
        const initialPoId = availableItems.find(i => i.id === firstItemId)?.purchase_orders.id || "";

        formData.append("po_id", initialPoId);
        formData.append("received_date", receivedDate);
        formData.append("driver_name", driverName);
        formData.append("vehicle_number", vehicleNumber);
        formData.append("notes", notes);
        formData.append("total_vendor_price", calculateTotalVendorPrice().toString());

        if (driverImageFile) formData.append("driver_image_file", driverImageFile);
        if (vehicleImageFile) formData.append("vehicle_image_file", vehicleImageFile);

        // Selected Items
        let index = 0;
        selectedItemIds.forEach(itemId => {
            const qty = receivedQuantities[itemId];
            if (qty > 0) {
                formData.append(`received_items[${index}][po_item_id]`, itemId);
                formData.append(`received_items[${index}][received_qty]`, qty.toString());
                formData.append(`received_items[${index}][vendor_price]`, (itemVendorPrices[itemId] || 0).toString());
                formData.append(`received_items[${index}][vendor_id]`, itemVendorIds[itemId] || "");
                const vendorObj = vendors.find(v => v.id === itemVendorIds[itemId]);
                formData.append(`received_items[${index}][vendor_name]`, vendorObj?.name || "");
                formData.append(`received_items[${index}][payment_due_date]`, itemPaymentDueDates[itemId] || "");

                // Splits (now compulsory for admin GRN)
                if (splitInventory[itemId] && splitInventory[itemId].length > 0) {
                    const validSplits = splitInventory[itemId].filter(s => s.location && s.qty > 0);
                    if (validSplits.length > 0) {
                        const splitsWithNames = validSplits.map(s => {
                            const w = warehouses.find(wh => wh.id === s.location);
                            return {
                                warehouse_id: s.location,
                                warehouse_name: w ? w.name : "Unknown",
                                qty: s.qty
                            };
                        });
                        formData.append(`received_items[${index}][split_locations]`, JSON.stringify(splitsWithNames));
                    }
                }
                index++;
            }
        });

        // Extra Items
        extraItems.forEach((item, idx) => {
            if (item.quantity > 0) {
                formData.append(`extra_items[${idx}][product_id]`, "");
                formData.append(`extra_items[${idx}][product_name]`, item.product_name);
                formData.append(`extra_items[${idx}][received_qty]`, item.quantity.toString());
                formData.append(`extra_items[${idx}][vendor_price]`, (item.vendor_price || 0).toString());
                formData.append(`extra_items[${idx}][vendor_id]`, itemVendorIds[`extra-${item.id}`] || "");
                const vendorObj = vendors.find(v => v.id === itemVendorIds[`extra-${item.id}`]);
                formData.append(`extra_items[${idx}][vendor_name]`, vendorObj?.name || "");
                formData.append(`extra_items[${idx}][payment_due_date]`, itemPaymentDueDates[`extra-${item.id}`] || "");
                if (item.notes) formData.append(`extra_items[${idx}][notes]`, item.notes);

                // Splits for extra items (compulsory)
                const splitKey = `extra-${item.id}`;
                if (splitInventory[splitKey] && splitInventory[splitKey].length > 0) {
                    const validSplits = splitInventory[splitKey].filter(s => s.location && s.qty > 0);
                    if (validSplits.length > 0) {
                        const splitsWithNames = validSplits.map(s => {
                            const w = warehouses.find(wh => wh.id === s.location);
                            return {
                                warehouse_id: s.location,
                                warehouse_name: w ? w.name : "Unknown",
                                qty: s.qty
                            };
                        });
                        formData.append(`extra_items[${idx}][split_locations]`, JSON.stringify(splitsWithNames));
                    }
                }
            }
        });

        try {
            setSubmitting(true);
            const result = await createAdminGRN(formData);

            if (result.success) {
                toast.success("Admin GRN Created Successfully!");
                // Reset form
                setStep(0);
                setSelectedItemIds(new Set());
                setReceivedQuantities({});
                setRpNumber("");
                setNotes("");
                setDriverName("");
                setVehicleNumber("");
                setDriverImageFile(null);
                setVehicleImageFile(null);
                setDriverImagePreview(null);
                setVehicleImagePreview(null);
                setExtraItems([]);
                setSplitInventory({});

                // Refresh to show in history list below
                router.refresh();
            } else {
                toast.error(result.error || "Failed to create Admin GRN");
            }
        } catch (err) {
            console.error(err);
            toast.error("An error occurred");
        } finally {
            setSubmitting(false);
        }
    };

    const sortedItems = useMemo(() => {
        return [...availableItems].sort((a, b) =>
            a.purchase_orders.created_at.localeCompare(b.purchase_orders.created_at) * -1
        );
    }, [availableItems]);


    // ---- Sub-components / Render Helpers ----

    const renderSelectionStep = () => (
        <div className="space-y-6">
            <div className="flex justify-between items-center mb-4">
                <div>
                    <h2 className="text-xl font-semibold">Step 1: Select Items (Admin Receive)</h2>
                    <p className="text-sm text-gray-500">Choose items to verify and receive from vendor.</p>
                </div>
                <Button
                    onClick={() => setStep(1)}
                    disabled={selectedItemIds.size === 0}
                    className="gap-2 text-black"
                >
                    Next: Enter Details <ArrowRight className="h-4 w-4" />
                </Button>
            </div>

            {loading ? (
                <div className="text-center py-12">Loading approved items...</div>
            ) : sortedItems.length === 0 ? (
                <div className="text-center py-12 bg-gray-50 rounded-lg">
                    <p className="text-gray-500">No approved items found pending receipt.</p>
                </div>
            ) : (
                <div className="border rounded-md overflow-hidden">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-4 py-3 text-left w-10">
                                    <input
                                        type="checkbox"
                                        className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                        checked={selectedItemIds.size === sortedItems.length && sortedItems.length > 0}
                                        onChange={(e) => {
                                            if (e.target.checked) {
                                                setSelectedItemIds(new Set(sortedItems.map(i => i.id)));
                                                const newQties = { ...receivedQuantities };
                                                sortedItems.forEach(i => {
                                                    if (!newQties[i.id]) newQties[i.id] = i.approved_qty ?? i.requested_qty;
                                                });
                                                setReceivedQuantities(newQties);
                                            } else {
                                                setSelectedItemIds(new Set());
                                            }
                                        }}
                                    />
                                </th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">PO Details</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Ordered</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Approved</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Remaining</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {sortedItems.map(item => (
                                <tr key={item.id} className={selectedItemIds.has(item.id) ? "bg-blue-50" : "hover:bg-gray-50"}>
                                    <td className="px-4 py-3">
                                        <input
                                            type="checkbox"
                                            className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                            checked={selectedItemIds.has(item.id)}
                                            onChange={() => toggleItemSelection(item.id)}
                                        />
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="text-sm font-medium text-blue-600">{item.purchase_orders.po_number || item.purchase_orders.id.substring(0, 8)}</div>
                                        <div className="text-xs text-gray-500">{new Date(item.purchase_orders.created_at).toLocaleDateString()}</div>
                                    </td>
                                    <td className="px-4 py-3 text-sm font-medium">
                                        {item.product_name}
                                    </td>
                                    <td className="px-4 py-3 text-sm text-gray-500">{item.requested_qty}</td>
                                    <td className="px-4 py-3 text-sm text-gray-500">{item.approved_qty ?? '-'}</td>
                                    <td className="px-4 py-3 text-sm text-gray-900 font-semibold">{item.remaining_qty}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );

    const renderDetailsStep = () => (
        <form onSubmit={handleSubmit} className="space-y-6">
            <div className="flex justify-between items-center mb-4">
                <div>
                    <h2 className="text-xl font-semibold">Step 2: Admin Verification Details</h2>
                    <p className="text-sm text-gray-500">Enter vendor details, prices, and confirm receipt. <span className="text-red-500 font-bold">Warehouse split is required for every item.</span></p>
                </div>
                <Button
                    type="button"
                    variant="outline"
                    onClick={() => setStep(0)}
                    className="gap-2 text-white"
                >
                    <ArrowLeft className="h-4 w-4 text-white" /> Back to Selection
                </Button>
            </div>

            {/* Top Info */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                    <label className="block text-sm font-medium mb-1">Receipt Number</label>
                    <input
                        type="text"
                        disabled
                        value="Auto-generated upon creation"
                        className="w-full rounded-md border px-3 py-2 bg-gray-100 text-gray-500 cursor-not-allowed"
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium mb-1">Received Date *</label>
                    <input
                        type="date"
                        value={receivedDate}
                        onChange={e => setReceivedDate(e.target.value)}
                        className="w-full rounded-md border px-3 py-2"
                    />
                </div>
            </div>

            {/* Driver / Vehicle */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                    <label className="block text-sm font-medium mb-1">Driver Name</label>
                    <input
                        type="text"
                        value={driverName}
                        onChange={e => setDriverName(e.target.value)}
                        className="w-full rounded-md border px-3 py-2"
                        placeholder="Driver Name"
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium mb-1">Vehicle Number</label>
                    <input
                        type="text"
                        value={vehicleNumber}
                        onChange={e => setVehicleNumber(e.target.value)}
                        className="w-full rounded-md border px-3 py-2"
                        placeholder="Vehicle Number"
                    />
                </div>
            </div>

            {/* Images */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Driver Image */}
                <div className="space-y-2">
                    <label className="block text-sm font-medium mb-1">Driver Image</label>
                    <div className="relative">
                        {driverImagePreview ? (
                            <div className="border-2 border-dashed border-blue-300 bg-blue-50 rounded-lg p-4 text-center relative h-40">
                                <img src={driverImagePreview} alt="Driver" className="mx-auto h-full object-contain" />
                                <button
                                    type="button"
                                    onClick={(e) => { e.preventDefault(); removeImage("driver"); }}
                                    className="absolute top-2 right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600 transition-colors"
                                >
                                    <X size={16} />
                                </button>
                            </div>
                        ) : (
                            <label
                                htmlFor="driver-image-upload"
                                className={`flex flex-col items-center justify-center border-2 border-dashed rounded-lg p-6 h-40 cursor-pointer transition-colors
                                    ${isProcessingImage ? 'bg-gray-100 border-gray-300' : 'hover:border-blue-400 hover:bg-gray-50 border-gray-300'}`}
                            >
                                {isProcessingImage ? (
                                    <div className="flex flex-col items-center text-gray-400 animate-pulse">
                                        <div className="h-8 w-8 bg-gray-300 rounded-full mb-2"></div>
                                        <span className="text-sm">Compressing...</span>
                                    </div>
                                ) : (
                                    <>
                                        <span className="text-2xl mb-2">📷</span>
                                        <p className="text-sm font-medium text-gray-700">Tap to Upload Driver Image</p>
                                        <p className="text-xs text-gray-500 mt-1">Supports JPG, PNG, HEIC</p>
                                    </>
                                )}
                            </label>
                        )}
                        <input
                            id="driver-image-upload"
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => handleImageUpload(e, "driver")}
                            disabled={isProcessingImage}
                        />
                    </div>
                </div>

                {/* Vehicle Image */}
                <div className="space-y-2">
                    <label className="block text-sm font-medium mb-1">Vehicle Image</label>
                    <div className="relative">
                        {vehicleImagePreview ? (
                            <div className="border-2 border-dashed border-blue-300 bg-blue-50 rounded-lg p-4 text-center relative h-40">
                                <img src={vehicleImagePreview} alt="Vehicle" className="mx-auto h-full object-contain" />
                                <button
                                    type="button"
                                    onClick={(e) => { e.preventDefault(); removeImage("vehicle"); }}
                                    className="absolute top-2 right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600 transition-colors"
                                >
                                    <X size={16} />
                                </button>
                            </div>
                        ) : (
                            <label
                                htmlFor="vehicle-image-upload"
                                className={`flex flex-col items-center justify-center border-2 border-dashed rounded-lg p-6 h-40 cursor-pointer transition-colors
                                    ${isProcessingImage ? 'bg-gray-100 border-gray-300' : 'hover:border-blue-400 hover:bg-gray-50 border-gray-300'}`}
                            >
                                {isProcessingImage ? (
                                    <div className="flex flex-col items-center text-gray-400 animate-pulse">
                                        <div className="h-8 w-8 bg-gray-300 rounded-full mb-2"></div>
                                        <span className="text-sm">Compressing...</span>
                                    </div>
                                ) : (
                                    <>
                                        <span className="text-2xl mb-2">🚛</span>
                                        <p className="text-sm font-medium text-gray-700">Tap to Upload Vehicle Image</p>
                                        <p className="text-xs text-gray-500 mt-1">Supports JPG, PNG, HEIC</p>
                                    </>
                                )}
                            </label>
                        )}
                        <input
                            id="vehicle-image-upload"
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => handleImageUpload(e, "vehicle")}
                            disabled={isProcessingImage}
                        />
                    </div>
                </div>
            </div>

            {/* Selected Items List */}
            <div>
                <h3 className="text-lg font-medium mb-3">Selected Items</h3>
                <div className="overflow-x-auto border rounded-md">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Remaining</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Receive Qty</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Vendor *</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Vendor Price</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Payment Due</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Split *</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {sortedItems.filter(i => selectedItemIds.has(i.id)).map(item => (
                                <tr key={item.id}>
                                    <td className="px-4 py-3 text-sm font-medium">
                                        {item.product_name}
                                        <div className="text-xs text-gray-400">{item.purchase_orders.po_number || item.purchase_orders.id.substring(0, 8)}</div>
                                    </td>
                                    <td className="px-4 py-3 text-sm text-gray-500">{item.remaining_qty}</td>
                                    <td className="px-4 py-3">
                                        <input
                                            type="number"
                                            min="0"
                                            value={receivedQuantities[item.id] || 0}
                                            onChange={e => handleReceivedQuantityChange(item.id, e.target.value)}
                                            className={`w-20 rounded border px-2 py-1 ${formErrors[`qty-${item.id}`] ? "border-red-500" : ""}`}
                                        />
                                        {formErrors[`qty-${item.id}`] && <div className="text-red-500 text-xs">{formErrors[`qty-${item.id}`]}</div>}
                                    </td>
                                    <td className="px-4 py-3">
                                        <select
                                            value={itemVendorIds[item.id] || ""}
                                            onChange={e => handleItemVendorChange(item.id, e.target.value)}
                                            className={`w-32 rounded border px-2 py-1 text-sm ${formErrors[`vendor-${item.id}`] ? "border-red-500" : ""}`}
                                        >
                                            <option value="">Select</option>
                                            {vendors.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
                                        </select>
                                        {formErrors[`vendor-${item.id}`] && <div className="text-red-500 text-xs">{formErrors[`vendor-${item.id}`]}</div>}
                                    </td>
                                    <td className="px-4 py-3">
                                        <input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            placeholder="Price"
                                            value={itemVendorPrices[item.id] || ""}
                                            onChange={e => handleVendorPriceChange(item.id, e.target.value)}
                                            className="w-24 rounded border px-2 py-1"
                                        />
                                    </td>
                                    <td className="px-4 py-3">
                                        <input
                                            type="date"
                                            value={itemPaymentDueDates[item.id] || ""}
                                            onChange={e => handleItemPaymentDueDateChange(item.id, e.target.value)}
                                            className="w-36 rounded border px-2 py-1 text-sm"
                                        />
                                    </td>
                                    <td className="px-4 py-3">
                                        <Button type="button" variant="outline" size="sm" onClick={() => toggleSplitModal(item.id)} className={`text-white border-gray-300 ${splitInventory[item.id] && splitInventory[item.id].length > 0 ? 'bg-green-600 hover:bg-green-700 border-green-600' : ''}`}>
                                            {splitInventory[item.id] && splitInventory[item.id].length > 0 ? `✓ Split (${splitInventory[item.id].length})` : 'Split'}
                                        </Button>
                                        {formErrors[`split-${item.id}`] && <div className="text-red-500 text-xs mt-1">{formErrors[`split-${item.id}`]}</div>}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Extra Items */}
            <div>
                <div className="flex justify-between items-center mb-3">
                    <h3 className="text-lg font-medium">Extra Items (Not in PO)</h3>
                    <Button type="button" variant="outline" onClick={addExtraItem} size="sm" className="text-white border-gray-300">+ Add Extra Item</Button>
                </div>
                {extraItems.map((item, idx) => (
                    <div key={item.id} className="p-3 border rounded mb-2 space-y-2">
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                            <input type="text" placeholder="Item Name" value={item.product_name} onChange={e => updateExtraItem(item.id, "product_name", e.target.value)} className="w-full border rounded px-2 py-1 text-sm" />
                            <input type="number" placeholder="Qty" value={item.quantity} onChange={e => updateExtraItem(item.id, "quantity", parseInt(e.target.value) || 0)} className="w-full border rounded px-2 py-1 text-sm" />
                            <input type="text" placeholder="Unit" value={item.unit} onChange={e => updateExtraItem(item.id, "unit", e.target.value)} className="w-full border rounded px-2 py-1 text-sm" />
                            <input type="number" placeholder="Vendor Price" value={item.vendor_price} onChange={e => updateExtraItem(item.id, "vendor_price", parseFloat(e.target.value) || 0)} className="w-full border rounded px-2 py-1 text-sm" />
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                            <select
                                value={itemVendorIds[`extra-${item.id}`] || ""}
                                onChange={e => handleItemVendorChange(`extra-${item.id}`, e.target.value)}
                                className="w-full border rounded px-2 py-1 text-sm"
                            >
                                <option value="">Select Vendor</option>
                                {vendors.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
                            </select>
                            <input
                                type="date"
                                placeholder="Payment Due"
                                value={itemPaymentDueDates[`extra-${item.id}`] || ""}
                                onChange={e => handleItemPaymentDueDateChange(`extra-${item.id}`, e.target.value)}
                                className="w-full border rounded px-2 py-1 text-sm"
                            />
                            <div className="flex gap-2 md:col-span-2">
                                <Button type="button" variant="outline" size="sm" onClick={() => toggleSplitModal(`extra-${item.id}`)} className={`text-white border-gray-300 ${splitInventory[`extra-${item.id}`] && splitInventory[`extra-${item.id}`].length > 0 ? 'bg-green-600 hover:bg-green-700 border-green-600' : ''}`}>
                                    {splitInventory[`extra-${item.id}`] && splitInventory[`extra-${item.id}`].length > 0 ? `✓ Split` : 'Split'}
                                </Button>
                                <Button type="button" variant="destructive" size="sm" onClick={() => removeExtraItem(item.id)} className="text-white">Remove</Button>
                            </div>
                        </div>
                        {formErrors[`split-extra-${item.id}`] && <div className="text-red-500 text-xs">{formErrors[`split-extra-${item.id}`]}</div>}
                    </div>
                ))}
            </div>

            <div className="flex justify-end pt-4 items-center gap-4">
                <div className="text-lg font-bold">
                    Total Vendor Price: {new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR' }).format(calculateTotalVendorPrice())}
                </div>
                <Button type="submit" disabled={submitting} className="w-full md:w-auto text-black">
                    {submitting ? "Creating Admin GRN..." : "Confirm & Create Admin GRN"}
                </Button>
            </div>
        </form>
    );

    return (
        <Card className="w-full max-w-6xl mx-auto text-black">
            <CardHeader>
                <CardTitle>Admin Receive Purchase (GRN)</CardTitle>
                <CardDescription>
                    {step === 0 ? "Select items to receive from vendors." : "Enter vendor details and verify prices. Warehouse split is compulsory."}
                </CardDescription>
            </CardHeader>

            <CardContent>
                {step === 0 ? renderSelectionStep() : renderDetailsStep()}
            </CardContent>

            {/* Split Modal (same as store GRN) */}
            {showSplitModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-lg max-w-md w-full max-h-[80vh] overflow-y-auto p-6">
                        <h3 className="text-lg font-medium mb-4">Split Inventory</h3>
                        <div className="space-y-3">
                            {(splitInventory[showSplitModal] || []).map((split, idx) => (
                                <div key={idx} className="flex gap-2">
                                    <select
                                        value={split.location}
                                        onChange={e => handleSplitLocationChange(showSplitModal, idx, "location", e.target.value)}
                                        className="border rounded px-2 py-1 flex-1"
                                    >
                                        <option value="">Select Warehouse</option>
                                        {warehouses.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                                    </select>
                                    <input
                                        type="number"
                                        value={split.qty}
                                        onChange={e => handleSplitLocationChange(showSplitModal, idx, "qty", e.target.value)}
                                        className="w-20 border rounded px-2 py-1"
                                    />
                                    <Button variant="destructive" size="sm" onClick={() => removeSplitLocation(showSplitModal, idx)} className="text-white">-</Button>
                                </div>
                            ))}
                            <Button variant="outline" size="sm" className="w-full text-white border-gray-300" onClick={() => addSplitLocation(showSplitModal)}>+ Add Location</Button>
                        </div>
                        <div className="mt-4 flex justify-end gap-2">
                            <Button variant="outline" onClick={() => setShowSplitModal(null)} className="text-white border-gray-300">Cancel</Button>
                            <Button onClick={() => handleSplitSave(showSplitModal)} className="text-black">Save</Button>
                        </div>
                    </div>
                </div>
            )}
        </Card>
    );
}
