"use client";

import { useState, useTransition, useEffect } from "react";
import {
  ShoppingCart,
  Plus,
  Trash2,
  Loader2,
  Search,
  CreditCard,
  Package,
} from "lucide-react";
import { processSale } from "@/app/actions/sales-actions";

type Product = {
  id: string;
  name: string;
  selling_price: number;
  current_stock: number;
  store_id: string;
  product_type?: string;
  code?: string;
  company_code?: string;
  specifications?: any;
};

type Store = {
  id: string;
  name: string;
};

export default function SalesTerminal({
  products,
  storeId,
  stores = [],
}: {
  products: Product[];
  storeId: string;
  stores?: Store[];
}) {
  const [cart, setCart] = useState<
    {
      product: Product;
      qty: number;
      size?: string;
      length?: string;
      width?: string;
      thickness?: string;
      customPrice: number;
    }[]
  >([]);
  const [search, setSearch] = useState("");
  const [discount, setDiscount] = useState(0);
  const [isCreditSale, setIsCreditSale] = useState(false);
  const [customerType, setCustomerType] = useState<"new" | "existing">("new");
  const [creditCustomerName, setCreditCustomerName] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [existingCustomers, setExistingCustomers] = useState<{ id: string; name: string }[]>([]);
  const [isOnlineSale, setIsOnlineSale] = useState(false);
  const [onlineSaleImage, setOnlineSaleImage] = useState<File | null>(null);
  const [selectedStoreId, setSelectedStoreId] = useState(storeId); // For admin to select different stores
  const [isPending, startTransition] = useTransition();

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
        console.error('Error fetching customers:', error);
      }
    };

    fetchCustomers();
  }, [storeId]);

  // State for size modal
  const [showSizeModal, setShowSizeModal] = useState(false);
  const [tempProductToAdd, setTempProductToAdd] = useState<Product | null>(
    null,
  );
  const [sizeInput, setSizeInput] = useState("");

  const filteredProducts = products.filter((p) => {
    const query = search.toLowerCase();
    return (
      p.name.toLowerCase().includes(query) ||
      (p.code && p.code.toLowerCase().includes(query)) ||
      (p.company_code && p.company_code.toLowerCase().includes(query))
    );
  });

  const addToCart = (product: Product) => {
    // For sheet and wood products, show size modal before adding to cart
    if (product.product_type === "sheet" || product.product_type === "wood") {
      setTempProductToAdd(product);
      setShowSizeModal(true);
    } else {
      // For other product types, just add normally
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
    }
  };

  // Function to handle size input submission
  const handleSizeSubmit = () => {
    if (tempProductToAdd && sizeInput.trim()) {
      setCart((prev) => {
        // Check if same product with same size already exists
        const existing = prev.find(
          (item) =>
            item.product.id === tempProductToAdd!.id &&
            item.size === sizeInput.trim(),
        );

        if (existing) {
          return prev.map((item) =>
            item.product.id === tempProductToAdd!.id &&
              item.size === sizeInput.trim()
              ? { ...item, qty: item.qty + 1 }
              : item,
          );
        }

        return [
          ...prev,
          { product: tempProductToAdd, qty: 1, size: sizeInput.trim(), customPrice: tempProductToAdd.selling_price },
        ];
      });

      // Reset modal state
      setShowSizeModal(false);
      setTempProductToAdd(null);
      setSizeInput("");
    }
  };

  // Function to cancel size input
  const handleSizeCancel = () => {
    setShowSizeModal(false);
    setTempProductToAdd(null);
    setSizeInput("");
  };

  const removeFromCart = (productId: string, itemSize?: string) => {
    setCart((prev) =>
      prev.filter(
        (item) =>
          !(
            item.product.id === productId &&
            (!itemSize || item.size === itemSize)
          ),
      ),
    );
  };

  const removeCartItem = (productId: string, itemSize?: string) => {
    setCart((prev) =>
      prev.filter(
        (item) =>
          !(
            item.product.id === productId &&
            (!itemSize || item.size === itemSize)
          ),
      ),
    );
  };

  const subtotal = cart.reduce(
    (sum, item) => sum + item.customPrice * item.qty,
    0,
  );

  // Calculate final total with discount
  const total = Math.max(0, subtotal - discount);

  const handlePayment = () => {
    startTransition(async () => {
      try {
        const cartData = cart.map((item) => ({
          product_id: item.product.id,
          name: item.product.name,
          qty: item.qty,
          price: item.customPrice,
          // Include size information for sheet/wood items
          size: item.size,
          length: item.length,
          width: item.width,
          thickness: item.thickness,
        }));

        // Determine the customer name to use for the sale
        const saleCustomerName = selectedCustomerId && selectedCustomerId !== ""
          ? existingCustomers.find(c => c.id === selectedCustomerId)?.name || creditCustomerName || "Walk-in Customer"
          : creditCustomerName || "Walk-in Customer";

        // Prepare credit sale parameters
        const creditParams = isCreditSale
          ? {
            isCreditSale: true,
            creditCustomerName: creditCustomerName || saleCustomerName || "Credit Customer",
          }
          : undefined;

        // Prepare online sale parameters
        const onlineParams = {
          isOnlineSale: isOnlineSale,
          onlineSaleImage: onlineSaleImage,
        };

        await processSale(
          selectedStoreId,
          cartData,
          subtotal,
          discount,
          saleCustomerName, // customerName parameter
          creditParams,
          onlineParams,
          undefined, // paymentSplitParams
          undefined, // advanceSaleParams
          undefined, // bankDetailsParams
          selectedCustomerId || undefined, // Pass customer ID if selected
        );

        alert("Sale Recorded Successfully!");
        setCart([]);
        setDiscount(0); // Reset discount after successful sale
        setIsCreditSale(false); // Reset credit sale state
        setCreditCustomerName(""); // Reset credit customer name
      } catch (error) {
        alert("Transaction failed");
        console.error(error);
      }
    });
  };

  return (
    <div className="flex flex-col lg:flex-row h-full gap-4 md:gap-6 uppercase">
      {/* --- LEFT SIDE: Product Selector --- */}
      <div className="flex-1 flex flex-col gap-4 md:gap-6 h-full overflow-hidden">
        {/* Search Bar */}
        <div className="relative">
          <Search
            className="absolute left-4 top-1/2 -translate-y-1/2 text-black h-5 w-5 md:h-6 md:w-6"
            strokeWidth={3}
          />
          <input
            type="text"
            placeholder="SEARCH PRODUCTS..."
            className="w-full pl-12 pr-4 py-3 md:py-4 border-2 border-gray-300 rounded-2xl focus:border-black focus:ring-0 outline-none font-bold text-sm md:text-lg uppercase tracking-wide placeholder:text-black shadow-sm"
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {/* Product Grid */}
        <div className="flex-1 overflow-y-auto pr-2 pb-4 no-scrollbar">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 md:gap-4">
            {filteredProducts.map((product) => {
              const outOfStock = product.current_stock <= 0;
              return (
                <button
                  key={product.id}
                  onClick={() => addToCart(product)}
                  disabled={outOfStock}
                  className={`relative p-4 md:p-5 rounded-2xl border-2 text-left transition-all duration-200 group flex flex-col justify-between min-h-[140px] md:h-40
                    ${outOfStock
                      ? "bg-gray-100 border-gray-200 opacity-60 cursor-not-allowed"
                      : "bg-white border-gray-200 hover:border-black hover:shadow-xl active:scale-95"
                    }`}
                >
                  <div>
                    <h3 className="font-black text-black uppercase leading-tight line-clamp-2 text-sm md:text-lg">
                      {product.name}
                    </h3>
                    <div
                      className={`mt-2 inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] md:text-xs font-black uppercase
                      ${outOfStock
                          ? "bg-red-100 text-red-700"
                          : "bg-gray-100 text-gray-600"
                        }`}
                    >
                      <Package size={10} strokeWidth={3} className="md:w-[12px] md:h-[12px]" />
                      {outOfStock
                        ? "Out of Stock"
                        : `${product.current_stock} Stock`}
                    </div>
                  </div>

                  <div className="flex justify-between items-end mt-2">
                    <div className="text-xl md:text-2xl font-black text-blue-600">
                      Rs {product.selling_price}
                    </div>
                    {!outOfStock && (
                      <div className="bg-black text-white p-1.5 md:p-2 rounded-full opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity">
                        <Plus className="h-3.5 w-3.5 md:h-4 md:w-4" strokeWidth={4} />
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
          {filteredProducts.length === 0 && (
            <div className="text-center py-10 md:py-20 text-black">
              <Package className="h-12 w-12 md:h-16 md:w-16 mx-auto mb-4 opacity-50" />
              <p className="font-bold text-base md:text-xl uppercase">No products found</p>
            </div>
          )}
        </div>
      </div>

      {/* --- RIGHT SIDE: Cart Terminal --- */}
      <div className="w-full lg:w-[400px] xl:w-[450px] bg-white border-2 border-gray-900 rounded-3xl flex flex-col shadow-2xl overflow-hidden shrink-0 h-auto md:h-full lg:max-h-[calc(100vh-140px)]">
        {/* Cart Header */}
        <div className="p-4 md:p-6 bg-black text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <ShoppingCart className="h-5 w-5 md:h-6 md:w-6" strokeWidth={3} />
            <span className="font-black text-lg md:text-xl uppercase tracking-wider">
              Sale
            </span>
          </div>
          <span className="bg-gray-800 px-3 py-1 rounded-full text-[10px] md:text-xs font-bold uppercase">
            {cart.length} Items
          </span>
        </div>

        {/* Store Selection for Admins */}
        <div className="p-3 md:p-4 bg-gray-50 border-b border-gray-200">
          <label className="block text-[10px] md:text-xs font-bold uppercase text-black mb-1 md:mb-2">
            Store
          </label>
          <select
            value={selectedStoreId}
            onChange={(e) => setSelectedStoreId(e.target.value)}
            className="w-full px-3 md:px-4 py-2 md:py-3 border-2 border-gray-200 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-xs md:text-sm text-black bg-white cursor-pointer"
          >
            <option value={storeId} className="font-bold">
              Current
            </option>
            {stores.length > 0 &&
              stores.map((store) => (
                <option key={store.id} value={store.id} className="font-bold">
                  {store.name}
                </option>
              ))}
          </select>
        </div>

        {/* Cart Items List */}
        <div className="flex-1 overflow-y-auto p-3 md:p-4 space-y-2 md:space-y-3 bg-gray-50 no-scrollbar">
          {cart.length === 0 ? (
            <div className="h-full min-h-[150px] flex flex-col items-center justify-center text-black space-y-4">
              <ShoppingCart
                strokeWidth={1.5}
                className="opacity-20 h-10 w-10 md:h-12 md:w-12"
              />
              <p className="font-bold uppercase tracking-wide text-xs md:text-base opacity-40">Cart is empty</p>
            </div>
          ) : (
            cart.map((item) => {
              const { product, qty, size } = item;
              return (
                <div
                  key={item.product.id + (item.size || "") + item.qty}
                  className="flex flex-col sm:flex-row justify-between items-start sm:items-center p-3 md:p-4 bg-white border-2 border-gray-100 rounded-xl shadow-sm hover:border-blue-200 transition-colors gap-3"
                >
                  <div className="flex-1 min-w-0 pr-2">
                    <div className="font-black text-black uppercase truncate text-sm md:text-base">
                      {product.name}
                    </div>
                    {((product.product_type === "sheet" ||
                      product.product_type === "wood") &&
                      size) && (
                        <div className="text-[10px] md:text-xs text-blue-600 mt-0.5">
                          Size: {size}
                        </div>
                      )}
                  </div>

                  <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto gap-2">
                    <div className="font-black text-sm md:text-lg text-black">
                      Rs {(item.customPrice * qty).toFixed(2)}
                    </div>
                    <div className="flex items-center gap-1.5 md:gap-2">
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] font-bold text-gray-500">Rs</span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.customPrice}
                          onChange={(e) => {
                            const newPrice = parseFloat(e.target.value) || 0;
                            setCart((prev) =>
                              prev.map((cartItem) =>
                                cartItem.product.id === product.id &&
                                  (!item.size || cartItem.size === item.size)
                                  ? { ...cartItem, customPrice: newPrice }
                                  : cartItem,
                              ),
                            );
                          }}
                          className="w-14 md:w-20 px-1 md:px-2 py-1 border-2 border-gray-300 rounded text-center font-bold text-xs md:text-base"
                          placeholder="Price"
                        />
                      </div>
                      <span className="text-[10px] font-bold text-gray-500">x</span>
                      <input
                        type="text"
                        value={qty}
                        onChange={(e) => {
                          const newQty = parseInt(e.target.value) || 0;
                          if (newQty > 0) {
                            setCart((prev) =>
                              prev.map((cartItem) =>
                                cartItem.product.id === product.id &&
                                  (!item.size || cartItem.size === item.size) // For sheet/wood items, match by size too
                                  ? { ...cartItem, qty: newQty }
                                  : cartItem,
                              ),
                            );
                          } else if (newQty === 0) {
                            removeFromCart(product.id, item.size);
                          }
                        }}
                        className="w-10 md:w-14 px-1 md:px-2 py-1 border-2 border-gray-300 rounded text-center font-bold text-xs md:text-base"
                      />
                      {/* The size input for sheet/wood items was removed from here as per the diff */}
                      <button
                        onClick={() =>
                          removeFromCart(item.product.id, item.size)
                        }
                        className="h-7 w-7 md:h-8 md:w-8 flex items-center justify-center rounded-lg bg-red-50 text-red-500 hover:bg-red-500 hover:text-white transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5 md:h-4 md:w-4" strokeWidth={3} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Totals & Pay Section */}
        <div className="p-4 md:p-6 bg-white border-t-2 border-gray-200 shrink-0">
          <div className="space-y-2 md:space-y-4 mb-4 md:mb-6">
            <div className="flex justify-between items-center text-[10px] md:text-sm">
              <span className="text-black font-extrabold uppercase tracking-wider">
                Subtotal
              </span>
              <span className="font-black text-black">
                Rs {subtotal.toFixed(2)}
              </span>
            </div>

            <div className="flex justify-between items-center text-[10px] md:text-sm">
              <span className="text-black font-extrabold uppercase tracking-wider">
                Discount
              </span>
              <div className="flex items-center gap-2">
                <span className="font-black text-red-600">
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
                  className="w-16 md:w-20 px-2 py-1 border-2 border-gray-300 rounded-lg text-right font-bold text-[10px] md:text-xs"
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

            {/* Customer Type Selection - Only show when credit sale is enabled */}
            {isCreditSale && (
              <div className="pt-2 border-t border-gray-200">
                <label className="block text-black font-extrabold uppercase text-sm tracking-wider mb-2">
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
                    <div className="px-4 py-2 rounded-lg border-2 border-gray-200 bg-white font-bold text-black peer-checked:bg-black peer-checked:text-white peer-checked:border-black transition-colors">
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
                    <div className="px-4 py-2 rounded-lg border-2 border-gray-200 bg-white font-bold text-black peer-checked:bg-black peer-checked:text-white peer-checked:border-black transition-colors">
                      Existing Customer
                    </div>
                  </label>
                </div>

                {customerType === "new" ? (
                  <div>
                    <label className="block text-black font-extrabold uppercase text-sm tracking-wider mb-2">
                      Customer Name
                    </label>
                    <input
                      type="text"
                      value={creditCustomerName}
                      onChange={(e) => setCreditCustomerName(e.target.value)}
                      placeholder="Enter customer name"
                      className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-black focus:ring-0 outline-none font-bold uppercase"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-black font-extrabold uppercase text-sm tracking-wider mb-2">
                      Select Customer
                    </label>
                    <select
                      value={selectedCustomerId || ""}
                      onChange={(e) => {
                        const customerId = e.target.value;
                        setSelectedCustomerId(customerId);
                        if (customerId) {
                          const customer = existingCustomers.find(c => c.id === customerId);
                          if (customer) {
                            setCreditCustomerName(customer.name);
                          }
                        }
                      }}
                      className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-black focus:ring-0 outline-none font-bold uppercase"
                    >
                      <option value="">Choose a customer</option>
                      {existingCustomers.map(customer => (
                        <option key={customer.id} value={customer.id}>
                          {customer.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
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

            <div className="flex justify-between items-end pt-2 border-t-2 border-gray-200">
              <span className="text-black font-extrabold uppercase text-sm tracking-wider">
                Final Total
              </span>
              <span className="text-4xl font-black text-black tracking-tighter">
                Rs {total.toFixed(2)}
              </span>
            </div>
          </div>

          <button
            onClick={handlePayment}
            disabled={cart.length === 0 || isPending}
            className={`w-full py-5 rounded-xl font-black text-xl uppercase tracking-wider flex justify-center items-center gap-3 transition-all transform active:scale-[0.98] shadow-lg
              ${cart.length > 0
                ? "bg-green-600 hover:bg-green-700 text-white"
                : "bg-gray-200 text-gray-400 cursor-not-allowed"
              }`}
          >
            {isPending ? (
              <>
                <Loader2 className="animate-spin h-6 w-6" strokeWidth={3} />
                Processing...
              </>
            ) : (
              <>
                <CreditCard className="h-6 w-6" strokeWidth={3} />
                Confirm Payment
              </>
            )}
          </button>
        </div>
      </div>
      {/* ===== SIZE INPUT MODAL ===== */}
      {showSizeModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl border-2 border-black p-6 max-w-md w-full shadow-2xl">
            <h3 className="text-xl font-black uppercase mb-4">Enter Size</h3>

            <p className="mb-2 font-bold">{tempProductToAdd?.name}</p>

            {/* Quick size buttons */}
            <div className="grid grid-cols-2 gap-3 mb-4">
              {["8ft x 4ft", "7ft x 4ft", "6ft x 4ft"].map((s) => (
                <button
                  key={s}
                  onClick={() => setSizeInput(s)}
                  className={`border-2 border-black py-3 rounded-xl font-black ${sizeInput === s ? "bg-black text-white" : ""
                    }`}
                >
                  {s}
                </button>
              ))}
            </div>

            {/* Custom size input */}
            <input
              value={sizeInput}
              onChange={(e) => setSizeInput(e.target.value)}
              placeholder="Custom size (e.g. 9ft x 3ft)"
              className="w-full px-4 py-3 border-2 border-black rounded-xl font-bold"
              autoFocus
            />

            <div className="flex gap-3 mt-6">
              <button
                onClick={handleSizeCancel}
                className="flex-1 border-2 border-black py-3 font-black rounded-xl"
              >
                Cancel
              </button>
              <button
                onClick={handleSizeSubmit}
                disabled={!sizeInput.trim()}
                className="flex-1 bg-black text-white py-3 font-black rounded-xl disabled:opacity-40"
              >
                Add to Cart
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
