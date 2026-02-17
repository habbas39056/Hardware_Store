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
    const [paymentDueDate, setPaymentDueDate] = useState("");
    const [selectedVendorId, setSelectedVendorId] = useState("");
    const [driverName, setDriverName] = useState("");
    const [vehicleNumber, setVehicleNumber] = useState("");
    const [notes, setNotes] = useState("");

    const [receivedQuantities, setReceivedQuantities] = useState<Record<string, number>>({});
    const [itemVendorPrices, setItemVendorPrices] = useState<Record<string, number>>({});

    // Extra Items
    const [extraItems, setExtraItems] = useState<ExtraItem[]>([]);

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

    // Load available items and vendors
    useEffect(() => {
        loadData();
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

    // Generate generic RP number if not set
    useEffect(() => {
        if (!rpNumber && step === 1) {
            setRpNumber(`AGRN-${new Date().toISOString().split("T")[0].replace(/-/g, "")}-${Math.floor(Math.random() * 1000)}`);
        }
    }, [rpNumber, step]);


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


    // Validation & Submit
    const validateForm = () => {
        const errors: Record<string, string> = {};
        if (!rpNumber.trim()) errors.rpNumber = "RP Number is required";
        if (!selectedVendorId) errors.vendor = "Vendor is required";

        if (selectedItemIds.size === 0 && extraItems.length === 0) {
            errors.items = "Select at least one matching item or add an extra item.";
        }

        // Validate quantities for selected items
        let qtyError = false;
        selectedItemIds.forEach(id => {
            const qty = receivedQuantities[id] || 0;
            if (qty <= 0) {
                errors[`qty-${id}`] = "Quantity must be > 0";
                qtyError = true;
            }
        });

        if (qtyError) errors.items = "Please fix quantity errors.";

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
        // Use the first selected item's PO ID as the main PO ID for linking, or fallback
        // In multi-PO selection, we might need a better way, but for now linking to first is okay or we rely on line items
        // The backend expects a po_id.
        const firstItemId = Array.from(selectedItemIds)[0];
        const initialPoId = availableItems.find(i => i.id === firstItemId)?.purchase_orders.id || "";

        formData.append("po_id", initialPoId);
        formData.append("rp_number", rpNumber);
        formData.append("received_date", receivedDate);
        formData.append("payment_due_date", paymentDueDate);
        formData.append("vendor_id", selectedVendorId);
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

                // NO Splits for Admin GRN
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
                if (item.notes) formData.append(`extra_items[${idx}][notes]`, item.notes);
                // NO Splits for Extra Items in Admin GRN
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
                                        <div className="text-xs text-gray-500">{item.purchase_orders.vendor_name || "No Vendor"}</div>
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
                    <p className="text-sm text-gray-500">Enter vendor details, prices, and confirm receipt.</p>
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
                    <label className="block text-sm font-medium mb-1">RP Number *</label>
                    <input
                        type="text"
                        value={rpNumber}
                        onChange={e => setRpNumber(e.target.value)}
                        className={`w-full rounded-md border px-3 py-2 ${formErrors.rpNumber ? 'border-red-500' : ''}`}
                        placeholder="RP Number"
                    />
                    {formErrors.rpNumber && <p className="text-red-500 text-xs mt-1">{formErrors.rpNumber}</p>}
                </div>
                <div>
                    <label className="block text-sm font-medium mb-1">Resulting Vendor *</label>
                    <select
                        value={selectedVendorId}
                        onChange={e => setSelectedVendorId(e.target.value)}
                        className={`w-full rounded-md border px-3 py-2 ${formErrors.vendor ? 'border-red-500' : ''}`}
                    >
                        <option value="">Select Vendor</option>
                        {vendors.map(v => (
                            <option key={v.id} value={v.id}>{v.name}</option>
                        ))}
                    </select>
                    {formErrors.vendor && <p className="text-red-500 text-xs mt-1">{formErrors.vendor}</p>}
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
                <div>
                    <label className="block text-sm font-medium mb-1">Payment Due Date</label>
                    <input
                        type="date"
                        value={paymentDueDate}
                        onChange={e => setPaymentDueDate(e.target.value)}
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
                            // capture="environment" // Optional: Uncomment to force camera, but standard file picker is usually better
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
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Vendor Price (Unit)</th>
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
                                            className={`w-24 rounded border px-2 py-1 ${formErrors[`qty-${item.id}`] ? "border-red-500" : ""}`}
                                        />
                                        {formErrors[`qty-${item.id}`] && <div className="text-red-500 text-xs">{formErrors[`qty-${item.id}`]}</div>}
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
                    <div key={item.id} className="grid grid-cols-1 md:grid-cols-5 gap-3 p-3 border rounded mb-2">
                        <input type="text" placeholder="Item Name" value={item.product_name} onChange={e => updateExtraItem(item.id, "product_name", e.target.value)} className="w-full border rounded px-2 py-1 text-sm md:col-span-1" />
                        <input type="number" placeholder="Qty" value={item.quantity} onChange={e => updateExtraItem(item.id, "quantity", parseInt(e.target.value) || 0)} className="w-full border rounded px-2 py-1 text-sm" />
                        <input type="text" placeholder="Unit" value={item.unit} onChange={e => updateExtraItem(item.id, "unit", e.target.value)} className="w-full border rounded px-2 py-1 text-sm" />
                        <input type="number" placeholder="Vendor Price" value={item.vendor_price} onChange={e => updateExtraItem(item.id, "vendor_price", parseFloat(e.target.value) || 0)} className="w-full border rounded px-2 py-1 text-sm" />
                        <div className="flex gap-2">
                            <Button type="button" variant="destructive" size="sm" onClick={() => removeExtraItem(item.id)} className="text-white w-full">Remove</Button>
                        </div>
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
                    {step === 0 ? "Select items to receive from vendors." : "Enter vendor details and verify prices."}
                </CardDescription>
            </CardHeader>

            <CardContent>
                {step === 0 ? renderSelectionStep() : renderDetailsStep()}
            </CardContent>
        </Card>
    );
}
