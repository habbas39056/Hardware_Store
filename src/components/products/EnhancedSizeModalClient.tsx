"use client";
import { useState, useTransition, useEffect } from "react";
export interface Product {
  id: string;
  name: string;
  selling_price: number;
  current_stock: number;
  store_id: string;
  product_type?: string;
  code?: string;
  company_code?: string;
  specifications?: any;
  image_url?: string;
  cost_price?: number;
  sku?: string;
  company?: string;
  category?: string;
  warehouse?: string;
  created_at?: string;
}
import {
  Package,
  Plus,
  ShoppingCart,
  Loader2,
  Trash2,
  User,
  Search,
  ChevronLeft,
  X,
} from "lucide-react";
import { processSale } from "@/app/actions/sales-actions";
import { toast } from "sonner";
import { validateGRNImageFile } from "@/lib/utils/grn-storage";
import { processImageForUpload } from "@/lib/utils/image-compression";

interface CartItem {
  product: Product;
  qty: number;
  discountAmount?: number;
  customPrice: number;
}

interface EnhancedSizeModalClientProps {
  products: Product[];
  storeId: string;
  stores?: Array<{ id: string; name: string }>;
  showCartOnly?: boolean;
}

export default function EnhancedSizeModalClient({
  products,
  storeId,
  stores = [],
  showCartOnly = false,
}: EnhancedSizeModalClientProps) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [showCart, setShowCart] = useState(showCartOnly);
  const [discount, setDiscount] = useState(0);
  const [customerType, setCustomerType] = useState<"new" | "existing">("new");
  const [customerName, setCustomerName] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(
    null,
  );
  const [existingCustomers, setExistingCustomers] = useState<
    { id: string; name: string }[]
  >([]);
  const [isCreditSale, setIsCreditSale] = useState(false);
  const [creditCustomerName, setCreditCustomerName] = useState("");
  const [autoCreditToggle, setAutoCreditToggle] = useState(false);
  const [isOnlineSale, setIsOnlineSale] = useState(false);
  const [onlineSaleImage, setOnlineSaleImage] = useState<File | null>(null);
  const [onlineSaleImagePreview, setOnlineSaleImagePreview] = useState<string | null>(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [selectedStoreId, setSelectedStoreId] = useState(storeId);
  const [paymentMethod, setPaymentMethod] = useState<
    "full_cash" | "full_bank" | "split" | "advance"
  >("full_cash");
  const [cashAmount, setCashAmount] = useState(0);
  const [bankAmount, setBankAmount] = useState(0);
  const [isPending, startTransition] = useTransition();
  const [search, setSearch] = useState("");
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState<string>("");
  const [bankName, setBankName] = useState<string>("");
  const [bankAccountNumber, setBankAccountNumber] = useState<string>("");
  const [bankReferenceNumber, setBankReferenceNumber] = useState<string>("");

  // Load existing customers on component mount
  useEffect(() => {
    const fetchCustomers = async () => {
      try {
        const response = await fetch(`/api/customers?storeId=${storeId}`);
        if (response.ok) {
          const data = await response.json();
          setExistingCustomers(data);
        }
      } catch (error) {
        console.error("Error fetching customers:", error);
      }
    };

    fetchCustomers();
  }, [storeId]);

  // --- Size Modal State ---
  const [showSizeModal, setShowSizeModal] = useState(false);
  const [tempProductToAdd, setTempProductToAdd] = useState<Product | null>(
    null,
  );
  const [sizeInput, setSizeInput] = useState("");
  const [isForcedAdvance, setIsForcedAdvance] = useState(false);
  const filteredProducts = products.filter((p) => {
    const query = search.toLowerCase();
    return (
      p.name.toLowerCase().includes(query) ||
      (p.code && p.code.toLowerCase().includes(query)) ||
      (p.company_code && p.company_code.toLowerCase().includes(query))
    );
  });

  const subtotal = cart.reduce((sum, item) => {
    const itemTotal = item.customPrice * item.qty;
    const itemDiscount = item.discountAmount || 0;
    return sum + Math.max(0, itemTotal - itemDiscount);
  }, 0);

  const total = Math.max(0, subtotal - discount);

  const addToCart = (product: Product, forceAdvance: boolean = false) => {
    const type = product.product_type?.toLowerCase().trim();

    // Check if it needs a size selection
    if (type === "sheet" || type === "wood") {
      setTempProductToAdd(product);
      setIsForcedAdvance(forceAdvance);
      setShowSizeModal(true);
      return;
    }

    // Otherwise, add directly
    processAddToCart(product, forceAdvance);
  };

  // Helper function to handle the actual cart insertion
  const processAddToCart = (
    product: Product,
    forceAdvance: boolean = false,
    size?: string,
  ) => {
    setCart((prev) => {
      // Find existing by ID AND Size (so different sizes of the same board stay separate)
      const existing = prev.find(
        (item) =>
          item.product.id === product.id && (item.product as any).size === size,
      );

      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id && (item.product as any).size === size
            ? { ...item, qty: item.qty + 1 }
            : item,
        );
      }

      // Handle Advance Payment logic
      if (
        (forceAdvance || product.current_stock <= 0) &&
        paymentMethod !== "advance"
      ) {
        setPaymentMethod("advance");
        setCashAmount(0);
        setBankAmount(0);
      }

      // Merge size into the product object for the cart display
      const productData = size ? { ...product, size } : product;
      return [...prev, { product: productData, qty: 1, discountAmount: 0, customPrice: product.selling_price }];
    });
  };

  const handleSizeSubmit = () => {
    if (tempProductToAdd && sizeInput.trim()) {
      processAddToCart(tempProductToAdd, isForcedAdvance, sizeInput.trim());
      // Reset
      setShowSizeModal(false);
      setTempProductToAdd(null);
      setSizeInput("");
      setIsForcedAdvance(false);
    }
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => !(item.product.id === productId)));
  };

  const updateCartItemQuantity = (productId: string, newQty: number) => {
    if (newQty <= 0) {
      removeFromCart(productId);
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.product.id === productId ? { ...item, qty: newQty } : item,
      ),
    );
  };

  const updateCartItemDiscount = (productId: string, newDiscount: number) => {
    setCart((prev) =>
      prev.map((item) =>
        item.product.id === productId
          ? { ...item, discountAmount: Math.max(0, newDiscount) }
          : item,
      ),
    );
  };

  const handlePayment = () => {
    if (cart.length === 0) return;

    if (customerType === "new" && !customerName.trim()) {
      alert("Please enter a customer name.");
      return;
    }

    if (customerType === "existing" && !selectedCustomerId) {
      alert("Please select a customer.");
      return;
    }

    // Auto-detect if this should be a credit sale based on payment amounts
    let calculatedIsCreditSale = isCreditSale;
    let calculatedCreditAmountPaid = 0;

    if (paymentMethod === "split") {
      const enteredTotal = cashAmount + bankAmount;
      // Allow manual entry for split payments - no strict validation
      if (enteredTotal < total) {
        calculatedIsCreditSale = true;
        calculatedCreditAmountPaid = enteredTotal;
      } else if (enteredTotal === total) {
        calculatedIsCreditSale = false;
      } else {
        alert(`Payment split total (${enteredTotal}) cannot exceed final total (${total})`);
        return;
      }
    } else if (paymentMethod === "full_cash") {
      if (cashAmount < total) {
        calculatedIsCreditSale = true;
        calculatedCreditAmountPaid = cashAmount;
      } else if (cashAmount === total) {
        calculatedIsCreditSale = false;
      } else {
        alert(`Cash amount (${cashAmount}) cannot exceed final total (${total})`);
        return;
      }
    } else if (paymentMethod === "full_bank") {
      if (bankAmount < total) {
        calculatedIsCreditSale = true;
        calculatedCreditAmountPaid = bankAmount;
      } else if (bankAmount === total) {
        calculatedIsCreditSale = false;
      } else {
        alert(`Bank amount (${bankAmount}) cannot exceed final total (${total})`);
        return;
      }
    } else if (paymentMethod === "advance") {
      // For advance payment, the amount can be any value up to the total
      if (cashAmount < 0 || cashAmount > total) {
        alert(`Advance payment amount must be between 0 and ${total}`);
        return;
      }
    }

    // Update credit sale state if auto-detected
    if (calculatedIsCreditSale !== isCreditSale) {
      setIsCreditSale(calculatedIsCreditSale);
    }

    startTransition(async () => {
      try {
        // Recalculate these inside the async function to ensure we have the latest values
        let finalCalculatedIsCreditSale = isCreditSale;
        let finalCalculatedCreditAmountPaid = 0;

        if (paymentMethod === "split") {
          const enteredTotal = cashAmount + bankAmount;
          if (enteredTotal < total) {
            finalCalculatedIsCreditSale = true;
            finalCalculatedCreditAmountPaid = enteredTotal;
          } else if (enteredTotal === total) {
            finalCalculatedIsCreditSale = false;
          }
        } else if (paymentMethod === "full_cash") {
          if (cashAmount < total) {
            finalCalculatedIsCreditSale = true;
            finalCalculatedCreditAmountPaid = cashAmount;
          } else if (cashAmount === total) {
            finalCalculatedIsCreditSale = false;
          }
        } else if (paymentMethod === "full_bank") {
          if (bankAmount < total) {
            finalCalculatedIsCreditSale = true;
            finalCalculatedCreditAmountPaid = bankAmount;
          } else if (bankAmount === total) {
            finalCalculatedIsCreditSale = false;
          }
        }
        const cartData = cart.map((item) => ({
          product_id: item.product.id,
          qty: item.qty,
          price: item.customPrice,
          discount_amount: item.discountAmount || 0,
          size: (item.product as any).size || null,
        }));

        const creditParams = finalCalculatedIsCreditSale
          ? {
            isCreditSale: true,
            creditCustomerName: creditCustomerName || customerName || "Credit Customer",
            creditAmountPaid: finalCalculatedCreditAmountPaid,
          }
          : undefined;

        const onlineParams = { isOnlineSale, onlineSaleImage };

        const paymentSplitParams = {
          paymentMethod,
          cashAmount: paymentMethod === "advance" ? cashAmount : cashAmount,
          bankAmount: paymentMethod === "advance" ? 0 : bankAmount,
        };

        // Add expected delivery date for advance sales
        const advanceSaleParams =
          paymentMethod === "advance" && expectedDeliveryDate
            ? {
              expectedDeliveryDate,
            }
            : undefined;

        // Add bank details params for bank payments
        const bankDetailsParams =
          (paymentMethod === "full_bank" || paymentMethod === "split") &&
            bankName
            ? {
              bankName,
              bankAccountNumber: bankAccountNumber || undefined,
              bankReferenceNumber: bankReferenceNumber || undefined,
            }
            : undefined;

        const result = await processSale(
          selectedStoreId,
          cartData,
          subtotal,
          discount,
          customerName,
          creditParams,
          onlineParams,
          paymentSplitParams,
          advanceSaleParams,
          bankDetailsParams,
          selectedCustomerId || undefined,
        );

        if (result.success) {
          alert("Sale recorded successfully!");
          setCart([]);
          setDiscount(0);
          setIsCreditSale(false);
          setCreditCustomerName("");
          setIsOnlineSale(false);
          setOnlineSaleImage(null);
          setOnlineSaleImagePreview(null);
          setPaymentMethod("full_cash");
          setCashAmount(total);
          setBankAmount(0);
          setShowCart(false);
        } else {
          // Handle error case where result.success is false
          if (result.error && result.error.includes("Credit limit exceeded")) {
            // Show specific credit limit exceeded message
            alert(`Credit limit exceeded! ${result.error}`);
          } else {
            // Show general error message
            alert(result.error || "Error processing sale. Please try again.");
          }
        }
      } catch (error) {
        console.error("Error processing sale:", error);
        // Handle any unexpected errors
        const errorMessage = error instanceof Error ? error.message : "An unexpected error occurred";
        if (errorMessage.includes("Credit limit exceeded")) {
          alert(`Credit limit exceeded! ${errorMessage}`);
        } else {
          alert("Error processing sale. Please try again.");
        }
      }
    });
  };

  const handleOnlineSaleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const originalFile = e.target.files[0];

      setIsProcessingImage(true);
      toast.info("Processing receipt image...");

      try {
        const processedFile = await processImageForUpload(originalFile);
        const validation = validateGRNImageFile(processedFile, 25);

        if (!validation.isValid) {
          toast.error(validation.error || "Invalid image file");
          return;
        }

        const previewUrl = URL.createObjectURL(processedFile);
        setOnlineSaleImagePreview(previewUrl);
        setOnlineSaleImage(processedFile);
        toast.success("Receipt image ready");
      } catch (error) {
        console.error("Image processing error:", error);
        toast.error("Failed to process image. Try a simpler image.");
      } finally {
        setIsProcessingImage(false);
        e.target.value = "";
      }
    }
  };

  const removeOnlineSaleImage = () => {
    setOnlineSaleImage(null);
    setOnlineSaleImagePreview(null);
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      {!showCartOnly && (
        <div className="bg-white border-b sticky top-0 z-10 shadow-sm">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between py-4">
              <h1 className="text-xl sm:text-2xl font-bold text-black">
                {!showCart ? "Products" : "Your Cart"}
              </h1>
              <div className="flex items-center gap-6">
                <button
                  onClick={() => setShowCart(false)}
                  className={`font-medium text-black ${!showCart ? "border-b-2 border-black pb-1" : "text-gray-700"}`}
                >
                  Shop
                </button>
                <button
                  onClick={() => setShowCart(true)}
                  className={`relative font-medium text-black ${showCart ? "border-b-2 border-black pb-1" : "text-gray-700"}`}
                >
                  Cart
                  {cart.length > 0 && (
                    <span className="absolute -top-2 -right-4 bg-yellow-400 text-black text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
                      {cart.length}
                    </span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6">
        {/* PRODUCTS SECTION */}
        {!showCart && !showCartOnly && (
          <div className="space-y-6">
            <div className="relative max-w-xl">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-500" />
              <input
                type="text"
                placeholder="Search products..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-12 pr-4 py-3 border border-gray-300 rounded-lg focus:border-yellow-500 focus:ring-yellow-500 outline-none text-black placeholder:text-gray-500"
              />
            </div>
            <div className="lg:overflow-y-auto lg:max-h-[calc(100vh-220px)] pr-2 lg:-mr-2 scrollbar-thin scrollbar-thumb-gray-400 scrollbar-track-gray-100">
              {filteredProducts.length === 0 ? (
                <div className="text-center py-20">
                  <Package className="mx-auto h-16 w-16 text-gray-400" />
                  <p className="mt-4 text-lg font-medium text-black">
                    No products found
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 md:gap-6 pb-8">
                  {filteredProducts.map((product) => {
                    const outOfStock = product.current_stock <= 0;
                    return (
                      <div
                        key={product.id}
                        className={`bg-white rounded-lg shadow-sm border overflow-hidden flex flex-col h-full ${outOfStock
                          ? "opacity-60"
                          : "hover:shadow-md transition-shadow"
                          }`}
                      >
                        <div className="p-4 flex-1">
                          <h3 className="font-medium text-black line-clamp-2 min-h-[2.8rem]">
                            {product.name}
                          </h3>
                          <p className="mt-2 text-sm text-black">
                            {outOfStock
                              ? "Out of stock"
                              : `${product.current_stock} available`}
                          </p>
                        </div>
                        <div className="px-4 pb-4 mt-auto">
                          <div className="text-xl font-bold text-black">
                            Rs {product.selling_price}
                          </div>
                          {!outOfStock ? (
                            <button
                              onClick={() => addToCart(product)}
                              className="mt-3 w-full bg-yellow-400 hover:bg-yellow-500 text-black font-medium py-2.5 rounded flex items-center justify-center gap-2 transition-colors"
                            >
                              <Plus size={18} /> Add
                            </button>
                          ) : (
                            <button
                              onClick={() => addToCart(product, true)}
                              className="mt-3 w-full bg-yellow-400 hover:bg-yellow-500 text-black font-medium py-2.5 rounded flex items-center justify-center gap-2 transition-colors"
                            >
                              <Plus size={18} /> Add to Advance Order
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
        {/* ===== SIZE INPUT MODAL ===== */}
        {showSizeModal && (
          <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[100] p-4 backdrop-blur-sm">
            <div className="bg-white rounded-2xl border-2 border-black p-6 max-w-md w-full shadow-2xl animate-in fade-in zoom-in duration-200">
              <h3 className="text-xl font-bold uppercase mb-2 text-black">
                Select Dimensions
              </h3>
              <p className="mb-4 text-gray-500 font-medium">
                {tempProductToAdd?.name}
              </p>

              {/* Quick size selection */}
              <div className="grid grid-cols-2 gap-3 mb-4">
                {["8ft x 4ft", "7ft x 4ft", "6ft x 4ft"].map((s) => (
                  <button
                    key={s}
                    onClick={() => setSizeInput(s)}
                    className={`border-2 border-black py-3 rounded-lg font-bold transition-all ${sizeInput === s
                      ? "bg-yellow-400 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
                      : "bg-white hover:bg-gray-50"
                      }`}
                  >
                    {s}
                  </button>
                ))}
              </div>

              <input
                value={sizeInput}
                onChange={(e) => setSizeInput(e.target.value)}
                placeholder="Or enter custom (e.g. 5ft x 3ft)"
                className="w-full px-4 py-3 border-2 border-black rounded-lg font-bold mb-6 text-black focus:ring-2 focus:ring-yellow-400 outline-none"
                autoFocus
              />

              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setShowSizeModal(false);
                    setSizeInput("");
                  }}
                  className="flex-1 border-2 border-black py-3 font-bold rounded-lg text-black hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSizeSubmit}
                  disabled={!sizeInput.trim()}
                  className="flex-1 bg-yellow-400 border-2 border-black text-black py-3 font-bold rounded-lg disabled:opacity-40 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:shadow-none active:translate-x-[2px] active:translate-y-[2px] transition-all"
                >
                  Add to Cart
                </button>
              </div>
            </div>
          </div>
        )}

        {/* CART / CHECKOUT SECTION */}
        {(showCart || showCartOnly) && (
          <div className="space-y-8">
            {/* Back + Customer Name */}
            <div className="space-y-6">
              {!showCartOnly && (
                <button
                  onClick={() => setShowCart(false)}
                  className="md:hidden flex items-center text-black hover:text-gray-800 mb-2 font-medium"
                >
                  <ChevronLeft size={20} className="mr-1" /> Back to products
                </button>
              )}

              <div className="bg-white rounded-lg shadow-sm border p-6">
                <label className="block text-sm font-medium text-black mb-2">
                  Customer Type
                </label>
                <div className="flex gap-4 mb-4">
                  <label className="inline-flex items-center cursor-pointer">
                    <input
                      type="radio"
                      name="customerType"
                      checked={customerType === "new"}
                      onChange={() => setCustomerType("new")}
                      className="sr-only peer"
                    />
                    <div className="px-4 py-2 rounded-lg border-2 border-gray-200 bg-white font-bold text-black peer-checked:bg-yellow-400 peer-checked:text-black peer-checked:border-yellow-500 transition-colors">
                      New Customer
                    </div>
                  </label>
                  <label className="inline-flex items-center cursor-pointer">
                    <input
                      type="radio"
                      name="customerType"
                      checked={customerType === "existing"}
                      onChange={() => setCustomerType("existing")}
                      className="sr-only peer"
                    />
                    <div className="px-4 py-2 rounded-lg border-2 border-gray-200 bg-white font-bold text-black peer-checked:bg-yellow-400 peer-checked:text-black peer-checked:border-yellow-500 transition-colors">
                      Existing Customer
                    </div>
                  </label>
                </div>

                {customerType === "new" ? (
                  <div>
                    <label className="block text-sm font-medium text-black mb-2">
                      Customer Name *
                    </label>
                    <div className="flex items-center gap-3">
                      <div className="bg-gray-100 p-3 rounded">
                        <User className="text-gray-700" size={20} />
                      </div>
                      <input
                        type="text"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Required - enter customer name"
                        className="flex-1 border border-gray-300 rounded px-4 py-3 focus:border-yellow-500 outline-none text-black placeholder:text-gray-500"
                      />
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block text-sm font-medium text-black mb-2">
                      Select Customer *
                    </label>
                    <div className="flex items-center gap-3">
                      <div className="bg-gray-100 p-3 rounded">
                        <User className="text-gray-700" size={20} />
                      </div>
                      <select
                        value={selectedCustomerId || ""}
                        onChange={(e) => {
                          const customerId = e.target.value;
                          setSelectedCustomerId(customerId);
                          if (customerId) {
                            const customer = existingCustomers.find(
                              (c) => c.id === customerId,
                            );
                            if (customer) {
                              setCustomerName(customer.name);
                            }
                          } else {
                            setCustomerName("");
                          }
                        }}
                        className="flex-1 border border-gray-300 rounded px-4 py-3 focus:border-yellow-500 outline-none text-black bg-white"
                      >
                        <option value="">Choose a customer</option>
                        {existingCustomers.map((customer) => (
                          <option key={customer.id} value={customer.id}>
                            {customer.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {cart.length === 0 ? (
              <div className="bg-white rounded-lg shadow-sm border p-12 text-center">
                <ShoppingCart className="mx-auto h-16 w-16 text-gray-400" />
                <p className="mt-4 text-xl font-medium text-black">
                  Your cart is empty
                </p>
                {!showCartOnly && (
                  <button
                    onClick={() => setShowCart(false)}
                    className="mt-6 bg-yellow-400 hover:bg-yellow-500 text-black font-medium py-3 px-8 rounded"
                  >
                    Continue shopping
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Left: Cart Items + Options */}
                <div className="lg:col-span-2 space-y-6">
                  {/* Scrollable Cart Items */}
                  <div className="bg-white rounded-lg shadow-sm border lg:overflow-hidden">
                    <div className="lg:overflow-y-auto lg:max-h-[calc(100vh-380px)] scrollbar-thin scrollbar-thumb-gray-400 scrollbar-track-gray-100">
                      <div className="divide-y divide-gray-200">
                        {cart.map((item) => (
                          <div
                            key={item.product.id}
                            className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-start gap-5 sm:gap-6"
                          >
                            <div className="flex-1 min-w-0">
                              <h3 className="font-medium text-black line-clamp-2">
                                {item.product.name}
                              </h3>
                              {item.product.hasOwnProperty("size") &&
                                (item.product as any).size && (
                                  <p className="text-sm text-black mt-1">
                                    Size: {(item.product as any).size}
                                  </p>
                                )}
                              <div className="mt-2 flex items-center gap-2">
                                <span className="text-sm font-bold text-gray-500">Rs</span>
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={item.customPrice}
                                  onChange={(e) => {
                                    const newPrice = parseFloat(e.target.value) || 0;
                                    setCart((prevCart) =>
                                      prevCart.map((cItem) =>
                                        cItem.product.id === item.product.id &&
                                          (cItem.product as any).size === (item.product as any).size
                                          ? { ...cItem, customPrice: newPrice }
                                          : cItem
                                      )
                                    );
                                  }}
                                  className="w-24 border border-gray-300 rounded px-2 py-1 focus:border-yellow-500 outline-none text-black font-medium"
                                  placeholder="Price"
                                />
                                <span className="text-sm text-black">× {item.qty}</span>
                              </div>
                              <div className="mt-4 flex flex-wrap gap-5 sm:gap-6">
                                <div>
                                  <label className="block text-sm text-black mb-1">
                                    Quantity
                                  </label>
                                  <input
                                    type="number"
                                    min="1"
                                    value={item.qty}
                                    onChange={(e) =>
                                      updateCartItemQuantity(
                                        item.product.id,
                                        Number(e.target.value),
                                      )
                                    }
                                    className="w-20 border border-gray-300 rounded px-3 py-2 text-center focus:border-yellow-500 text-black"
                                  />
                                </div>
                                <div>
                                  <label className="block text-sm text-black mb-1">
                                    Discount
                                  </label>
                                  <input
                                    type="number"
                                    min="0"
                                    value={item.discountAmount || 0}
                                    onChange={(e) =>
                                      updateCartItemDiscount(
                                        item.product.id,
                                        Number(e.target.value),
                                      )
                                    }
                                    className="w-24 border border-gray-300 rounded px-3 py-2 text-right focus:border-yellow-500 text-black"
                                  />
                                </div>
                                <button
                                  onClick={() =>
                                    removeFromCart(item.product.id)
                                  }
                                  className="text-red-600 hover:text-red-800 self-end mt-5 sm:mt-0"
                                >
                                  <Trash2 size={22} />
                                </button>
                              </div>
                            </div>
                            <div className="text-right font-medium text-black whitespace-nowrap min-w-[110px] mt-2 sm:mt-0">
                              Rs{" "}
                              {Math.max(
                                0,
                                item.customPrice * item.qty -
                                (item.discountAmount || 0),
                              ).toFixed(2)}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right: Scrollable Order Summary (now matches product/cart list style) */}
                {/* Right: Order Summary - Fixed Height and Sticky Footer */}
                <div className="lg:col-span-1 lg:h-[calc(100vh-140px)] flex flex-col bg-white rounded-lg shadow-sm border lg:overflow-hidden">
                  <div className="bg-white rounded-lg shadow-sm border lg:overflow-hidden">
                    <div className="lg:overflow-y-auto lg:max-h-[calc(100vh-380px)] scrollbar-thin scrollbar-thumb-gray-400 scrollbar-track-gray-100 pr-2 lg:-mr-2">
                      {/* Store, Credit, Online toggles */}
                      <div className="bg-white rounded-lg shadow-sm border p-6 space-y-6">
                        {stores.length > 0 && (
                          <div>
                            <label className="block text-sm font-medium text-black mb-2">
                              Store
                            </label>
                            <select
                              value={selectedStoreId}
                              onChange={(e) =>
                                setSelectedStoreId(e.target.value)
                              }
                              className="w-full border border-gray-300 rounded px-4 py-3 focus:border-yellow-500 text-black"
                            >
                              {stores.map((store) => (
                                <option key={store.id} value={store.id}>
                                  {store.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                        <div className="flex items-center justify-between py-2">
                          <span className="font-medium text-black">
                            Credit Sale
                          </span>
                          <input
                            type="checkbox"
                            checked={isCreditSale}
                            onChange={(e) => setIsCreditSale(e.target.checked)}
                            className="h-5 w-5 rounded"
                          />
                        </div>
                        <div className="flex items-center justify-between py-2">
                          <span className="font-medium text-black">
                            Online Sale
                          </span>
                          <input
                            type="checkbox"
                            checked={isOnlineSale}
                            onChange={(e) => setIsOnlineSale(e.target.checked)}
                            className="h-5 w-5 rounded"
                          />
                        </div>
                        {isOnlineSale && (
                          <div className="relative mt-4">
                            <label className="block text-sm font-medium text-black mb-2">
                              Upload Proof of Online Sale
                            </label>
                            {onlineSaleImagePreview ? (
                              <div className="border border-yellow-300 bg-yellow-50 rounded-lg p-2 text-center relative h-24">
                                <img src={onlineSaleImagePreview} alt="Receipt proof" className="mx-auto h-full object-contain" />
                                <button
                                  type="button"
                                  onClick={(e) => { e.preventDefault(); removeOnlineSaleImage(); }}
                                  className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 hover:bg-red-600 transition-colors"
                                >
                                  <X size={12} />
                                </button>
                              </div>
                            ) : (
                              <label
                                htmlFor="online-sale-image-upload"
                                className={`flex flex-col items-center justify-center border border-dashed rounded-lg p-2 h-24 cursor-pointer transition-colors
                                          ${isProcessingImage ? 'bg-gray-100 border-gray-300' : 'hover:border-yellow-400 hover:bg-yellow-50 border-gray-300 text-black'}`}
                              >
                                {isProcessingImage ? (
                                  <div className="flex flex-col items-center text-gray-400 animate-pulse">
                                    <div className="h-4 w-4 bg-gray-300 rounded-full mb-1"></div>
                                    <span className="text-xs font-bold">Compressing...</span>
                                  </div>
                                ) : (
                                  <>
                                    <span className="text-lg mb-1">🧾</span>
                                    <p className="text-xs font-bold">Tap to Upload Receipt</p>
                                  </>
                                )}
                              </label>
                            )}
                            <input
                              id="online-sale-image-upload"
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={handleOnlineSaleImageUpload}
                              disabled={isProcessingImage}
                            />
                          </div>
                        )}
                      </div>
                      <div className="p-6 space-y-6">
                        <h2 className="text-xl font-bold text-black sticky top-0 bg-white z-10 pb-2 border-b">
                          Order Summary
                        </h2>

                        <div className="space-y-4">
                          <div className="flex justify-between text-black">
                            <span>Subtotal</span>
                            <span>Rs {subtotal.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-black">Discount</span>
                            <input
                              type="number"
                              min="0"
                              max={subtotal}
                              value={discount}
                              onChange={(e) =>
                                setDiscount(Math.max(0, Number(e.target.value)))
                              }
                              className="w-24 border border-gray-300 rounded px-3 py-2 text-right focus:border-yellow-500 text-black"
                            />
                          </div>
                          <div className="pt-4 border-t font-bold text-xl flex justify-between text-black">
                            <span>Total</span>
                            <span>Rs {total.toFixed(2)}</span>
                          </div>
                        </div>

                        <div className="space-y-4">
                          <div className="font-medium text-black">
                            Payment Method
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <button
                              onClick={() => {
                                setPaymentMethod("full_cash");
                                setCashAmount(total);
                                setBankAmount(0);
                                // Auto-toggle credit if needed based on payment amount vs total
                                setIsCreditSale(false); // Start with non-credit, will be auto-toggled in handlePayment if needed
                              }}
                              className={`py-2 px-3 rounded border font-medium text-black ${paymentMethod === "full_cash"
                                ? "bg-yellow-50 border-yellow-500"
                                : "border-gray-300 hover:bg-gray-50"
                                }`}
                            >
                              Cash
                            </button>
                            <button
                              onClick={() => {
                                setPaymentMethod("full_bank");
                                setCashAmount(0);
                                setBankAmount(total);
                                // Auto-toggle credit if needed based on payment amount vs total
                                setIsCreditSale(false); // Start with non-credit, will be auto-toggled in handlePayment if needed
                              }}
                              className={`py-3 px-4 rounded border font-medium text-black ${paymentMethod === "full_bank"
                                ? "bg-yellow-50 border-yellow-500"
                                : "border-gray-300 hover:bg-gray-50"
                                }`}
                            >
                              Bank
                            </button>
                            <button
                              onClick={() => {
                                setPaymentMethod("split");
                                setCashAmount(total / 2);
                                setBankAmount(total / 2);
                                // Auto-toggle credit if needed based on payment amount vs total
                                setIsCreditSale(false); // Start with non-credit, will be auto-toggled in handlePayment if needed
                              }}
                              className={`py-2 px-3 rounded border font-medium text-black col-span-2 ${paymentMethod === "split"
                                ? "bg-yellow-50 border-yellow-500"
                                : "border-gray-300 hover:bg-gray-50"
                                }`}
                            >
                              Split Payment
                            </button>
                            <button
                              onClick={() => {
                                setPaymentMethod("advance");
                                setCashAmount(0);
                                setBankAmount(0);
                              }}
                              className={`py-2 px-3 rounded border font-medium text-black col-span-2 ${paymentMethod === "advance"
                                ? "bg-yellow-50 border-yellow-500"
                                : "border-gray-300 hover:bg-gray-50"
                                }`}
                            >
                              Advance
                            </button>
                          </div>

                          {paymentMethod === "split" && (
                            <div className="space-y-4 pt-2">
                              <div>
                                <label className="block text-sm text-black mb-1">
                                  Cash Amount
                                </label>
                                <input
                                  type="number"
                                  value={cashAmount}
                                  onChange={(e) => {
                                    const v = Number(e.target.value) || 0;
                                    setCashAmount(v);
                                    // Don't automatically adjust bank amount - let user control both manually
                                  }}
                                  className="w-full border border-gray-300 rounded px-4 py-2 focus:border-yellow-500 text-black"
                                />
                              </div>
                              <div>
                                <label className="block text-sm text-black mb-1">
                                  Bank Amount
                                </label>
                                <input
                                  type="number"
                                  value={bankAmount}
                                  onChange={(e) => {
                                    const v = Number(e.target.value) || 0;
                                    setBankAmount(v);
                                    // Don't automatically adjust cash amount - let user control both manually
                                  }}
                                  className="w-full border border-gray-300 rounded px-4 py-2 focus:border-yellow-500 text-black"
                                />
                              </div>
                              <div>
                                <label className="block text-sm text-black mb-1">
                                  Bank Name
                                </label>
                                <input
                                  type="text"
                                  value={bankName}
                                  onChange={(e) => setBankName(e.target.value)}
                                  className="w-full border border-gray-300 rounded px-4 py-2 focus:border-yellow-500 text-black"
                                  placeholder="Enter bank name"
                                />
                              </div>
                              <div>
                                <label className="block text-sm text-black mb-1">
                                  Account Number (Optional)
                                </label>
                                <input
                                  type="text"
                                  value={bankAccountNumber}
                                  onChange={(e) =>
                                    setBankAccountNumber(e.target.value)
                                  }
                                  className="w-full border border-gray-300 rounded px-4 py-2 focus:border-yellow-500 text-black"
                                  placeholder="Enter account number"
                                />
                              </div>
                              <div>
                                <label className="block text-sm text-black mb-1">
                                  Reference Number (Optional)
                                </label>
                                <input
                                  type="text"
                                  value={bankReferenceNumber}
                                  onChange={(e) =>
                                    setBankReferenceNumber(e.target.value)
                                  }
                                  className="w-full border border-gray-300 rounded px-4 py-2 focus:border-yellow-500 text-black"
                                  placeholder="Enter reference number"
                                />
                              </div>
                            </div>
                          )}

                          {(paymentMethod === "full_cash" ||
                            paymentMethod === "full_bank") && (
                              <div className="space-y-4 pt-2">
                                <div>
                                  <label className="block text-sm text-black mb-1">
                                    {paymentMethod === "full_cash"
                                      ? "Cash"
                                      : "Bank"}{" "}
                                    Amount
                                  </label>
                                  <input
                                    type="number"
                                    value={
                                      paymentMethod === "full_cash"
                                        ? cashAmount
                                        : bankAmount
                                    }
                                    onChange={(e) =>
                                      paymentMethod === "full_cash"
                                        ? setCashAmount(Number(e.target.value))
                                        : setBankAmount(Number(e.target.value))
                                    }
                                    className="w-full border border-gray-300 rounded px-4 py-2 focus:border-yellow-500 text-black"
                                  />
                                </div>

                                {paymentMethod === "full_bank" && (
                                  <div>
                                    <label className="block text-sm text-black mb-1">
                                      Bank Name
                                    </label>
                                    <input
                                      type="text"
                                      value={bankName}
                                      onChange={(e) =>
                                        setBankName(e.target.value)
                                      }
                                      className="w-full border border-gray-300 rounded px-4 py-2 focus:border-yellow-500 text-black"
                                      placeholder="Enter bank name"
                                    />
                                  </div>
                                )}

                                {paymentMethod === "full_bank" && (
                                  <div>
                                    <label className="block text-sm text-black mb-1">
                                      Account Number (Optional)
                                    </label>
                                    <input
                                      type="text"
                                      value={bankAccountNumber}
                                      onChange={(e) =>
                                        setBankAccountNumber(e.target.value)
                                      }
                                      className="w-full border border-gray-300 rounded px-4 py-2 focus:border-yellow-500 text-black"
                                      placeholder="Enter account number"
                                    />
                                  </div>
                                )}

                                {paymentMethod === "full_bank" && (
                                  <div>
                                    <label className="block text-sm text-black mb-1">
                                      Reference Number (Optional)
                                    </label>
                                    <input
                                      type="text"
                                      value={bankReferenceNumber}
                                      onChange={(e) =>
                                        setBankReferenceNumber(e.target.value)
                                      }
                                      className="w-full border border-gray-300 rounded px-4 py-2 focus:border-yellow-500 text-black"
                                      placeholder="Enter reference number"
                                    />
                                  </div>
                                )}
                              </div>
                            )}

                          {paymentMethod === "advance" && (
                            <div className="space-y-4 pt-2">
                              <div>
                                <label className="block text-sm text-black mb-1">
                                  Advance Payment Amount (Rs)
                                </label>
                                <input
                                  type="number"
                                  value={cashAmount}
                                  onChange={(e) => {
                                    const v = Number(e.target.value) || 0;
                                    // For advance, we only track the advance amount in cashAmount field
                                    setCashAmount(v);
                                    // Ensure we don't exceed the total
                                    if (v > total) {
                                      setCashAmount(total);
                                    }
                                  }}
                                  min="0"
                                  max={total}
                                  step="0.01"
                                  className="w-full border border-gray-300 rounded px-4 py-2 focus:border-yellow-500 text-black"
                                  placeholder={`Enter amount up to ${total}`}
                                />
                                <p className="text-xs text-gray-500 mt-1">
                                  Amount paid in advance (max: Rs{" "}
                                  {total.toFixed(2)})
                                </p>
                              </div>
                              <div>
                                <label className="block text-sm text-black mb-1">
                                  Expected Delivery Date
                                </label>
                                <input
                                  type="date"
                                  value={expectedDeliveryDate}
                                  onChange={(e) =>
                                    setExpectedDeliveryDate(e.target.value)
                                  }
                                  className="w-full border border-gray-300 rounded px-4 py-2 focus:border-yellow-500 text-black"
                                />
                              </div>
                            </div>
                          )}
                          <button
                            onClick={handlePayment}
                            disabled={
                              isPending ||
                              cart.length === 0 ||
                              (customerType === "new" &&
                                !customerName.trim()) ||
                              (customerType === "existing" &&
                                !selectedCustomerId)
                            }
                            className="w-full bg-yellow-400 hover:bg-yellow-500 text-black font-bold py-4 rounded-lg text-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-colors"
                          >
                            {isPending && (
                              <Loader2 className="animate-spin" size={22} />
                            )}
                            {isPending
                              ? "Processing..."
                              : "Confirm & Place Order"}
                          </button>
                        </div>

                        <div className="pt-6 pb-2">
                          {/* <button
                            onClick={handlePayment}
                            disabled={
                              isPending ||
                              cart.length === 0 ||
                              (customerType === "new" &&
                                !customerName.trim()) ||
                              (customerType === "existing" &&
                                !selectedCustomerId)
                            }
                            className="w-full bg-yellow-400 hover:bg-yellow-500 text-black font-bold py-4 rounded-lg text-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-colors"
                          >
                            {isPending && (
                              <Loader2 className="animate-spin" size={22} />
                            )}
                            {isPending
                              ? "Processing..."
                              : "Confirm & Place Order old "}
                          </button> */}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
