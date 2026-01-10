"use client";

import React, { useState, useEffect } from "react";
import { Product } from "@/types/supabase";
import { createProduct } from "@/app/actions/product-actions";
import { useRouter } from "next/navigation";

interface AddProductFormProps {
  onSuccess?: (product: Product) => void;
  onCancel?: () => void;
}

type ProductType = "hardware" | "sheet" | "";

export default function AddProductForm({
  onSuccess,
  onCancel,
}: AddProductFormProps) {
  const [productType, setProductType] = useState<ProductType>("");
  const [formData, setFormData] = useState({
    name: "",
    sku: "",
    cost_price: "",
    selling_price: "",
    stock: "",
    company: "",
    category: "",
    warehouse: "",
    // Hardware Specs (Merged)
    primary_unit: "pcs",
    bulk_unit: "",
    ratio: "1",
    cartons: "1",
    pieces_per_carton: "1",
    // Sheet Specs (Merged)
    thickness: "",
    size: "",
    finish_type: "",
    color: "",
    lamination: "",
    front_texture: "",
    back_texture: "",
  });

  const [images, setImages] = useState<{ [key: string]: File | null }>({});
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  // Automatic Stock Calculation for Hardware
  useEffect(() => {
    if (productType === "hardware") {
      const total =
        parseInt(formData.cartons || "0") *
        parseInt(formData.pieces_per_carton || "0");
      setFormData((prev) => ({ ...prev, stock: total.toString() }));
    }
  }, [formData.cartons, formData.pieces_per_carton, productType]);

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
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
      if (!productType) throw new Error("Select a product type");

      const fd = new FormData();
      fd.append("name", formData.name);
      fd.append("sku", formData.sku);
      fd.append("cost_price", formData.cost_price);
      fd.append("selling_price", formData.selling_price);
      fd.append("current_stock", formData.stock);
      fd.append("product_type", productType);
      fd.append("company", formData.company);
      fd.append("category", formData.category);
      fd.append("warehouse", formData.warehouse);

      let specs = {};
      if (productType === "hardware") {
        specs = {
          units: {
            primary_unit: formData.primary_unit,
            bulk_unit: formData.bulk_unit,
            ratio: parseFloat(formData.ratio),
            cartons: parseInt(formData.cartons),
            pieces_per_carton: parseInt(formData.pieces_per_carton),
            total_pieces: parseInt(formData.stock),
          },
        };
      } else {
        specs = {
          dimensions: {
            thickness: formData.thickness || null,
            size: formData.size || null,
          },
          finish_type: formData.finish_type || null,
          color: formData.color || null,
          lamination: formData.lamination || null,
          front_texture: formData.front_texture || null,
          back_texture: formData.back_texture || null,
        };
      }
      fd.append("specifications", JSON.stringify(specs));

      // Append Images
      if (images["main_image"]) fd.append("main_image", images["main_image"]);
      if (images["front_image"])
        fd.append("front_image", images["front_image"]);
      if (images["back_image"]) fd.append("back_image", images["back_image"]);

      const result = await createProduct(fd);
      if (result.success) {
        router.push("/store-inventory");
        router.refresh();
        onSuccess?.({} as Product);
      } else throw new Error(result.error || "Failed to create product");
    } catch (err: any) {
      alert(err.message || "Error creating product");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 text-black">
      {/* Product Type Selection */}
      <div className="space-y-2">
        <label className="block text-sm font-extrabold mb-2 uppercase tracking-wider">
          Product Type
        </label>
        <select
          value={productType}
          onChange={(e) => setProductType(e.target.value as ProductType)}
          className="w-full border-2 border-black p-4 rounded-xl focus:ring-0 outline-none font-bold text-lg bg-white"
          required
        >
          <option value="">Select product type</option>
          <option value="hardware">Hardware Item</option>
          <option value="sheet">Sheet Item</option>
        </select>
      </div>

      {productType && (
        <div className="space-y-6">
          {/* Basic Fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {[
              { field: "name", label: "Product Name", required: true },
              { field: "sku", label: "SKU (Optional)", required: false },
              { field: "cost_price", label: "Cost Price ($)", required: false },
              {
                field: "selling_price",
                label: "Selling Price (Rs)",
                required: true,
              },
              { field: "stock", label: "Stock", required: true },
              { field: "company", label: "Company", required: false },
              { field: "category", label: "Category", required: false },
              { field: "warehouse", label: "Warehouse", required: false },
            ].map(({ field, label, required }) => (
              <div key={field} className="space-y-2">
                <label className="block text-sm font-extrabold mb-2 uppercase tracking-wider">
                  {label} {required && "*"}
                </label>
                <input
                  type={
                    ["cost_price", "selling_price", "stock"].includes(field)
                      ? "number"
                      : "text"
                  }
                  name={field}
                  value={(formData as any)[field]}
                  onChange={handleChange}
                  readOnly={field === "stock" && productType === "hardware"}
                  className={`w-full border-2 border-black p-4 rounded-xl focus:ring-0 outline-none font-bold text-lg ${
                    field === "stock" && productType === "hardware"
                      ? "bg-gray-200 cursor-not-allowed"
                      : "bg-white"
                  }`}
                  required={required}
                />
              </div>
            ))}
          </div>

          {/* Hardware Specific (Merged Units + Cartons) */}
          {productType === "hardware" && (
            <div className="space-y-4 p-6 rounded-xl border-2 border-black bg-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
              <h3 className="text-lg font-black uppercase tracking-wider border-b-2 border-black pb-2">
                Hardware & Unit Configuration
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-1">
                  <label className="text-xs font-black uppercase text-blue-600">
                    Cartons
                  </label>
                  <select
                    name="cartons"
                    value={formData.cartons}
                    onChange={handleChange}
                    className="w-full border-2 border-black p-3 rounded-lg font-bold"
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-black uppercase text-blue-600">
                    Pcs Per Carton
                  </label>
                  <input
                    name="pieces_per_carton"
                    type="number"
                    value={formData.pieces_per_carton}
                    onChange={handleChange}
                    className="w-full border-2 border-black p-3 rounded-lg font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-black uppercase">
                    Unit Ratio
                  </label>
                  <input
                    name="ratio"
                    type="number"
                    step="0.01"
                    value={formData.ratio}
                    onChange={handleChange}
                    className="w-full border-2 border-black p-3 rounded-lg font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-black uppercase">
                    Primary Unit
                  </label>
                  <input
                    name="primary_unit"
                    type="text"
                    value={formData.primary_unit}
                    onChange={handleChange}
                    className="w-full border-2 border-black p-3 rounded-lg font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-black uppercase">
                    Bulk Unit
                  </label>
                  <input
                    name="bulk_unit"
                    type="text"
                    value={formData.bulk_unit}
                    placeholder="e.g. Box"
                    onChange={handleChange}
                    className="w-full border-2 border-black p-3 rounded-lg font-bold"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Sheet Specific (Merged Dimensions + Finish) */}
          {productType === "sheet" && (
            <div className="space-y-4 p-6 rounded-xl border-2 border-black bg-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
              <h3 className="text-lg font-black uppercase tracking-wider border-b-2 border-black pb-2">
                Sheet Specifications
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-black uppercase">Size</label>
                  <input
                    name="size"
                    type="text"
                    value={formData.size}
                    placeholder="e.g. 8ft x 4ft"
                    onChange={handleChange}
                    className="w-full border-2 border-black p-3 rounded-lg font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-black uppercase">
                    Thickness (mm)
                  </label>
                  <input
                    name="thickness"
                    type="number"
                    step="0.1"
                    value={formData.thickness}
                    placeholder="e.g. 18"
                    onChange={handleChange}
                    className="w-full border-2 border-black p-3 rounded-lg font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-black uppercase">Color</label>
                  <input
                    name="color"
                    value={formData.color}
                    onChange={handleChange}
                    className="w-full border-2 border-black p-3 rounded-lg font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-black uppercase">Finish</label>
                  <select
                    name="finish_type"
                    value={formData.finish_type}
                    onChange={handleChange}
                    className="w-full border-2 border-black p-3 rounded-lg font-bold"
                  >
                    <option value="">Select Finish</option>
                    <option value="glossy">Glossy</option>
                    <option value="matte">Matte</option>
                    <option value="textured">Textured</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-black uppercase">
                    Lamination
                  </label>
                  <select
                    name="lamination"
                    value={formData.lamination}
                    onChange={handleChange}
                    className="w-full border-2 border-black p-3 rounded-lg font-bold"
                  >
                    <option value="">Select</option>
                    <option value="yes">Yes</option>
                    <option value="no">No</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Images */}
          <div className="p-6 rounded-xl border-2 border-dashed border-black bg-white">
            <label className="block text-sm font-black mb-4 uppercase tracking-widest text-center">
              Product Images
            </label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {productType === "hardware" ? (
                <div className="col-span-2 text-center">
                  <label className="block text-xs font-black uppercase mb-2">
                    Main Image
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileChange(e, "main_image")}
                    className="font-bold border-2 border-black p-2 rounded-lg"
                    required
                  />
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    <label className="block text-xs font-black uppercase">
                      Front Image & Texture
                    </label>
                    <select
                      name="front_texture"
                      value={formData.front_texture}
                      onChange={handleChange}
                      className="w-full border-2 border-black p-2 rounded-lg font-bold mb-2"
                    >
                      <option value="">Select Texture</option>
                      <option value="smooth">Smooth</option>
                      <option value="textured">Textured</option>
                    </select>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleFileChange(e, "front_image")}
                      className="w-full text-xs font-bold"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="block text-xs font-black uppercase">
                      Back Image & Texture
                    </label>
                    <select
                      name="back_texture"
                      value={formData.back_texture}
                      onChange={handleChange}
                      className="w-full border-2 border-black p-2 rounded-lg font-bold mb-2"
                    >
                      <option value="">Select Texture</option>
                      <option value="smooth">Smooth</option>
                      <option value="textured">Textured</option>
                    </select>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleFileChange(e, "back_image")}
                      className="w-full text-xs font-bold"
                    />
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="flex justify-end space-x-4 pt-4">
        <button
          type="button"
          onClick={onCancel}
          className="px-6 py-4 border-2 border-black font-black rounded-xl uppercase hover:bg-gray-100 transition-all"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isLoading || !productType}
          className="px-8 py-4 bg-black text-white font-black rounded-xl uppercase hover:bg-gray-800 disabled:opacity-50 transition-all shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:shadow-none"
        >
          {isLoading ? "Saving..." : "Save Product"}
        </button>
      </div>
    </form>
  );
}
