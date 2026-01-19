"use client";

import React, { useState, useEffect } from "react";
import { Product } from "@/types/supabase";
import { createProduct } from "@/app/actions/product-actions";
import { useRouter } from "next/navigation";

interface AddProductFormProps {
  onSuccess?: (product: Product) => void;
  onCancel?: () => void;
}

type ProductType = "hardware" | "sheet" | "pvc" | "wood" | "";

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
    // Hardware Specs
    primary_unit: "pcs",
    bulk_unit: "",
    ratio: "1",
    carton_1_pieces: "0",
    carton_2_pieces: "0",
    carton_3_pieces: "0",
    carton_4_pieces: "0",
    carton_5_pieces: "0",
    // Sheet Specs (Common)
    thickness: "",
    size: "",
    width: "",  // Additional size field for wood
    grading: "A",
    color: "", // Single color field for wood products
    // Front Side (for backward compatibility, will be removed for wood)
    front_color: "",
    front_treatment: "", // lamination | veneering
    front_finish: "", // for lamination
    front_wood_type: "", // for veneering
    // Back Side (for backward compatibility, will be removed for wood)
    back_color: "",
    back_treatment: "", // lamination | veneering
    back_finish: "", // for lamination
    back_wood_type: "", // for veneering
  });

  const [images, setImages] = useState<{ [key: string]: File | null }>({});
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (productType === "hardware" || productType === "pvc") {
      const total =
        parseInt(formData.carton_1_pieces || "0") +
        parseInt(formData.carton_2_pieces || "0") +
        parseInt(formData.carton_3_pieces || "0") +
        parseInt(formData.carton_4_pieces || "0") +
        parseInt(formData.carton_5_pieces || "0");
      setFormData((prev) => ({ ...prev, stock: total.toString() }));
    }
  }, [
    formData.carton_1_pieces,
    formData.carton_2_pieces,
    formData.carton_3_pieces,
    formData.carton_4_pieces,
    formData.carton_5_pieces,
    productType
  ]);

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
      if (productType === "hardware" || productType === "pvc") {
        specs = {
          units: {
            primary_unit: formData.primary_unit,
            bulk_unit: formData.bulk_unit,
            ratio: parseFloat(formData.ratio),
            carton_1_pieces: parseInt(formData.carton_1_pieces),
            carton_2_pieces: parseInt(formData.carton_2_pieces),
            carton_3_pieces: parseInt(formData.carton_3_pieces),
            carton_4_pieces: parseInt(formData.carton_4_pieces),
            carton_5_pieces: parseInt(formData.carton_5_pieces),
            total_pieces: parseInt(formData.stock),
          },
        };
      } else {
        // We include legacy keys at the top level to satisfy the DB check constraint
        specs = {
          dimensions: {
            thickness: formData.thickness || null,
            size: formData.size || null,
            length: productType === "wood" ? formData.size : undefined, // Additional size options for wood
            width: productType === "wood" ? formData.width : undefined,  // Additional size options for wood
          },
          grading: formData.grading,
          // --- MAIN COLOR FIELD ---
          color: productType === "wood" ? formData.color || "Standard" : formData.front_color || "Standard",
          // --- IMAGE URL mappings for backward compatibility ---
          shiny_finish_image_url: null, // Will be set by backend
          textured_finish_image_url: null, // Will be set by backend
          front_image_url: null, // Will be set by backend
          back_image_url: null, // Will be set by backend
          // --- STRUCTURE FOR BOTH WOOD AND SHEET PRODUCTS ---
          // For wood products, we simplify the structure but keep image support
          // For sheet products, we keep the detailed structure
          ...(productType === "wood" ? {
            // For wood, we keep simplified structure with minimal front/back info, only for image support
            front_side: {},
            back_side: {},
          } : {
            // For sheets, keep the detailed structure
            lamination: formData.front_treatment === "lamination" ? "yes" : "no",
            finish_type: formData.front_finish || "smooth",
            // --- NEW STRUCTURE ---
            front_side: {
              color: formData.front_color,
              treatment: formData.front_treatment,
              finish:
                formData.front_treatment === "lamination"
                  ? formData.front_finish
                  : null,
              wood_type:
                formData.front_treatment === "veneering"
                  ? formData.front_wood_type
                  : null,
            },
            back_side: {
              color: formData.back_color,
              treatment: formData.back_treatment,
              finish:
                formData.back_treatment === "lamination"
                  ? formData.back_finish
                  : null,
              wood_type:
                formData.back_treatment === "veneering"
                  ? formData.back_wood_type
                  : null,
            },
          }),
        };
      }
      fd.append("specifications", JSON.stringify(specs));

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

  const renderSideSpecs = (side: "front" | "back") => {
    // For wood products, we don't show color and treatment options, only the image upload
    if (productType === "wood") {
      return (
        <div className="space-y-4 p-6 rounded-xl border-2 border-black bg-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
          <h4 className="text-md font-black uppercase tracking-wider border-b-2 border-black pb-2">
            {side === "front" ? "Front Side" : "Back Side"} Image
          </h4>
          <div className="grid grid-cols-1 gap-4">
            <div className="space-y-1 pt-2">
              <label className="text-xs font-black uppercase">Side Image</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleFileChange(e, `${side}_image`)}
                className="w-full text-xs font-bold"
              />
            </div>
          </div>
        </div>
      );
    } else {
      // For other product types (sheet), show the full options
      const prefix = side === "front" ? "front_" : "back_";
      const treatment = (formData as any)[`${prefix}treatment`];

      return (
        <div className="space-y-4 p-6 rounded-xl border-2 border-black bg-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
          <h4 className="text-md font-black uppercase tracking-wider border-b-2 border-black pb-2">
            {side === "front" ? "Front Side" : "Back Side"} Details
          </h4>
          <div className="grid grid-cols-1 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-black uppercase">Color</label>
              <input
                name={`${prefix}color`}
                value={(formData as any)[`${prefix}color`]}
                onChange={handleChange}
                className="w-full border-2 border-black p-2 rounded-lg font-bold"
                placeholder="e.g. Oak Brown"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-black uppercase">Treatment</label>
              <select
                name={`${prefix}treatment`}
                value={treatment}
                onChange={handleChange}
                className="w-full border-2 border-black p-2 rounded-lg font-bold"
              >
                <option value="">Select Treatment</option>
                <option value="lamination">Lamination</option>
                <option value="veneering">Veneering</option>
              </select>
            </div>
            {treatment === "lamination" && (
              <div className="space-y-1 animate-in fade-in zoom-in-95 duration-200">
                <label className="text-xs font-black uppercase text-blue-600">
                  Lamination Finish
                </label>
                <select
                  name={`${prefix}finish`}
                  value={(formData as any)[`${prefix}finish`]}
                  onChange={handleChange}
                  className="w-full border-2 border-black p-2 rounded-lg font-bold bg-blue-50"
                >
                  <option value="">Select Finish</option>
                  <option value="smooth">Smooth</option>
                  <option value="textured">Textured</option>
                </select>
              </div>
            )}
            {treatment === "veneering" && (
              <div className="space-y-1 animate-in fade-in zoom-in-95 duration-200">
                <label className="text-xs font-black uppercase text-orange-600">
                  Wood Type (Veneer)
                </label>
                <select
                  name={`${prefix}wood_type`}
                  value={(formData as any)[`${prefix}wood_type`]}
                  onChange={handleChange}
                  className="w-full border-2 border-black p-2 rounded-lg font-bold bg-orange-50"
                >
                  <option value="">Select Wood</option>
                  <option value="oak">Oak</option>
                  <option value="ash">Ash</option>
                  <option value="walnut">Walnut</option>
                  <option value="teak">Teak</option>
                  <option value="mahogany">Mahogany</option>
                </select>
              </div>
            )}
            <div className="space-y-1 pt-2">
              <label className="text-xs font-black uppercase">Side Image</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleFileChange(e, `${side}_image`)}
                className="w-full text-xs font-bold"
              />
            </div>
          </div>
        </div>
      );
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 text-black pb-10">
      <div className="space-y-2">
        <label className="block text-sm font-extrabold mb-2 uppercase tracking-wider">
          Product Type
        </label>
        <select
          value={productType}
          onChange={(e) => setProductType(e.target.value as ProductType)}
          className="w-full border-2 border-black p-4 rounded-xl font-bold text-lg bg-white"
          required
        >
          <option value="">Select product type</option>
          <option value="hardware">Hardware Item</option>
          <option value="pvc">PVC Item</option>
          <option value="sheet">Sheet Item</option>
          <option value="wood">Wood Item</option>
        </select>
      </div>

      {productType && (
        <div className="space-y-6">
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
                  className={`w-full border-2 border-black p-4 rounded-xl font-bold text-lg ${
                    field === "stock" && productType === "hardware"
                      ? "bg-gray-200"
                      : "bg-white"
                  }`}
                  required={required}
                />
              </div>
            ))}
          </div>

          {(productType === "hardware" || productType === "pvc") && (
            <div className="space-y-4 p-6 rounded-xl border-2 border-black bg-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
              <h3 className="text-lg font-black uppercase tracking-wider border-b-2 border-black pb-2">
                Unit Configuration
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
                <div className="space-y-1">
                  <label className="text-xs font-black uppercase text-blue-600">
                    Carton 1 Pieces
                  </label>
                  <input
                    name="carton_1_pieces"
                    type="number"
                    min="0"
                    value={formData.carton_1_pieces}
                    onChange={handleChange}
                    className="w-full border-2 border-black p-3 rounded-lg font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-black uppercase text-blue-600">
                    Carton 2 Pieces
                  </label>
                  <input
                    name="carton_2_pieces"
                    type="number"
                    min="0"
                    value={formData.carton_2_pieces}
                    onChange={handleChange}
                    className="w-full border-2 border-black p-3 rounded-lg font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-black uppercase text-blue-600">
                    Carton 3 Pieces
                  </label>
                  <input
                    name="carton_3_pieces"
                    type="number"
                    min="0"
                    value={formData.carton_3_pieces}
                    onChange={handleChange}
                    className="w-full border-2 border-black p-3 rounded-lg font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-black uppercase text-blue-600">
                    Carton 4 Pieces
                  </label>
                  <input
                    name="carton_4_pieces"
                    type="number"
                    min="0"
                    value={formData.carton_4_pieces}
                    onChange={handleChange}
                    className="w-full border-2 border-black p-3 rounded-lg font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-black uppercase text-blue-600">
                    Carton 5 Pieces
                  </label>
                  <input
                    name="carton_5_pieces"
                    type="number"
                    min="0"
                    value={formData.carton_5_pieces}
                    onChange={handleChange}
                    className="w-full border-2 border-black p-3 rounded-lg font-bold"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t-2 border-black border-dashed">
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
                  <label className="text-xs font-black uppercase text-red-600">
                    Total Stock: {formData.stock}
                  </label>
                  <div className="w-full border-2 border-black p-3 rounded-lg font-bold bg-gray-100 text-center">
                    {formData.stock} pcs
                  </div>
                </div>
              </div>
              <div className="pt-4 border-t-2 border-black border-dashed">
                <label className="block text-xs font-black uppercase mb-2">
                  Main Product Image
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleFileChange(e, "main_image")}
                  className="w-full font-bold border-2 border-black p-2 rounded-lg"
                  required
                />
              </div>
            </div>
          )}

          {(productType === "sheet" || productType === "wood") && (
            <div className="space-y-8">
              <div className="p-6 rounded-xl border-2 border-black bg-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                <h3 className="text-lg font-black uppercase tracking-wider border-b-2 border-black pb-2 mb-4">
                  {productType === "wood" ? "Wood Specifications" : "Sheet Specifications"}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="space-y-1">
                    <label className="text-xs font-black uppercase">
                      Grading
                    </label>
                    <select
                      name="grading"
                      value={formData.grading}
                      onChange={handleChange}
                      className="w-full border-2 border-black p-3 rounded-lg font-bold"
                    >
                      <option value="A">Grade A</option>
                      <option value="B">Grade B</option>
                      <option value="C">Grade C</option>
                    </select>
                  </div>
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
                      onChange={handleChange}
                      className="w-full border-2 border-black p-3 rounded-lg font-bold"
                    />
                  </div>
                  {productType === "wood" && (
                    <>
                      <div className="space-y-1">
                        <label className="text-xs font-black uppercase">
                          Length
                        </label>
                        <input
                          name="width"  // Using width field for the second size dimension
                          type="text"
                          value={formData.width}
                          placeholder="e.g. 8ft"
                          onChange={handleChange}
                          className="w-full border-2 border-black p-3 rounded-lg font-bold"
                        />
                      </div>
                      <div className="space-y-1 col-span-3">
                        <label className="text-xs font-black uppercase">
                          Color
                        </label>
                        <input
                          name="color"
                          type="text"
                          value={formData.color}
                          placeholder="e.g. Oak Brown, Natural, Mahogany"
                          onChange={handleChange}
                          className="w-full border-2 border-black p-3 rounded-lg font-bold"
                        />
                      </div>
                    </>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {renderSideSpecs("front")}
                {renderSideSpecs("back")}
              </div>
            </div>
          )}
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
          className="px-8 py-4 bg-black text-white font-black rounded-xl uppercase shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:shadow-none transition-all"
        >
          {isLoading ? "Saving..." : "Save Product"}
        </button>
      </div>
    </form>
  );
}
