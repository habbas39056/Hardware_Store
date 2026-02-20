"use client";

import { useState, useTransition } from "react";
import { Product, CartItem } from "@/types/product-types";
import { Package, Plus, ShoppingCart, Loader2, Trash2, X } from "lucide-react";
import { processSale } from "@/app/actions/sales-actions";
import { toast } from "sonner";
import { validateGRNImageFile } from "@/lib/utils/grn-storage";
import { processImageForUpload } from "@/lib/utils/image-compression";
import CartTerminal from "./CartTerminal";

interface SizeModalClientProps {
  products: Product[];
  storeId: string;
  stores?: Array<{ id: string; name: string }>;
  showCartOnly?: boolean;
}

export default function SizeModalClient({
  products,
  storeId,
  stores = [],
  showCartOnly = false,
}: SizeModalClientProps) {
  // Cart state
  const [cart, setCart] = useState<CartItem[]>([]);
  const [showCart, setShowCart] = useState(showCartOnly); // Show cart on mobile view, default to showCartOnly prop value

  // Discount state
  const [discount, setDiscount] = useState(0);

  // Credit sale state
  const [isCreditSale, setIsCreditSale] = useState(false);
  const [creditCustomerName, setCreditCustomerName] = useState("");

  // Online sale state
  const [isOnlineSale, setIsOnlineSale] = useState(false);
  const [onlineSaleImage, setOnlineSaleImage] = useState<File | null>(null);
  const [onlineSaleImagePreview, setOnlineSaleImagePreview] = useState<string | null>(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);

  // Store selection for admins
  const [selectedStoreId, setSelectedStoreId] = useState(storeId);

  // Pending state for submission
  const [isPending, startTransition] = useTransition();

  // Calculate totals
  const subtotal = cart.reduce(
    (sum, item) => sum + (item.customPrice ?? item.product.selling_price) * item.qty,
    0,
  );
  const total = Math.max(0, subtotal - discount);

  // Add to cart function
  const addToCart = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);

      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, qty: item.qty + 1 }
            : item,
        );
      }

      return [...prev, { product, qty: 1, customPrice: product.selling_price }];
    });
  };

  // Remove from cart
  const removeFromCart = (productId: string, size?: string) => {
    setCart((prev) =>
      prev.filter(
        (item) =>
          !(item.product.id === productId && (!size || item.size === size)),
      ),
    );
  };

  // Update cart item quantity
  const updateCartItemQuantity = (
    productId: string,
    newQty: number,
    size?: string,
  ) => {
    if (newQty <= 0) {
      removeFromCart(productId, size);
      return;
    }

    setCart((prev) =>
      prev.map((item) =>
        item.product.id === productId && (!size || item.size === size)
          ? { ...item, qty: newQty }
          : item,
      ),
    );
  };

  // Handle payment
  const handlePayment = () => {
    if (cart.length === 0) return;

    startTransition(async () => {
      try {
        // Prepare cart items for submission
        const cartData = cart.map((item) => ({
          product_id: item.product.id,
          qty: item.qty,
          price: item.customPrice ?? item.product.selling_price,
          size: item.size,
        }));

        // Prepare credit sale parameters
        const creditParams = isCreditSale
          ? {
            isCreditSale: true,
            creditCustomerName: creditCustomerName || "Credit Customer",
          }
          : undefined;

        // Prepare online sale parameters
        const onlineParams = {
          isOnlineSale: isOnlineSale,
          onlineSaleImage: onlineSaleImage,
        };

        // Submit the sale
        const result = await processSale(
          selectedStoreId,
          cartData,
          subtotal,
          discount,
          creditCustomerName || "Walk-in Customer", // customerName parameter
          creditParams,
          onlineParams,
        );

        if (result.success) {
          alert("Sale recorded successfully!");
          // Reset form
          setCart([]);
          setDiscount(0);
          setIsCreditSale(false);
          setCreditCustomerName("");
          setIsOnlineSale(false);
          setOnlineSaleImage(null);
          setOnlineSaleImagePreview(null);
          setShowCart(false); // Close cart view on mobile after successful payment
        }
      } catch (error) {
        console.error("Error processing sale:", error);
        alert("Error processing sale. Please try again.");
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

  // Filter products for search
  const [search, setSearch] = useState("");
  const filteredProducts = products.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="h-full flex flex-col bg-gray-50 overflow-hidden">
      <div className="flex-1 overflow-hidden p-6 relative">
        {/* Tab Controls for All Devices - Hide if showCartOnly is true */}
        {!showCartOnly && (
          <div className="mb-4 flex border-b border-gray-200">
            <button
              className={`px-4 py-2 font-bold uppercase text-sm ${!showCart ? "text-black border-b-2 border-black" : "text-gray-500"
                }`}
              onClick={() => setShowCart(false)}
            >
              Products ({filteredProducts.length})
            </button>
            <button
              className={`px-4 py-2 font-bold uppercase text-sm ${showCart ? "text-black border-b-2 border-black" : "text-gray-500"
                }`}
              onClick={() => setShowCart(true)}
            >
              Cart ({cart.length})
            </button>
          </div>
        )}

        <div className="h-full flex flex-col gap-6">
          {/* --- Product Selector (Always visible on Desktop, Toggled on Mobile) --- */}
          <div
            className={`${showCart || showCartOnly ? "hidden" : "flex"} flex-1 flex-col gap-6 h-full overflow-hidden`}
          >
            {/* Search Bar */}
            <div className="relative">
              <svg
                className="absolute left-4 top-1/2 -translate-y-1/2 text-black h-6 w-6"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={3}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
              <input
                type="text"
                placeholder="SEARCH PRODUCTS..."
                className="w-full pl-12 pr-4 py-4 border-2 border-gray-300 rounded-2xl focus:border-black focus:ring-0 outline-none font-bold text-lg uppercase tracking-wide placeholder:text-black shadow-sm"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {/* Product Grid */}
            <div className="flex-1 overflow-y-auto pr-2 pb-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredProducts.map((product) => {
                  const outOfStock = product.current_stock <= 0;
                  return (
                    <button
                      key={product.id}
                      onClick={() => addToCart(product)}
                      disabled={outOfStock}
                      className={`relative p-4 rounded-2xl border-2 text-left transition-all duration-200 group flex flex-col justify-between h-40
                        ${outOfStock
                          ? "bg-gray-100 border-gray-200 opacity-60 cursor-not-allowed"
                          : "bg-white border-gray-200 hover:border-black hover:shadow-xl active:scale-95"
                        }`}
                    >
                      <div>
                        <h3 className="font-black text-black uppercase leading-tight line-clamp-2 text-base sm:text-lg">
                          {product.name}
                        </h3>
                        <div
                          className={`mt-2 inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] sm:text-xs font-black uppercase
                            ${outOfStock
                              ? "bg-red-100 text-red-700"
                              : "bg-gray-100 text-gray-600"
                            }`}
                        >
                          <Package size={10} strokeWidth={3} />
                          {outOfStock
                            ? "Out of Stock"
                            : `${product.current_stock} Stock`}
                        </div>
                      </div>

                      <div className="flex justify-between items-end mt-2">
                        <div className="text-base sm:text-lg md:text-xl font-black text-blue-600 break-all">
                          Rs {product.selling_price}
                        </div>
                        {!outOfStock && (
                          <div className="bg-black text-white p-1.5 sm:p-2 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                            <Plus size={14} strokeWidth={4} />
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
              {filteredProducts.length === 0 && (
                <div className="text-center py-20 text-black">
                  <Package className="h-16 w-16 mx-auto mb-4 opacity-50" />
                  <p className="font-bold text-xl uppercase">
                    No products found
                  </p>
                </div>
              )}
            </div>
          </div>
          {/* Mobile Toggle Button - Shows when product view is active on mobile */}
          <div className="md:hidden fixed bottom-6 right-6 z-50">
            <button
              onClick={() => setShowCart(!showCart)}
              className="w-16 h-16 bg-black text-white rounded-full shadow-lg flex items-center justify-center hover:bg-gray-800 transition-colors"
            >
              <div className="relative">
                <ShoppingCart size={24} strokeWidth={3} />
                {cart.length > 0 && (
                  <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs font-black rounded-full h-6 w-6 flex items-center justify-center">
                    {cart.length}
                  </span>
                )}
              </div>
            </button>
          </div>
          {/* --- Cart Terminal (Full-width layout on all devices, always visible if showCartOnly is true) --- */}
          <div
            className={`${!(showCart || showCartOnly) ? "hidden" : "flex"} flex-col w-full bg-white rounded-3xl shadow-2xl h-full max-h-[calc(100vh-200px)] md:max-h-none`}
          >
            {/* Cart Header */}
            <div className="p-6 bg-white border-b-2 border-gray-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <ShoppingCart className="h-6 w-6 text-black" strokeWidth={3} />
                <span className="font-black text-xl text-black uppercase tracking-wider">
                  Current Sale
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="bg-gray-100 text-black px-3 py-1 rounded-full text-xs font-bold uppercase border border-gray-300">
                  {cart.length} Items
                </span>
                {/* Back button for mobile - hide if showCartOnly is true */}
                {!showCartOnly && (
                  <button
                    className="md:hidden text-black hover:text-gray-600"
                    onClick={() => setShowCart(false)}
                  >
                    ←
                  </button>
                )}
              </div>
            </div>
            {/* Store Selection for Admins */}
            {stores.length > 0 && (
              <div className="p-4 bg-gray-50 border-b border-gray-200">
                <label className="block text-sm font-bold uppercase text-black mb-2">
                  Select Store
                </label>
                <select
                  value={selectedStoreId}
                  onChange={(e) => setSelectedStoreId(e.target.value)}
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-black bg-white cursor-pointer"
                >
                  {stores.map((store) => (
                    <option
                      key={store.id}
                      value={store.id}
                      className="font-bold"
                    >
                      {store.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {/* Cart Content Wrapper to manage scroll and footer positioning */}
            <div className="flex-1 flex flex-col min-h-0">
              {/* Cart Items List */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-50">
                {cart.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-black space-y-4">
                    <ShoppingCart
                      size={48}
                      strokeWidth={1.5}
                      className="opacity-20"
                    />
                    <p className="font-bold uppercase tracking-wide">
                      Cart is empty
                    </p>
                  </div>
                ) : (
                  cart.map((item) => (
                    <div
                      key={item.product.id + (item.size || "") + item.qty} // Add size and qty to key to distinguish same products with different attributes
                      className="flex flex-col p-4 bg-white border-2 border-gray-200 rounded-2xl shadow-sm hover:shadow-md transition-shadow gap-3"
                    >
                      <div className="flex justify-between items-start">
                        <div className="flex-1 min-w-0">
                          <div className="font-black text-black uppercase leading-tight line-clamp-2 text-base">
                            {item.product.name}
                          </div>
                          {item.size && (
                            <div className="text-xs text-blue-600 mt-1 uppercase">
                              Size: {item.size}
                            </div>
                          )}
                          <div className="text-xs font-bold text-black mt-1 uppercase flex items-center gap-2">
                            <span>Rs</span>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={item.customPrice ?? item.product.selling_price}
                              onChange={(e) => {
                                const newPrice = parseFloat(e.target.value) || 0;
                                setCart((prev) =>
                                  prev.map((cItem) =>
                                    cItem.product.id === item.product.id &&
                                      (!item.size || cItem.size === item.size)
                                      ? { ...cItem, customPrice: newPrice }
                                      : cItem
                                  )
                                );
                              }}
                              className="w-24 border border-gray-300 rounded px-2 py-1 focus:border-yellow-500 outline-none text-black font-medium"
                              placeholder="Price"
                            />
                            <span>x {item.qty} Unit{item.qty > 1 ? "s" : ""}</span>
                          </div>
                        </div>

                        <div className="font-black text-lg text-black">
                          Rs {((item.customPrice ?? item.product.selling_price) * item.qty).toFixed(2)}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-black">QTY:</span>
                          <input
                            type="number"
                            min="1"
                            value={item.qty}
                            onChange={(e) => {
                              const newQty = parseInt(e.target.value) || 1;
                              updateCartItemQuantity(item.product.id, newQty, item.size);
                            }}
                            className="w-16 px-2 py-1 border-2 border-gray-300 rounded text-center font-bold"
                          />
                        </div>
                        <button
                          onClick={() => removeFromCart(item.product.id, item.size)}
                          className="h-8 w-8 flex items-center justify-center rounded-lg bg-red-50 text-red-500 hover:bg-red-500 hover:text-white transition-colors"
                        >
                          <Trash2 size={16} strokeWidth={3} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Totals & Payment Section */}
              <div className="p-6 bg-white border-t-2 border-gray-200 shrink-0">
                <div className="space-y-4 mb-6">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                    <span className="text-black font-extrabold uppercase text-sm tracking-wider">
                      Subtotal
                    </span>
                    <span className="text-lg sm:text-xl font-black text-black break-all">
                      Rs {subtotal.toFixed(2)}
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                    <span className="text-black font-extrabold uppercase text-sm tracking-wider">
                      Discount
                    </span>
                    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 w-full sm:w-auto">
                      <span className="text-lg sm:text-xl font-black text-red-600 break-all">
                        -Rs {discount.toFixed(2)}
                      </span>
                      <input
                        type="number"
                        min="0"
                        max={subtotal}
                        value={discount}
                        onChange={(e) => {
                          const value = Math.max(
                            0,
                            Math.min(parseFloat(e.target.value) || 0, subtotal),
                          );
                          setDiscount(value);
                        }}
                        className="w-full sm:w-20 px-2 py-1 border-2 border-gray-300 rounded-lg text-right font-bold"
                        placeholder="0.00"
                      />
                    </div>
                  </div>

                  {/* Credit Sale Toggle */}
                  <div className="flex justify-between items-center pt-2 border-t border-gray-200">
                    <span className="text-black font-extrabold uppercase text-sm tracking-wider">
                      Credit Sale
                    </span>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isCreditSale}
                        onChange={(e) => setIsCreditSale(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                    </label>
                  </div>


                  {/* Online Sale Toggle */}
                  <div className="flex justify-between items-center pt-2 border-t border-gray-200">
                    <span className="text-black font-extrabold uppercase text-sm tracking-wider">
                      Online Sale
                    </span>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isOnlineSale}
                        onChange={(e) => setIsOnlineSale(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                    </label>
                  </div>

                  {/* Online Sale Image Upload - Only show when online sale is enabled */}
                  {isOnlineSale && (
                    <div className="pt-2 border-t border-gray-200">
                      <label className="block text-black font-extrabold uppercase text-sm tracking-wider mb-2">
                        Upload Proof of Online Sale
                      </label>
                      <div className="relative">
                        {onlineSaleImagePreview ? (
                          <div className="border-2 border-dashed border-blue-300 bg-blue-50 rounded-lg p-4 text-center relative h-32">
                            <img src={onlineSaleImagePreview} alt="Receipt proof" className="mx-auto h-full object-contain" />
                            <button
                              type="button"
                              onClick={(e) => { e.preventDefault(); removeOnlineSaleImage(); }}
                              className="absolute top-2 right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600 transition-colors"
                            >
                              <X size={16} />
                            </button>
                          </div>
                        ) : (
                          <label
                            htmlFor="online-sale-image-upload"
                            className={`flex flex-col items-center justify-center border-2 border-dashed rounded-lg p-4 h-32 cursor-pointer transition-colors
                                      ${isProcessingImage ? 'bg-gray-100 border-gray-300' : 'hover:border-blue-400 hover:bg-gray-50 border-gray-300'}`}
                          >
                            {isProcessingImage ? (
                              <div className="flex flex-col items-center text-gray-400 animate-pulse">
                                <div className="h-6 w-6 bg-gray-300 rounded-full mb-2"></div>
                                <span className="text-sm font-bold">Compressing...</span>
                              </div>
                            ) : (
                              <>
                                <span className="text-2xl mb-2">🧾</span>
                                <p className="text-sm font-bold text-gray-700">Tap to Upload Receipt</p>
                                <p className="text-[10px] text-gray-500 mt-1 uppercase">JPG, PNG, HEIC</p>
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
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end pt-2 border-t-2 border-gray-200 gap-2">
                    <span className="text-black font-extrabold uppercase text-sm tracking-wider">
                      Final Total
                    </span>
                    <span className="text-2xl sm:text-4xl font-black text-black tracking-tighter break-all">
                      Rs {total.toFixed(2)}
                    </span>
                  </div>
                </div>

                <button
                  onClick={handlePayment}
                  disabled={cart.length === 0 || isPending}
                  className={`w-full py-4 sm:py-5 rounded-xl font-black text-base sm:text-xl uppercase tracking-wider flex justify-center items-center gap-3 transition-all transform active:scale-[0.98] shadow-lg
                    ${cart.length > 0
                      ? "bg-green-600 hover:bg-green-700 text-white"
                      : "bg-gray-200 text-gray-400 cursor-not-allowed"
                    }`}
                >
                  {isPending ? (
                    <>
                      <Loader2
                        className="animate-spin h-5 w-5 sm:h-6 sm:w-6"
                        strokeWidth={3}
                      />
                      Processing...
                    </>
                  ) : (
                    <>
                      <svg
                        className="h-5 w-5 sm:h-6 sm:w-6"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                        xmlns="http://www.w3.org/2000/svg"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={3}
                          d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"
                        />
                      </svg>
                      Confirm Payment
                    </>
                  )}
                </button>
              </div>
            </div>{" "}
            {/* End of cart content wrapper */}
          </div>{" "}
          {/* End of cart terminal */}
        </div>
      </div>
    </div>
  );
}
