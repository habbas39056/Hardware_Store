"use client";
import { useState, useTransition, useEffect, useRef } from "react";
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
  Banknote,
  Landmark,
  GitFork,
  CalendarDays,
  FileText,
  Minus,
  CreditCard,
  Image as ImageIcon,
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
  const [accountType, setAccountType] = useState<"standard" | "premium">("standard");
  const [referenceNumber, setReferenceNumber] = useState<string>("");

  const discountInputRef = useRef<HTMLInputElement>(null);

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

  const removeFromCart = (productId: string, size?: string) => {
    setCart((prev) => prev.filter((item) => !(item.product.id === productId && (item.product as any).size === size)));
  };

  const updateCartItemQuantity = (productId: string, size: string | undefined, newQty: number) => {
    if (newQty <= 0) {
      removeFromCart(productId, size);
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.product.id === productId && (item.product as any).size === size 
        ? { ...item, qty: newQty } 
        : item,
      ),
    );
  };

  const updateCartItemDiscount = (productId: string, size: string | undefined, newDiscount: number) => {
    setCart((prev) =>
      prev.map((item) =>
        item.product.id === productId && (item.product as any).size === size
          ? { ...item, discountAmount: Math.max(0, newDiscount) }
          : item,
      ),
    );
  };

  const updateCartItemPrice = (productId: string, size: string | undefined, newPrice: number) => {
    setCart((prev) =>
      prev.map((item) =>
        item.product.id === productId && (item.product as any).size === size
          ? { ...item, customPrice: Math.max(0, newPrice) }
          : item,
      ),
    );
  };

  // Sync payment amounts when total changes
  useEffect(() => {
    if (paymentMethod === "full_cash") {
      setCashAmount(total);
      setBankAmount(0);
    } else if (paymentMethod === "full_bank") {
      setCashAmount(0);
      setBankAmount(total);
    } else if (paymentMethod === "split") {
      // Keep split ratio if possible, otherwise reset to 50/50
      setCashAmount(total / 2);
      setBankAmount(total / 2);
    }
  }, [total, paymentMethod]);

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

        const onlineParams = { 
          isOnlineSale: isOnlineSale || paymentMethod === "full_bank", 
          onlineSaleImage 
        };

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
              <h1 className="text-xl sm:text-2xl font-bold text-black font-black uppercase tracking-tight">
                {!showCart ? "Terminal" : "Checkout"}
              </h1>
              <div className="flex items-center gap-6">
                <button
                  type="button"
                  onClick={() => setShowCart(false)}
                  className={`font-black text-xs uppercase tracking-widest transition-all ${!showCart ? "text-black border-b-2 border-black pb-1" : "text-slate-400 hover:text-slate-600"}`}
                >
                  Shop
                </button>
                <button
                  type="button"
                  onClick={() => setShowCart(true)}
                  className={`relative font-black text-xs uppercase tracking-widest transition-all ${showCart ? "text-black border-b-2 border-black pb-1" : "text-gray-700"}`}
                >
                  Cart
                  {cart.length > 0 && (
                    <span className="absolute -top-2 -right-4 bg-black text-white text-[10px] font-black rounded-full w-5 h-5 flex items-center justify-center border-2 border-white shadow-sm">
                      {cart.length}
                    </span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6">
        {/* PRODUCTS GRID (Only shown when not in checkout) */}
        {!showCart && !showCartOnly && (
          <div className="space-y-6">
            <div className="relative max-w-xl group">
              <div className="absolute left-4 top-1/2 -translate-y-1/2 bg-slate-100 p-1.5 rounded text-slate-500 group-focus-within:bg-black group-focus-within:text-white transition-all">
                <Search size={18} />
              </div>
              <input
                type="text"
                placeholder="Search inventory..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-14 pr-4 py-4 bg-white border-2 border-slate-100 rounded-2xl focus:border-black outline-none text-black font-bold placeholder:text-slate-400 transition-all shadow-sm"
              />
            </div>
            
            {/* Checkout Shortcut */}
            {cart.length > 0 && (
              <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-30 animate-bounce">
                <button
                  type="button"
                  onClick={() => setShowCart(true)}
                  className="bg-black text-white px-8 py-4 rounded-3xl font-black uppercase tracking-[0.2em] text-xs shadow-[0_20px_50px_rgba(0,0,0,0.3)] hover:scale-110 active:scale-95 transition-all flex items-center gap-3 border-2 border-white/20 backdrop-blur-md"
                >
                  <ShoppingCart size={18} strokeWidth={3} />
                  Checkout Now ({cart.length})
                </button>
              </div>
            )}
            
            <div className="space-y-6">
              {filteredProducts.length === 0 ? (
                <div className="text-center py-20 bg-white rounded-3xl border-2 border-dashed border-slate-100">
                  <Package className="mx-auto h-16 w-16 text-slate-100 mb-4" />
                  <p className="text-slate-400 font-black uppercase tracking-widest text-xs">No products matched your search</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6 pb-20">
                  {filteredProducts.map((product) => {
                    const outOfStock = product.current_stock <= 0;
                    return (
                      <div
                        key={product.id}
                        className={`bg-white rounded-3xl border-2 border-slate-50 p-2 group transition-all hover:border-black hover:shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] ${outOfStock ? "opacity-50 grayscale" : ""}`}
                      >
                        <div className="aspect-square bg-slate-100 rounded-2xl mb-3 flex items-center justify-center overflow-hidden relative">
                           {product.image_url ? (
                            <img src={product.image_url} alt={product.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                           ) : (
                            <Package className="text-slate-300" size={40} />
                           )}
                           {outOfStock && (
                            <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                              <span className="text-white font-black text-[10px] uppercase tracking-widest border-2 border-white px-2 py-1 rotate-12">Sold Out</span>
                            </div>
                           )}
                        </div>
                        <div className="p-2 space-y-1">
                          <h3 className="font-black text-slate-800 text-sm line-clamp-1">{product.name}</h3>
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                            Stock: {product.current_stock} units
                          </p>
                          <div className="pt-2 flex items-center justify-between">
                            <span className="text-lg font-black text-black">Rs {product.selling_price}</span>
                            <button
                              type="button"
                              onClick={() => addToCart(product, outOfStock)}
                              className={`p-2 rounded-xl transition-all ${outOfStock ? "bg-slate-200 text-slate-400" : "bg-black text-white hover:scale-110 active:scale-95"}`}
                            >
                              <Plus size={20} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* DIMENSIONS MODAL */}
        {showSizeModal && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[100] p-4 backdrop-blur-md">
            <div className="bg-white rounded-3xl border-4 border-black p-8 max-w-md w-full shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] animate-in fade-in zoom-in duration-200">
              <div className="flex justify-between items-start mb-6">
                 <div>
                   <h3 className="text-2xl font-black uppercase tracking-tight text-black">Dimensions</h3>
                   <p className="text-slate-500 font-bold text-sm">{tempProductToAdd?.name}</p>
                 </div>
                 <button type="button" onClick={() => setShowSizeModal(false)} className="p-2 hover:bg-slate-100 rounded-full transition-colors">
                    <X size={24} />
                 </button>
              </div>

              <div className="grid grid-cols-1 gap-4 mb-8">
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    {["8ft x 4ft", "7ft x 4ft", "6ft x 4ft", "4ft x 4ft"].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSizeInput(s)}
                        className={`py-4 rounded-xl font-black text-xs uppercase tracking-widest border-2 transition-all ${sizeInput === s
                          ? "bg-black text-white border-black shadow-lg"
                          : "bg-white text-slate-400 border-slate-100 hover:border-slate-300"
                          }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                  <div className="relative pt-2">
                    <input
                      value={sizeInput}
                      onChange={(e) => setSizeInput(e.target.value)}
                      placeholder="Custom (e.g. 5.5ft x 3ft)"
                      className="w-full px-5 py-4 bg-slate-50 border-2 border-transparent rounded-2xl font-bold text-black focus:border-black outline-none transition-all placeholder:text-slate-400"
                      autoFocus
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  onClick={handleSizeSubmit}
                  disabled={!sizeInput.trim()}
                  className="w-full bg-black text-white py-5 font-black uppercase tracking-widest rounded-2xl disabled:opacity-30 shadow-xl active:scale-[0.98] transition-all"
                >
                  Confirm & Add to Cart
                </button>
              </div>
            </div>
          </div>
        )}

        {/* CHECKOUT SECTION */}
        {(showCart || showCartOnly) && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
            {/* Left Column: Checkout Controls */}
            <div className="space-y-6">
              {!showCartOnly && (
                <button
                  type="button"
                  onClick={() => setShowCart(false)}
                  className="flex items-center text-slate-400 hover:text-black font-black uppercase tracking-widest text-[10px] transition-colors"
                >
                  <ChevronLeft size={16} className="mr-1" /> Back to Terminal
                </button>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Customer & Account Card */}
                <div className="bg-white rounded-3xl shadow-sm border border-slate-100 p-6 space-y-6">
                  <div className="space-y-3">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Customer Status</label>
                    <div className="flex gap-2">
                      {[
                        { id: "new" as const, label: "New Customer" },
                        { id: "existing" as const, label: "Existing Customer" }
                      ].map((type) => (
                        <button
                          key={type.id}
                          type="button"
                          onClick={() => {
                            setCustomerType(type.id);
                            if (type.id === "new") {
                              setSelectedCustomerId(null);
                              setCustomerName("");
                            }
                          }}
                          className={`flex-1 py-3 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all ${
                            customerType === type.id 
                            ? "bg-black text-white shadow-lg" 
                            : "bg-slate-50 text-slate-400 hover:bg-slate-100"
                          }`}
                        >
                          {type.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                      {customerType === "new" ? "New Customer Name" : "Select Existing Customer"}
                    </label>
                    <div className="relative group">
                      <div className="absolute left-3 top-1/2 -translate-y-1/2 bg-slate-50 p-1.5 rounded text-slate-500">
                        <User size={14} />
                      </div>
                      
                      {customerType === "new" ? (
                        <input
                          type="text"
                          value={customerName || ""}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder="Enter Customer Name"
                          className="w-full pl-11 pr-4 py-4 bg-slate-50 border-2 border-transparent rounded-2xl focus:border-black outline-none text-black font-bold transition-all placeholder:text-slate-400"
                        />
                      ) : (
                        <div className="relative">
                          <select
                            value={selectedCustomerId || ""}
                            onChange={(e) => {
                              const id = e.target.value;
                              setSelectedCustomerId(id);
                              const cust = existingCustomers.find(c => c.id === id);
                              if (cust) setCustomerName(cust.name);
                            }}
                            className="w-full pl-11 pr-10 py-4 bg-slate-50 border-2 border-transparent rounded-2xl focus:border-black outline-none text-black font-bold appearance-none transition-all cursor-pointer"
                          >
                            <option value="" disabled>Select a customer...</option>
                            {existingCustomers.map((cust) => (
                              <option key={cust.id} value={cust.id}>
                                {cust.name.toUpperCase()}
                              </option>
                            ))}
                          </select>
                          <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                            <Plus size={16} className="rotate-45" />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Settings Card */}
                <div className="bg-white rounded-3xl shadow-sm border border-slate-100 p-6 space-y-6">
                  <h3 className="text-xs font-black text-slate-800 uppercase tracking-widest">Order Settings</h3>
                  <div className="space-y-3">
                    {[
                      { id: "credit", label: "Credit Sale", state: isCreditSale, setter: setIsCreditSale },
                      { id: "online", label: "Online Payment", state: isOnlineSale, setter: setIsOnlineSale }
                    ].map((row) => (
                      <div key={row.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-2xl">
                        <span className="text-xs font-black uppercase text-slate-600">{row.label}</span>
                        <input
                          type="checkbox"
                          checked={row.state}
                          onChange={(e) => row.setter(e.target.checked)}
                          className="h-6 w-6 rounded-lg border-2 border-slate-200 text-black focus:ring-0 cursor-pointer"
                        />
                      </div>
                    ))}
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      value={referenceNumber || ""}
                      onChange={(e) => setReferenceNumber(e.target.value)}
                      placeholder="Ref / PO Number"
                      className="w-full px-4 py-3 bg-slate-50 border-2 border-transparent rounded-xl font-bold text-xs text-black focus:border-black outline-none transition-all placeholder:text-slate-400"
                    />
                  </div>
                </div>
              </div>

              {/* Payment Method Grid */}
              <div className="bg-white rounded-3xl shadow-sm border border-slate-100 p-6 space-y-6">
                <h3 className="text-xs font-black text-slate-800 uppercase tracking-widest">Payment Method</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {[
                    { id: "full_cash", label: "Cash", icon: Banknote },
                    { id: "full_bank", label: "Bank", icon: Landmark },
                    { id: "split", label: "Split", icon: GitFork },
                    { id: "advance", label: "Advance", icon: CalendarDays }
                  ].map((method) => {
                    const IconComp = method.icon;
                    return (
                      <button
                        key={method.id}
                        type="button"
                        onClick={() => {
                          setPaymentMethod(method.id as any);
                          if (method.id === "full_cash") { setCashAmount(total); setBankAmount(0); }
                          if (method.id === "full_bank") { setCashAmount(0); setBankAmount(total); }
                          if (method.id === "split") { setCashAmount(total / 2); setBankAmount(total / 2); }
                          if (method.id === "advance") { setCashAmount(0); setBankAmount(0); }
                        }}
                        className={`flex flex-col items-center justify-center gap-3 p-4 rounded-2xl border-2 transition-all ${
                          paymentMethod === method.id
                            ? "border-black bg-white shadow-[0_4px_0_0_rgba(0,0,0,1)] -translate-y-1"
                            : "border-transparent bg-slate-50 text-slate-300 hover:bg-slate-100"
                        }`}
                      >
                        <IconComp className={paymentMethod === method.id ? "text-black" : "text-slate-300"} size={20} />
                        <span className="font-black text-[9px] uppercase tracking-widest">{method.label}</span>
                      </button>
                    )
                  })}
                </div>

                {/* Conditional Payment Inputs */}
                <div className="space-y-4 pt-4 border-t border-slate-50">
                  {/* Cash Details */}
                  {(paymentMethod === "full_cash" || paymentMethod === "split" || paymentMethod === "advance") && (
                    <div className="space-y-2 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                        {paymentMethod === "advance" ? "Advance Deposit (Cash)" : paymentMethod === "split" ? "Cash Portion" : "Cash Received"}
                      </label>
                      <input
                        type="number"
                        value={cashAmount || ""}
                        onChange={(e) => setCashAmount(Number(e.target.value) || 0)}
                        className="w-full bg-white px-4 py-3 border-2 border-slate-100 rounded-xl font-black text-lg text-black focus:border-black outline-none transition-all"
                      />
                    </div>
                  )}

                  {/* Bank Details */}
                  {(paymentMethod === "full_bank" || paymentMethod === "split") && (
                    <div className="space-y-4 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                      {paymentMethod === "split" && (
                        <div className="space-y-2">
                           <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Bank Portion</label>
                           <input
                            type="number"
                            value={bankAmount || ""}
                            onChange={(e) => setBankAmount(Number(e.target.value) || 0)}
                            className="w-full bg-white px-4 py-3 border-2 border-slate-100 rounded-xl font-black text-lg text-black focus:border-black outline-none transition-all"
                          />
                        </div>
                      )}
                      
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Bank Name</label>
                          <input
                            placeholder="e.g. HBL"
                            value={bankName || ""}
                            onChange={(e) => setBankName(e.target.value)}
                            className="w-full bg-white px-4 py-3 border-2 border-slate-100 rounded-xl font-bold text-xs text-black focus:border-black outline-none transition-all placeholder:text-slate-400"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Ref #</label>
                          <input
                            placeholder="Optional"
                            value={bankReferenceNumber || ""}
                            onChange={(e) => setBankReferenceNumber(e.target.value)}
                            className="w-full bg-white px-4 py-3 border-2 border-slate-100 rounded-xl font-bold text-xs text-black focus:border-black outline-none transition-all placeholder:text-slate-400"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Advance Date */}
                  {paymentMethod === "advance" && (
                    <div className="space-y-2 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                       <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Expected Delivery Date</label>
                       <input
                        type="date"
                        value={expectedDeliveryDate || ""}
                        onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                        className="w-full bg-white px-4 py-3 border-2 border-slate-100 rounded-xl font-black text-xs text-black focus:border-black outline-none transition-all"
                      />
                    </div>
                  )}

                  {/* Proof Image for Bank/Online */}
                  {(isOnlineSale || paymentMethod === "full_bank") && (
                    <div className="space-y-4 p-6 bg-slate-900 rounded-3xl border-4 border-black shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
                      <div className="flex items-center justify-between">
                        <label className="text-[10px] font-black text-white uppercase tracking-[0.2em]">Payment Proof / Receipt</label>
                        {onlineSaleImagePreview && (
                          <button 
                            onClick={removeOnlineSaleImage}
                            className="bg-red-500 text-white p-1 rounded-full hover:scale-110 transition-transform"
                          >
                            <X size={14} />
                          </button>
                        )}
                      </div>
                      
                      {onlineSaleImagePreview ? (
                        <div className="relative aspect-[16/9] rounded-2xl overflow-hidden border-2 border-white/20 group">
                          <img 
                            src={onlineSaleImagePreview} 
                            alt="Receipt Preview" 
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                          />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <label className="cursor-pointer bg-white text-black px-4 py-2 rounded-xl font-black text-[10px] uppercase tracking-widest">Replace Image</label>
                          </div>
                          <input 
                            type="file" 
                            id="receipt-upload" 
                            className="hidden" 
                            accept="image/*" 
                            onChange={handleOnlineSaleImageUpload} 
                            disabled={isProcessingImage} 
                          />
                        </div>
                      ) : (
                        <label className="flex flex-col items-center justify-center p-8 border-2 border-dashed border-white/20 rounded-2xl cursor-pointer hover:bg-white/5 transition-all group">
                          <div className="p-4 bg-white/10 rounded-2xl mb-4 group-hover:bg-white/20 transition-all">
                            {isProcessingImage ? (
                              <Loader2 className="text-white animate-spin" size={32} />
                            ) : (
                              <ImageIcon className="text-white" size={32} />
                            )}
                          </div>
                          <span className="text-[10px] font-black text-white uppercase tracking-widest">Upload Receipt</span>
                          <span className="text-[8px] font-bold text-white/40 uppercase tracking-widest mt-1">Image format only</span>
                          <input 
                            type="file" 
                            className="hidden" 
                            accept="image/*" 
                            onChange={handleOnlineSaleImageUpload} 
                            disabled={isProcessingImage} 
                          />
                        </label>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Financial Box */}
              <div className="bg-[#E9EBED] rounded-[2.5rem] p-8 space-y-4 relative overflow-hidden">
                <div className="absolute top-0 right-0 p-8 opacity-10">
                   <Landmark size={120} />
                </div>
                
                <div className="space-y-3 font-black text-slate-500 text-xs uppercase tracking-[0.1em] relative z-10">
                  <div className="flex justify-between items-center">
                    <span>Subtotal</span>
                    <span className="text-black font-black">Rs {subtotal.toLocaleString()}</span>
                  </div>
                  {/* Tax removed */}
                  <div className="flex justify-between items-center bg-red-50 p-4 rounded-2xl border border-red-100">
                    <span className="text-red-500">Discount Amount</span>
                    <div className="flex items-center gap-2">
                       <span className="text-red-500">-Rs</span>
                       <input
                        ref={discountInputRef}
                        type="number"
                        value={discount || ""}
                        onChange={(e) => setDiscount(Math.max(0, Number(e.target.value)))}
                        className="w-24 bg-transparent border-b-2 border-red-200 focus:border-red-500 outline-none text-red-500 text-right font-black"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-8 border-t border-slate-300 flex flex-col items-end relative z-10">
                   <span className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em] mb-2">Total Payable</span>
                   <span className="text-5xl md:text-6xl font-black text-black tracking-tighter">
                     Rs {total.toLocaleString()}
                   </span>
                </div>

                {/* Balance Due Section */}
                <div className="pt-4 flex flex-col items-end relative z-10 opacity-70">
                   <span className="text-[8px] font-black text-slate-500 uppercase tracking-[0.2em] mb-1">Remaining Balance</span>
                   <span className={`text-xl font-black tracking-tight ${total - (cashAmount + bankAmount) > 0 ? "text-red-500" : "text-slate-400"}`}>
                     Rs {(Math.max(0, total - (cashAmount + bankAmount))).toLocaleString()}
                   </span>
                </div>
              </div>

              {/* Action Bar */}
              <div className="flex flex-col sm:flex-row gap-4 pt-4">
                <button
                  type="button"
                  className="flex-1 bg-black text-white h-20 rounded-3xl font-black uppercase tracking-widest hover:bg-slate-900 transition-all shadow-xl active:scale-95"
                >
                  Hold Order
                </button>
                 <button
                  type="button"
                  onClick={handlePayment}
                  disabled={isPending || cart.length === 0}
                  className={`flex-[1.5] bg-white text-black border-4 border-black h-20 rounded-3xl font-black uppercase tracking-widest flex items-center justify-between px-8 hover:bg-slate-50 transition-all shadow-xl active:scale-95 disabled:opacity-30 ${cart.length > 0 && !isPending ? "animate-pulse ring-4 ring-black/5" : ""}`}
                >
                  <span>{isPending ? "Processing..." : "Confirm Sale"}</span>
                  <ChevronLeft className={`rotate-180 ${isPending ? "animate-spin" : ""}`} size={28} strokeWidth={3} />
                </button>
              </div>
            </div>

            {/* Right Column: Cart Panel */}
            <div className="bg-white rounded-[2.5rem] border border-slate-100 p-8 flex flex-col lg:h-[calc(100vh-80px)] lg:sticky lg:top-24 shadow-sm">
              <div className="flex items-center justify-between mb-8">
                <div>
                   <h3 className="text-2xl font-black text-slate-800 tracking-tight">Shopping Cart</h3>
                   <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">{cart.length} Products Added</p>
                </div>
                {cart.length > 0 && (
                  <button 
                    type="button"
                    onClick={() => setCart([])}
                    className="text-red-500 font-black text-[10px] uppercase tracking-widest hover:bg-red-50 px-3 py-1.5 rounded-full transition-colors"
                  >
                    Clear All
                  </button>
                )}
              </div>

              {cart.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center opacity-20">
                  <ShoppingCart size={80} strokeWidth={1} />
                  <p className="mt-4 font-black uppercase tracking-[.2em] text-xs">Empty Tray</p>
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto space-y-4 pr-3 custom-scrollbar">
                  {cart.map((item, idx) => (
                    <div key={`${item.product.id}-${(item.product as any).size || idx}`} className="p-5 bg-slate-50 rounded-3xl border border-transparent hover:border-slate-200 transition-all group relative">
                      <button 
                        type="button"
                        onClick={() => removeFromCart(item.product.id, (item.product as any).size)}
                        className="absolute -top-2 -right-2 bg-white text-slate-300 hover:text-red-500 shadow-sm border border-slate-100 rounded-full p-1.5 transition-all opacity-0 group-hover:opacity-100"
                      >
                        <X size={14} />
                      </button>
                      
                      <div className="flex gap-4">
                        <div className="w-20 h-20 bg-white rounded-2xl flex items-center justify-center overflow-hidden shrink-0 shadow-sm border border-slate-50">
                          {item.product.image_url ? (
                            <img src={item.product.image_url} alt={item.product.name} className="w-full h-full object-cover" />
                          ) : (
                            <Package className="text-slate-100" size={32} />
                          )}
                        </div>
                        
                        <div className="flex-1 min-w-0">
                          <h4 className="font-black text-slate-800 text-sm line-clamp-1">{item.product.name}</h4>
                          <div className="flex items-center gap-2 mt-1">
                             <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest border border-slate-200 px-1.5 py-0.5 rounded">
                               SKU: {item.product.sku || "N/A"}
                             </span>
                             {(item.product as any).size && (
                               <span className="text-[9px] font-black text-blue-500 uppercase tracking-widest bg-blue-50 px-1.5 py-0.5 rounded">
                                 {(item.product as any).size}
                               </span>
                             )}
                          </div>
                           <div className="mt-3 flex items-center justify-between">
                              <div className="flex flex-col">
                                <div className="flex items-center gap-1">
                                  <span className="text-[10px] font-black text-slate-400">Rs</span>
                                  <input 
                                    type="number"
                                    value={item.customPrice}
                                    onChange={(e) => updateCartItemPrice(item.product.id, (item.product as any).size, Number(e.target.value) || 0)}
                                    className="w-20 bg-white border-b border-slate-200 focus:border-black outline-none font-black text-black text-sm p-0 m-0 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                  />
                                </div>
                                <div className="text-[10px] font-bold text-slate-500 uppercase tracking-tight mt-0.5">
                                  Line Total: Rs {(item.customPrice * item.qty).toLocaleString()}
                                </div>
                                <div className="absolute top-2 right-12 bg-white/50 px-2 py-1 rounded-lg border border-slate-100 opacity-80">
                                  <span className="text-[7px] font-black text-slate-400 uppercase tracking-widest block">Original Stock Price</span>
                                  <span className="text-[9px] font-black text-slate-600">Rs {item.product.selling_price.toLocaleString()}</span>
                                </div>
                              </div>
                             
                             <div className="flex items-center gap-2 bg-white p-1 rounded-xl shadow-sm border border-slate-100">
                                <button 
                                  type="button"
                                  onClick={() => updateCartItemQuantity(item.product.id, (item.product as any).size, item.qty - 1)}
                                  className="w-7 h-7 rounded-lg bg-slate-50 flex items-center justify-center hover:bg-black hover:text-white transition-all font-black"
                                >
                                  <Minus size={12} strokeWidth={4} />
                                </button>
                                 <input
                                   type="number"
                                   min="1"
                                   value={item.qty}
                                   onChange={(e) => updateCartItemQuantity(item.product.id, (item.product as any).size, Number(e.target.value) || 0)}
                                   className="w-10 text-center font-black text-sm text-black bg-transparent border-none focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                 />
                                <button 
                                  type="button"
                                  onClick={() => updateCartItemQuantity(item.product.id, (item.product as any).size, item.qty + 1)}
                                  className="w-7 h-7 rounded-lg bg-slate-50 flex items-center justify-center hover:bg-black hover:text-white transition-all font-black"
                                >
                                  <Plus size={12} strokeWidth={4} />
                                </button>
                             </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-8 grid grid-cols-2 gap-3">
                 <button 
                  type="button" 
                  onClick={() => discountInputRef.current?.focus()}
                  className="h-16 bg-blue-50 text-blue-600 rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-blue-100 transition-all flex items-center justify-center gap-2"
                >
                  <CreditCard size={16} /> Discount
                </button>
                <button 
                  type="button" 
                  onClick={() => setCart([])}
                  className="h-16 bg-red-50 text-red-600 rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-red-100 transition-all flex items-center justify-center gap-2"
                >
                  <Trash2 size={16} /> Void Cart
                </button>
              </div>
              
              <button 
                type="button"
                onClick={() => setShowCart(false)}
                className="mt-4 fixed lg:static bottom-8 right-8 w-16 lg:w-full h-16 bg-black text-white rounded-2xl shadow-2xl lg:shadow-none flex items-center justify-center hover:scale-105 active:scale-95 transition-all z-20 group font-black"
              >
                <div className="lg:flex items-center gap-3">
                   <Plus size={24} strokeWidth={3} className="group-hover:rotate-90 transition-transform" />
                   <span className="hidden lg:inline uppercase tracking-widest text-xs">Add More Items</span>
                </div>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
