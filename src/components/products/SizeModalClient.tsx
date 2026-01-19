"use client";

import { useState, useTransition } from "react";
import { Product, CartItem } from "@/types/product-types";
import { Package, Plus, ShoppingCart, Loader2, Trash2 } from "lucide-react";
import { processSale } from "@/app/actions/sales-actions";
import CartTerminal from "./CartTerminal";

interface SizeModalClientProps {
  products: Product[];
  storeId: string;
  stores?: Array<{ id: string; name: string }>;
}

export default function SizeModalClient({
  products,
  storeId,
  stores = [],
}: SizeModalClientProps) {
  // Cart state
  const [cart, setCart] = useState<CartItem[]>([]);
  const [showCart, setShowCart] = useState(false); // Show cart on mobile view

  // Discount state
  const [discount, setDiscount] = useState(0);

  // Credit sale state
  const [isCreditSale, setIsCreditSale] = useState(false);
  const [creditCustomerName, setCreditCustomerName] = useState("");

  // Online sale state
  const [isOnlineSale, setIsOnlineSale] = useState(false);
  const [onlineSaleImage, setOnlineSaleImage] = useState<File | null>(null);

  // Store selection for admins
  const [selectedStoreId, setSelectedStoreId] = useState(storeId);

  // Pending state for submission
  const [isPending, startTransition] = useTransition();

  // Calculate totals
  const subtotal = cart.reduce(
    (sum, item) => sum + item.product.selling_price * item.qty,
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

      return [...prev, { product, qty: 1 }];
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
          price: item.product.selling_price,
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
          setShowCart(false); // Close cart view on mobile after successful payment
        }
      } catch (error) {
        console.error("Error processing sale:", error);
        alert("Error processing sale. Please try again.");
      }
    });
  };

  // Filter products for search
  const [search, setSearch] = useState("");
  const filteredProducts = products.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="h-full flex flex-col bg-gray-50 overflow-hidden">
      <div className="flex-1 overflow-hidden p-6 relative">
        {/* Tab Controls for All Devices */}
        <div className="mb-4 flex border-b border-gray-200">
          <button
            className={`px-4 py-2 font-bold uppercase text-sm ${
              !showCart ? "text-black border-b-2 border-black" : "text-gray-500"
            }`}
            onClick={() => setShowCart(false)}
          >
            Products ({filteredProducts.length})
          </button>
          <button
            className={`px-4 py-2 font-bold uppercase text-sm ${
              showCart ? "text-black border-b-2 border-black" : "text-gray-500"
            }`}
            onClick={() => setShowCart(true)}
          >
            Cart ({cart.length})
          </button>
        </div>

        <div className="h-full flex flex-col gap-6">
          {/* --- Product Selector (Always visible on Desktop, Toggled on Mobile) --- */}
          <div
            className={`${showCart ? "hidden" : "flex"} flex-1 flex-col gap-6 h-full overflow-hidden`}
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
                        ${
                          outOfStock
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
                            ${
                              outOfStock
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
          {/* --- Cart Terminal (Full-width layout on all devices) --- */}
          <div
            className={`${!showCart ? "hidden" : "flex"} flex-col w-full bg-white rounded-3xl shadow-2xl h-full max-h-[calc(100vh-200px)] md:max-h-none`}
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
                {/* Back button for mobile */}
                <button
                  className="md:hidden text-black hover:text-gray-600"
                  onClick={() => setShowCart(false)}
                >
                  ←
                </button>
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
                      className="flex flex-col sm:flex-row justify-between items-start sm:items-center p-3 sm:p-4 bg-white border-2 border-gray-100 rounded-xl shadow-sm hover:border-blue-200 transition-colors gap-2 sm:gap-0"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="font-black text-black uppercase truncate">
                          {item.product.name}
                        </div>
                        <div className="text-[10px] sm:text-xs font-bold text-black mt-1 uppercase truncate">
                          Rs {item.product.selling_price} x {item.qty} Unit
                          {item.qty > 1 ? "s" : ""}
                        </div>
                        {item.size && (
                          <div className="text-[10px] sm:text-xs text-blue-600 mt-1 truncate">
                            Size: {item.size}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
                        <div className="font-black text-base sm:text-lg text-black text-right sm:text-left">
                          Rs{" "}
                          {(item.product.selling_price * item.qty).toFixed(2)}
                        </div>
                        <div className="flex items-center justify-between sm:justify-end gap-2 text-black">
                          <input
                            type="number"
                            min="0"
                            value={item.qty || ""}
                            onChange={(e) => {
                              const value = e.target.value;
                              // allow empty input while typing
                              if (value === "") {
                                updateCartItemQuantity(
                                  item.product.id,
                                  0,
                                  item.size,
                                );
                                return;
                              }
                              const newQty = Number(value);
                              if (!isNaN(newQty)) {
                                updateCartItemQuantity(
                                  item.product.id,
                                  newQty,
                                  item.size,
                                );
                              }
                            }}
                            className="w-12 sm:w-16 px-2 py-1 border-2 border-gray-300 rounded text-center font-bold text-sm"
                          />
                          <button
                            onClick={() =>
                              removeFromCart(item.product.id, item.size)
                            }
                            className="h-7 w-7 sm:h-8 sm:w-8 flex items-center justify-center rounded-lg bg-red-50 text-red-500 hover:bg-red-500 hover:text-white transition-colors"
                          >
                            <Trash2 size={14} strokeWidth={3} />
                          </button>
                        </div>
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

                  {/* Credit Customer Name - Only show when credit sale is enabled */}
                  {isCreditSale && (
                    <div className="pt-2 border-t border-gray-200">
                      <label className="block text-black font-extrabold uppercase text-sm tracking-wider mb-2">
                        Customer Name
                      </label>
                      <input
                        type="text"
                        value={creditCustomerName}
                        onChange={(e) => setCreditCustomerName(e.target.value)}
                        placeholder="Enter customer name"
                        className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg font-bold uppercase"
                      />
                    </div>
                  )}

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
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          if (e.target.files && e.target.files[0]) {
                            setOnlineSaleImage(e.target.files[0]);
                          }
                        }}
                        className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg font-bold"
                      />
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
                    ${
                      cart.length > 0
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
