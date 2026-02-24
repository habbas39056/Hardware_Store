"use client";

import { CartItem } from "@/types/product-types";
import { Package, ShoppingCart, Trash2, Loader2, X } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { validateGRNImageFile } from "@/lib/utils/grn-storage";
import { processImageForUpload } from "@/lib/utils/image-compression";

interface CartTerminalProps {
  cart: CartItem[];
  subtotal: number;
  discount: number;
  setDiscount: (value: number) => void;
  total: number;
  removeFromCart: (productId: string, size?: string) => void;
  updateCartItemQuantity: (
    productId: string,
    newQty: number,
    size?: string,
  ) => void;
  handlePayment: () => void;
  isPending: boolean;
  stores: Array<{ id: string; name: string }>;
  selectedStoreId: string;
  setSelectedStoreId: (id: string) => void;
  isCreditSale: boolean;
  setIsCreditSale: (value: boolean) => void;
  creditCustomerName: string;
  setCreditCustomerName: (name: string) => void;
  isOnlineSale: boolean;
  setIsOnlineSale: (value: boolean) => void;
  onlineSaleImage: File | null;
  setOnlineSaleImage: (file: File | null) => void;
}

export default function CartTerminal({
  cart,
  subtotal,
  discount,
  setDiscount,
  total,
  removeFromCart,
  updateCartItemQuantity,
  handlePayment,
  isPending,
  stores,
  selectedStoreId,
  setSelectedStoreId,
  isCreditSale,
  setIsCreditSale,
  creditCustomerName,
  setCreditCustomerName,
  isOnlineSale,
  setIsOnlineSale,
  onlineSaleImage,
  setOnlineSaleImage,
}: CartTerminalProps) {
  const [onlineSaleImagePreview, setOnlineSaleImagePreview] = useState<string | null>(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);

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
    <div className="w-full md:w-[380px] lg:w-[420px] xl:w-[450px] bg-white border-2 border-gray-900 rounded-3xl shadow-2xl overflow-hidden flex flex-col h-full md:h-auto md:max-h-[calc(100vh-140px)]">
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
              <option key={store.id} value={store.id} className="font-bold">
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
              <p className="font-bold uppercase tracking-wide">Cart is empty</p>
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
                    Rs {(item.product.selling_price * item.qty).toFixed(2)}
                  </div>
                  <div className="flex items-center justify-between sm:justify-end gap-2">
                    <input
                      type="number"
                      min="1"
                      value={item.qty}
                      onChange={(e) => {
                        const newQty = parseInt(e.target.value) || 1;
                        updateCartItemQuantity(
                          item.product.id,
                          newQty,
                          item.size,
                        );
                      }}
                      className="w-12 sm:w-16 px-2 py-1 border-2 border-gray-300 rounded text-center font-bold text-sm"
                    />
                    <button
                      onClick={() => removeFromCart(item.product.id, item.size)}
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

        {/* Totals & Payment Section - Sticky to bottom on all screen sizes */}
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
                      htmlFor="cart-online-sale-image-upload"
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
                    id="cart-online-sale-image-upload"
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
    </div>
  );
}
