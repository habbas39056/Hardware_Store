"use client";

import { useState, useTransition } from "react";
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
};

export default function SalesTerminal({
  products,
  storeId,
}: {
  products: Product[];
  storeId: string;
}) {
  const [cart, setCart] = useState<{ product: Product; qty: number }[]>([]);
  const [search, setSearch] = useState("");
  const [isPending, startTransition] = useTransition();

  const filteredProducts = products.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase())
  );

  const addToCart = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id ? { ...item, qty: item.qty + 1 } : item
        );
      }
      return [...prev, { product, qty: 1 }];
    });
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const total = cart.reduce(
    (sum, item) => sum + item.product.selling_price * item.qty,
    0
  );

  const handlePayment = () => {
    startTransition(async () => {
      try {
        const cartData = cart.map((item) => ({
          product_id: item.product.id,
          qty: item.qty,
          price: item.product.selling_price,
        }));

        await processSale(storeId, cartData, total);

        alert("Sale Recorded Successfully!");
        setCart([]);
      } catch (error) {
        alert("Transaction failed");
        console.error(error);
      }
    });
  };

  return (
    <div className="flex flex-col lg:flex-row h-full gap-6">
      {/* --- LEFT SIDE: Product Selector --- */}
      <div className="flex-1 flex flex-col gap-6 h-full overflow-hidden">
        {/* Search Bar */}
        <div className="relative">
          <Search
            className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 h-6 w-6"
            strokeWidth={3}
          />
          <input
            type="text"
            placeholder="SEARCH PRODUCTS..."
            className="w-full pl-12 pr-4 py-4 border-2 border-gray-300 rounded-2xl focus:border-black focus:ring-0 outline-none font-bold text-lg uppercase tracking-wide placeholder:text-gray-400 shadow-sm"
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {/* Product Grid */}
        <div className="flex-1 overflow-y-auto pr-2 pb-4">
          <div className="grid grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredProducts.map((product) => {
              const outOfStock = product.current_stock <= 0;
              return (
                <button
                  key={product.id}
                  onClick={() => addToCart(product)}
                  disabled={outOfStock}
                  className={`relative p-5 rounded-2xl border-2 text-left transition-all duration-200 group flex flex-col justify-between h-40
                    ${
                      outOfStock
                        ? "bg-gray-100 border-gray-200 opacity-60 cursor-not-allowed"
                        : "bg-white border-gray-200 hover:border-black hover:shadow-xl active:scale-95"
                    }`}
                >
                  <div>
                    <h3 className="font-black text-gray-900 uppercase leading-tight line-clamp-2 text-lg">
                      {product.name}
                    </h3>
                    <div
                      className={`mt-2 inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-black uppercase
                      ${
                        outOfStock
                          ? "bg-red-100 text-red-700"
                          : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      <Package size={12} strokeWidth={3} />
                      {outOfStock
                        ? "Out of Stock"
                        : `${product.current_stock} Stock`}
                    </div>
                  </div>

                  <div className="flex justify-between items-end mt-2">
                    <div className="text-2xl font-black text-blue-600">
                      Rs {product.selling_price}
                    </div>
                    {!outOfStock && (
                      <div className="bg-black text-white p-2 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                        <Plus size={16} strokeWidth={4} />
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
          {filteredProducts.length === 0 && (
            <div className="text-center py-20 text-gray-400">
              <Package className="h-16 w-16 mx-auto mb-4 opacity-50" />
              <p className="font-bold text-xl uppercase">No products found</p>
            </div>
          )}
        </div>
      </div>

      {/* --- RIGHT SIDE: Cart Terminal --- */}
      <div className="w-full lg:w-[450px] bg-white border-2 border-gray-900 rounded-3xl flex flex-col shadow-2xl overflow-hidden shrink-0 h-full max-h-[calc(100vh-140px)]">
        {/* Cart Header */}
        <div className="p-6 bg-black text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <ShoppingCart className="h-6 w-6" strokeWidth={3} />
            <span className="font-black text-xl uppercase tracking-wider">
              Current Sale
            </span>
          </div>
          <span className="bg-gray-800 px-3 py-1 rounded-full text-xs font-bold uppercase">
            {cart.length} Items
          </span>
        </div>

        {/* Cart Items List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-50">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-gray-400 space-y-4">
              <ShoppingCart
                size={48}
                strokeWidth={1.5}
                className="opacity-20"
              />
              <p className="font-bold uppercase tracking-wide">Cart is empty</p>
            </div>
          ) : (
            cart.map(({ product, qty }) => (
              <div
                key={product.id}
                className="flex justify-between items-center p-4 bg-white border-2 border-gray-100 rounded-xl shadow-sm hover:border-blue-200 transition-colors"
              >
                <div className="flex-1 min-w-0 pr-4">
                  <div className="font-black text-gray-900 uppercase truncate">
                    {product.name}
                  </div>
                  <div className="text-xs font-bold text-gray-400 mt-1 uppercase">
                    Rs {product.selling_price} x {qty} Unit{qty > 1 ? "s" : ""}
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="font-black text-lg text-gray-900">
                    Rs {(product.selling_price * qty).toFixed(2)}
                  </div>
                  <button
                    onClick={() => removeFromCart(product.id)}
                    className="h-8 w-8 flex items-center justify-center rounded-lg bg-red-50 text-red-500 hover:bg-red-500 hover:text-white transition-colors"
                  >
                    <Trash2 size={16} strokeWidth={3} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Totals & Pay Section */}
        <div className="p-6 bg-white border-t-2 border-gray-200 shrink-0">
          <div className="flex justify-between items-end mb-6">
            <span className="text-gray-500 font-extrabold uppercase text-sm tracking-wider">
              Total Amount
            </span>
            <span className="text-5xl font-black text-black tracking-tighter">
              Rs {total.toFixed(2)}
            </span>
          </div>

          <button
            onClick={handlePayment}
            disabled={cart.length === 0 || isPending}
            className={`w-full py-5 rounded-xl font-black text-xl uppercase tracking-wider flex justify-center items-center gap-3 transition-all transform active:scale-[0.98] shadow-lg
              ${
                cart.length > 0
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
    </div>
  );
}
