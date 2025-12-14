"use client";

import { useState, useTransition } from "react";
import { ShoppingCart, Plus, Trash2, Loader2 } from "lucide-react";
import { processSale } from "@/app/actions/sales-actions"; // 👈 Import the action

type Product = {
  id: string;
  name: string;
  selling_price: number;
  current_stock: number;
  store_id: string; // Ensure we pass this from the parent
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
  const [isPending, startTransition] = useTransition(); // 👈 Handle loading state

  // ... (Keep your existing filteredProducts, addToCart, removeFromCart functions here) ...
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

  // ✅ THE NEW PAYMENT FUNCTION
  const handlePayment = () => {
    startTransition(async () => {
      try {
        // Format cart for the server
        const cartData = cart.map((item) => ({
          product_id: item.product.id,
          qty: item.qty,
          price: item.product.selling_price,
        }));

        await processSale(storeId, cartData, total);

        // Success!
        alert("Sale Recorded!");
        setCart([]); // Clear cart
      } catch (error) {
        alert("Transaction failed");
        console.error(error);
      }
    });
  };

  return (
    <div className="flex h-[calc(100vh-100px)] gap-6">
      {/* ... (Keep your Left Side Product Selector same as before) ... */}
      <div className="flex-1 flex flex-col gap-4">
        {/* ... Search and Grid code ... */}
        {/* Copy from previous version */}
        <input
          type="text"
          placeholder="Search products..."
          className="w-full p-3 border rounded shadow-sm"
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 overflow-y-auto pb-4">
          {filteredProducts.map((product) => (
            <button
              key={product.id}
              onClick={() => addToCart(product)}
              disabled={product.current_stock <= 0}
              className={`p-4 rounded shadow border text-left transition ${
                product.current_stock > 0
                  ? "bg-white hover:border-blue-500 hover:shadow-md"
                  : "bg-gray-100 opacity-50 cursor-not-allowed"
              }`}
            >
              <div className="font-bold text-gray-800">{product.name}</div>
              <div className="text-sm text-gray-500">
                Stock: {product.current_stock}
              </div>
              <div className="text-blue-600 font-bold mt-2">
                ${product.selling_price}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* --- RIGHT: Cart & Checkout --- */}
      <div className="w-96 bg-white border shadow-lg rounded-lg flex flex-col">
        <div className="p-4 bg-blue-900 text-white font-bold text-lg flex items-center gap-2 rounded-t-lg">
          <ShoppingCart /> Current Sale
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {cart.length === 0 ? (
            <p className="text-center text-gray-400 mt-10">Cart is empty</p>
          ) : (
            cart.map(({ product, qty }) => (
              <div
                key={product.id}
                className="flex justify-between items-center border-b pb-2"
              >
                <div>
                  <div className="font-medium">{product.name}</div>
                  <div className="text-xs text-gray-500">
                    ${product.selling_price} x {qty}
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="font-bold">
                    ${(product.selling_price * qty).toFixed(2)}
                  </div>
                  <button
                    onClick={() => removeFromCart(product.id)}
                    className="text-red-400 hover:text-red-600"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Total & Pay Button */}
        <div className="p-6 bg-gray-50 border-t">
          <div className="flex justify-between text-xl font-bold mb-4">
            <span>Total:</span>
            <span>${total.toFixed(2)}</span>
          </div>
          <button
            onClick={handlePayment} // 👈 Connected here
            disabled={cart.length === 0 || isPending}
            className={`w-full py-3 rounded text-white font-bold text-lg flex justify-center items-center gap-2 ${
              cart.length > 0
                ? "bg-green-600 hover:bg-green-700"
                : "bg-gray-300"
            }`}
          >
            {isPending ? (
              <Loader2 className="animate-spin" />
            ) : (
              "Confirm Payment"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
