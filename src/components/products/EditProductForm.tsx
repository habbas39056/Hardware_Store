"use client";

import React, { useState, useEffect } from "react";
import { Product } from "@/types/supabase";
import { updateProduct } from "@/app/actions/product-actions";
import { useRouter } from "next/navigation";
import { Package, Truck, Image as ImageIcon } from "lucide-react";

interface EditProductFormProps {
  product: Product;
  onSuccess?: (product: Product) => void;
  onCancel?: () => void;
}

export default function EditProductForm({
  product,
  onSuccess,
  onCancel,
}: EditProductFormProps) {
  const [productType, setProductType] = useState<"hardware" | "sheet" | null>(
    product.product_type as any
  );

  const [formData, setFormData] = useState({
    name: product.name || "",
    sku: product.sku || "",
    cost_price: product.cost_price?.toString() || "",
    selling_price: product.selling_price?.toString() || "",
    current_stock: product.current_stock?.toString() || "0",
    company: product.company || "",
    category: product.category || "",
    warehouse: product.warehouse || "",
    primary_unit: "pcs",
    bulk_unit: "",
    ratio: "1",
    cartons: "0",
    pieces_per_carton: "1",
    finish_type: "",
    color: "",
    lamination: "",
    front_texture: "",
    back_texture: "",
  });

  const [existingImages, setExistingImages] = useState({
    shiny_finish_image_url: "",
    textured_finish_image_url: "",
  });

  const [restockCartons, setRestockCartons] = useState<string>("0");
  const [restockUnits, setRestockUnits] = useState<string>("0");
  const [restockPcs, setRestockPcs] = useState<string>("0");

  const [images, setImages] = useState<{ [key: string]: File | null }>({});
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (product.specifications) {
      try {
        const specs =
          typeof product.specifications === "string"
            ? JSON.parse(product.specifications)
            : product.specifications;

        if (product.product_type === "sheet") {
          setExistingImages({
            shiny_finish_image_url:
              specs.shiny_finish_image_url || specs.front_image_url || "",
            textured_finish_image_url:
              specs.textured_finish_image_url || specs.back_image_url || "",
          });

          setFormData((prev) => ({
            ...prev,
            finish_type: specs.finish_type || "",
            color: specs.color || "",
            lamination: specs.lamination || "",
            front_texture: specs.front_texture || "",
            back_texture: specs.back_texture || "",
          }));
        }

        if (product.product_type === "hardware" && specs.units) {
          setFormData((prev) => ({
            ...prev,
            primary_unit: specs.units.primary_unit || "pcs",
            bulk_unit: specs.units.bulk_unit || "",
            ratio: specs.units.ratio?.toString() || "1",
            cartons: specs.units.cartons?.toString() || "0",
            pieces_per_carton: specs.units.pieces_per_carton?.toString() || "1",
          }));
        }
      } catch (e) {
        console.error("Specs error", e);
      }
    }
  }, [product]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    key: string
  ) => {
    if (e.target.files && e.target.files[0]) {
      setImages((prev) => ({ ...prev, [key]: e.target.files![0] }));
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const fd = new FormData();

      // 1. Calculate and Prepare Stock
      let finalStock = parseInt(formData.current_stock) || 0;
      if (productType === "hardware") {
        const addCtns = parseInt(restockCartons) || 0;
        const addUnits = parseInt(restockUnits) || 0;
        const ppc = parseInt(formData.pieces_per_carton) || 1;
        finalStock += addCtns * ppc + addUnits;
      } else {
        finalStock += parseInt(restockPcs) || 0;
      }

      // 2. Add Standard Fields
      fd.append("id", product.id);
      fd.append("name", formData.name);
      fd.append("sku", formData.sku);
      fd.append("cost_price", formData.cost_price);
      fd.append("selling_price", formData.selling_price);
      fd.append("current_stock", finalStock.toString());
      fd.append("product_type", productType || "");
      fd.append("company", formData.company);
      fd.append("category", formData.category);
      fd.append("warehouse", formData.warehouse);

      // 3. Handle Images - FIXED LOGIC
      // If a new file is selected, append it.
      if (images["main_image"]) fd.append("main_image", images["main_image"]);
      if (images["front_image"])
        fd.append("front_image", images["front_image"]);
      if (images["back_image"]) fd.append("back_image", images["back_image"]);

      // 4. Handle Specifications - FIXED TO ALLOW URL UPDATES
      let specs: any = {};
      if (productType === "hardware") {
        specs = {
          units: {
            primary_unit: formData.primary_unit,
            bulk_unit: formData.bulk_unit,
            ratio: parseFloat(formData.ratio),
            cartons: parseInt(formData.cartons),
            pieces_per_carton: parseInt(formData.pieces_per_carton),
            total_pieces: finalStock,
          },
        };
      } else {
        specs = {
          finish_type: formData.finish_type,
          color: formData.color,
          lamination: formData.lamination,
          front_texture: formData.front_texture,
          back_texture: formData.back_texture,
          // CRITICAL: If new file uploaded, don't send the old URL in the JSON
          // This allows the server action to replace it properly
          shiny_finish_image_url: images["front_image"]
            ? undefined
            : existingImages.shiny_finish_image_url,
          textured_finish_image_url: images["back_image"]
            ? undefined
            : existingImages.textured_finish_image_url,
        };
      }
      fd.append("specifications", JSON.stringify(specs));

      const result = await updateProduct(fd);
      if (result.success) {
        router.refresh();
        onSuccess?.(product);
      } else throw new Error(result.error);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8 text-black">
      {/* 1. Stock Arrival Section */}
      <div className="bg-white border-4 border-black p-6 rounded-2xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
        <div className="flex items-center gap-2 mb-6 border-b-2 border-black pb-4">
          <Truck className="w-6 h-6" />
          <h2 className="text-xl font-black uppercase italic tracking-tighter">
            Stock Arrival
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-2">
            <label className="block text-[10px] font-black uppercase text-gray-400 italic">
              Inventory Balance
            </label>
            <div className="w-full border-2 border-black p-4 rounded-xl font-black text-2xl bg-gray-100 flex items-center justify-between">
              <span>{formData.current_stock}</span> <Package size={20} />
            </div>
          </div>
          {productType === "hardware" ? (
            <>
              <div className="space-y-2">
                <label className="block text-[10px] font-black uppercase text-blue-600">
                  Add Cartons
                </label>
                <input
                  type="number"
                  value={restockCartons}
                  onChange={(e) => setRestockCartons(e.target.value)}
                  className="w-full border-2 border-black p-4 rounded-xl font-bold text-2xl"
                  placeholder="0"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-[10px] font-black uppercase text-blue-600">
                  Add Units
                </label>
                <input
                  type="number"
                  value={restockUnits}
                  onChange={(e) => setRestockUnits(e.target.value)}
                  className="w-full border-2 border-black p-4 rounded-xl font-bold text-2xl"
                  placeholder="0"
                />
              </div>
            </>
          ) : (
            <div className="md:col-span-2 space-y-2">
              <label className="block text-[10px] font-black uppercase text-blue-600">
                Add Sheets
              </label>
              <input
                type="number"
                value={restockPcs}
                onChange={(e) => setRestockPcs(e.target.value)}
                className="w-full border-2 border-black p-4 rounded-xl font-bold text-2xl"
                placeholder="0"
              />
            </div>
          )}
        </div>
        <p className="mt-4 text-[10px] font-black text-gray-400 italic underline uppercase">
          * Values added on save.
        </p>
      </div>

      {/* 2. Image Management */}
      <div className="bg-gray-50 border-2 border-black p-6 rounded-2xl space-y-4">
        <div className="flex items-center gap-2 mb-2">
          <ImageIcon className="w-5 h-5" />
          <h3 className="font-black uppercase tracking-widest text-sm">
            Update Images
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {productType === "hardware" ? (
            <div className="col-span-2">
              <label className="block text-[10px] font-black uppercase mb-2">
                Main Image
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleFileChange(e, "main_image")}
                className="w-full border-2 border-dashed border-black p-4 rounded-xl bg-white font-bold cursor-pointer"
              />
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <label className="block text-[10px] font-black uppercase mb-1">
                  Front Image
                </label>
                {existingImages.shiny_finish_image_url && (
                  <p className="text-[9px] text-green-600 font-bold mb-1 uppercase">
                    ✓ Image Exists
                  </p>
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleFileChange(e, "front_image")}
                  className="w-full border-2 border-dashed border-black p-3 rounded-xl bg-white text-xs font-bold"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-[10px] font-black uppercase mb-1">
                  Back Image
                </label>
                {existingImages.textured_finish_image_url && (
                  <p className="text-[9px] text-green-600 font-bold mb-1 uppercase">
                    ✓ Image Exists
                  </p>
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleFileChange(e, "back_image")}
                  className="w-full border-2 border-dashed border-black p-3 rounded-xl bg-white text-xs font-bold"
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* 3. Basic Info Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {[
          { field: "name", label: "Product Name" },
          { field: "sku", label: "SKU" },
          { field: "cost_price", label: "Cost Price ($)" },
          { field: "selling_price", label: "Selling Price (Rs)" },
          { field: "company", label: "Company" },
          { field: "category", label: "Category" },
          { field: "warehouse", label: "Warehouse" },
        ].map(({ field, label }) => (
          <div key={field} className="space-y-2">
            <label className="block text-sm font-extrabold uppercase tracking-wider">
              {label}
            </label>
            <input
              name={field}
              value={(formData as any)[field]}
              onChange={handleChange}
              className="w-full border-2 border-black p-4 rounded-xl outline-none font-bold text-lg bg-white"
            />
          </div>
        ))}
      </div>

      <div className="flex justify-end space-x-4 pt-6 border-t-4 border-black">
        <button
          type="button"
          onClick={onCancel}
          className="px-6 py-4 border-2 border-black font-black rounded-xl uppercase hover:bg-gray-100 transition-all"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isLoading}
          className="px-10 py-4 bg-black text-white font-black rounded-xl uppercase shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] hover:shadow-none hover:translate-x-1 hover:translate-y-1 transition-all disabled:opacity-50"
        >
          {isLoading ? "Saving..." : "Save All Changes"}
        </button>
      </div>
    </form>
  );
}
