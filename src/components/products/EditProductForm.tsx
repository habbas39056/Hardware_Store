"use client";

import React, { useState, useEffect } from "react";
import { Product } from "@/types/supabase";
import { updateProduct } from "@/app/actions/product-actions";
import { useRouter } from "next/navigation";
import { Package, Truck, Image as ImageIcon, X } from "lucide-react";
import { toast } from "sonner";
import { validateGRNImageFile } from "@/lib/utils/grn-storage";
import { processImageForUpload } from "@/lib/utils/image-compression";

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
  const [productType, setProductType] = useState<
    "hardware" | "sheet" | "pvc" | "wood" | null
  >(product.product_type as any);

  const [formData, setFormData] = useState({
    name: product.name || "",
    sku: product.sku || "",
    cost_price: product.cost_price?.toString() || "",
    selling_price: product.selling_price?.toString() || "",
    current_stock: product.current_stock?.toString() || "0",
    company: product.company || "",
    company_code: product.company_code || "",
    code: product.code || "",
    category: product.category || "",
    warehouse: product.warehouse || "",
    // Hardware Specs
    primary_unit: "pcs",
    secondary_unit: "",
    conversion_rate: "1",
    opening_stock_primary: "0",
    opening_stock_secondary: "0",
    // Sheet Specs (Common)
    grading: "A",
    thickness: "",
    size: "",
    width: "", // Additional size field for wood
    // Front Side
    front_color: "",
    front_treatment: "",
    front_finish: "",
    front_wood_type: "",
    // Back Side
    back_color: "",
    back_treatment: "",
    back_finish: "",
    back_wood_type: "",
  });

  const [existingImages, setExistingImages] = useState({
    main_image_url: product.image_url || "",
    shiny_finish_image_url: "", // Mapping to Front
    textured_finish_image_url: "", // Mapping to Back
  });

  const [restockCartons, setRestockCartons] = useState<string>("0");
  const [restockUnits, setRestockUnits] = useState<string>("0");
  const [restockPcs, setRestockPcs] = useState<string>("0");

  const [images, setImages] = useState<{ [key: string]: File | null }>({});
  const [imagePreviews, setImagePreviews] = useState<{ [key: string]: string | null }>({});
  const [isProcessingImage, setIsProcessingImage] = useState<{ [key: string]: boolean }>({});

  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (product.specifications) {
      try {
        const specs =
          typeof product.specifications === "string"
            ? JSON.parse(product.specifications)
            : product.specifications;

        if (
          product.product_type === "sheet" ||
          product.product_type === "wood"
        ) {
          const front = specs.front_side || {};
          const back = specs.back_side || {};

          setExistingImages({
            main_image_url: product.image_url || "",
            shiny_finish_image_url:
              specs.shiny_finish_image_url || specs.front_image_url || "",
            textured_finish_image_url:
              specs.textured_finish_image_url || specs.back_image_url || "",
          });

          setFormData((prev) => ({
            ...prev,
            grading: specs.grading || "A",
            size: specs.dimensions?.size || "",
            thickness: specs.dimensions?.thickness || "",
            width: specs.dimensions?.width || "", // Additional field for wood
            // For wood products, use the main color field; for others use front_color
            front_color:
              product.product_type === "wood"
                ? specs.color || ""
                : front.color || specs.color || "",
            front_treatment:
              product.product_type === "wood"
                ? ""
                : front.treatment ||
                (specs.lamination === "yes" ? "lamination" : ""),
            front_finish:
              product.product_type === "wood"
                ? ""
                : front.finish || specs.finish_type || "",
            front_wood_type:
              product.product_type === "wood" ? "" : front.wood_type || "",
            back_color: product.product_type === "wood" ? "" : back.color || "",
            back_treatment:
              product.product_type === "wood" ? "" : back.treatment || "",
            back_finish:
              product.product_type === "wood" ? "" : back.finish || "",
            back_wood_type:
              product.product_type === "wood" ? "" : back.wood_type || "",
          }));
        }

        if (
          (product.product_type === "hardware" ||
            product.product_type === "pvc") &&
          specs.units
        ) {
          // Check if it's new dynamic unit structure or legacy carton structure
          const isDynamic = specs.units.conversion_rate !== undefined;
          
          if (isDynamic) {
            setFormData((prev) => ({
              ...prev,
              primary_unit: specs.units.primary_unit || "pcs",
              secondary_unit: specs.units.secondary_unit || "",
              conversion_rate: specs.units.conversion_rate?.toString() || "1",
              opening_stock_primary: specs.units.opening_stock_primary?.toString() || "0",
              opening_stock_secondary: specs.units.opening_stock_secondary?.toString() || "0",
            }));
          } else {
            // Legacy mapping
            const totalPieces = specs.units.total_pieces || 0;
            setFormData((prev) => ({
              ...prev,
              primary_unit: "pcs",
              secondary_unit: "",
              conversion_rate: "1",
              opening_stock_primary: totalPieces.toString(),
              opening_stock_secondary: "0",
            }));
          }
        }
      } catch (e) {
        console.error("Specs error", e);
      }
    }
  }, [product]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    key: string,
  ) => {
    if (e.target.files && e.target.files[0]) {
      const originalFile = e.target.files[0];

      setIsProcessingImage((prev) => ({ ...prev, [key]: true }));
      toast.info(`Processing image...`);

      try {
        const processedFile = await processImageForUpload(originalFile);
        const validation = validateGRNImageFile(processedFile, 25);

        if (!validation.isValid) {
          toast.error(validation.error || "Invalid image file");
          return;
        }

        const previewUrl = URL.createObjectURL(processedFile);

        setImagePreviews((prev) => ({ ...prev, [key]: previewUrl }));
        setImages((prev) => ({ ...prev, [key]: processedFile }));
        toast.success(`Image ready`);
      } catch (error) {
        console.error("Image processing error:", error);
        toast.error("Failed to process image. Try a simpler image.");
      } finally {
        setIsProcessingImage((prev) => ({ ...prev, [key]: false }));
        e.target.value = "";
      }
    }
  };

  const removeImage = (key: string) => {
    setImagePreviews((prev) => ({ ...prev, [key]: null }));
    setImages((prev) => ({ ...prev, [key]: null }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const fd = new FormData();
      let finalStock = parseInt(formData.current_stock) || 0;

      if (productType === "hardware" || productType === "pvc") {
        // For the restock functionality, we'll add to the existing stock
        // The carton configuration remains the same, but we're adding more stock
        finalStock += parseInt(restockPcs) || 0;
      } else {
        finalStock += parseInt(restockPcs) || 0;
      }

      fd.append("id", product.id);
      fd.append("name", formData.name);
      fd.append("sku", formData.sku);
      fd.append("cost_price", formData.cost_price);
      fd.append("selling_price", formData.selling_price);
      fd.append("current_stock", finalStock.toString());
      fd.append("product_type", productType || "");
      fd.append("company", formData.company);
      fd.append("company_code", formData.company_code);
      fd.append("code", formData.code);
      fd.append("category", formData.category);
      fd.append("warehouse", formData.warehouse);

      // --- FIXED IMAGE HANDLING ---
      if (images["main_image"]) fd.append("main_image", images["main_image"]);
      if (images["front_image"])
        fd.append("front_image", images["front_image"]);
      if (images["back_image"]) fd.append("back_image", images["back_image"]);

      let specs: any = {};
      if (productType === "hardware" || productType === "pvc") {
        specs = {
          units: {
            primary_unit: formData.primary_unit,
            secondary_unit: formData.secondary_unit,
            conversion_rate: parseFloat(formData.conversion_rate),
            opening_stock_primary: parseFloat(formData.opening_stock_primary),
            opening_stock_secondary: parseFloat(formData.opening_stock_secondary),
            total_pieces: finalStock,
          },
        };
      } else {
        specs = {
          dimensions: {
            thickness: formData.thickness,
            size: formData.size,
            length: productType === "wood" ? formData.size : undefined, // Additional size options for wood
            width: productType === "wood" ? formData.width : undefined, // Additional size options for wood
          },
          grading: formData.grading,
          // Legacy keys for DB Compatibility
          color: formData.front_color || "Standard",
          lamination: formData.front_treatment === "lamination" ? "yes" : "no",
          finish_type: formData.front_finish || "smooth",

          // CRITICAL IMAGE LOGIC: Replace old URLs with undefined if a new file is selected
          shiny_finish_image_url: images["front_image"]
            ? undefined
            : existingImages.shiny_finish_image_url,
          textured_finish_image_url: images["back_image"]
            ? undefined
            : existingImages.textured_finish_image_url,

          // STRUCTURE FOR BOTH WOOD AND SHEET PRODUCTS
          ...(productType === "wood"
            ? {
              // For wood, we keep simplified structure with minimal front/back info, only for image support
              front_side: {},
              back_side: {},
            }
            : {
              // For sheets, keep the detailed structure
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

  const renderSideSpecs = (side: "front" | "back") => {
    const prefix = side === "front" ? "front_" : "back_";
    const treatment = (formData as any)[`${prefix}treatment`];
    const hasExisting =
      side === "front"
        ? existingImages.shiny_finish_image_url
        : existingImages.textured_finish_image_url;

    // For wood products, we don't show color and treatment options or image uploads
    if (productType === "wood") {
      return null; // Don't render anything for wood items
    } else {
      // For other product types (sheet), show the full options
      return (
        <div className="space-y-4 p-4 rounded-xl border-2 border-black bg-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
          <h4 className="text-xs font-black uppercase tracking-wider border-b border-black pb-1 flex justify-between items-center">
            {side === "front" ? "Front Side" : "Back Side"}
            {hasExisting && (
              <span className="text-[8px] bg-green-100 text-green-700 px-1 rounded">
                IMAGE SAVED
              </span>
            )}
          </h4>
          <div className="grid grid-cols-1 gap-3">
            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase">Color</label>
              <input
                name={`${prefix}color`}
                value={(formData as any)[`${prefix}color`]}
                onChange={handleChange}
                className="w-full border-2 border-black p-2 rounded-lg font-bold text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase">
                Treatment
              </label>
              <select
                name={`${prefix}treatment`}
                value={treatment}
                onChange={handleChange}
                className="w-full border-2 border-black p-2 rounded-lg font-bold text-sm"
              >
                <option value="">Select</option>
                <option value="lamination">Lamination</option>
                <option value="veneering">Veneering</option>
              </select>
            </div>
            {treatment === "lamination" && (
              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase text-blue-600">
                  Finish
                </label>
                <select
                  name={`${prefix}finish`}
                  value={(formData as any)[`${prefix}finish`]}
                  onChange={handleChange}
                  className="w-full border-2 border-black p-2 rounded-lg font-bold text-sm bg-blue-50"
                >
                  <option value="">Select Finish</option>
                  <option value="smooth">Smooth</option>
                  <option value="textured">Textured</option>
                </select>
              </div>
            )}
            {treatment === "veneering" && (
              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase text-orange-600">
                  Wood Type
                </label>
                <select
                  name={`${prefix}wood_type`}
                  value={(formData as any)[`${prefix}wood_type`]}
                  onChange={handleChange}
                  className="w-full border-2 border-black p-2 rounded-lg font-bold text-sm bg-orange-50"
                >
                  <option value="">Select Wood</option>
                  <option value="oak">Oak</option>
                  <option value="ash">Ash</option>
                  <option value="walnut">Walnut</option>
                  <option value="teak">Teak</option>
                </select>
              </div>
            )}
            <div className="pt-2 border-t border-dashed border-black">
              <label className="block text-[10px] font-black uppercase mb-1">
                Update {side} Image
              </label>
              <div className="relative">
                {imagePreviews[`${side}_image`] ? (
                  <div className="border-2 border-dashed border-blue-300 bg-blue-50 rounded-lg p-4 text-center relative h-32">
                    <img src={imagePreviews[`${side}_image`]!} alt="Side view" className="mx-auto h-full object-contain" />
                    <button
                      type="button"
                      onClick={(e) => { e.preventDefault(); removeImage(`${side}_image`); }}
                      className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 hover:bg-red-600 transition-colors"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ) : (
                  <label
                    htmlFor={`side-image-upload-${side}`}
                    className={`flex flex-col items-center justify-center border-2 border-dashed rounded-lg p-4 h-32 cursor-pointer transition-colors
                              ${isProcessingImage[`${side}_image`] ? 'bg-gray-100 border-gray-300' : 'hover:border-blue-400 hover:bg-gray-50 border-gray-300'}`}
                  >
                    {isProcessingImage[`${side}_image`] ? (
                      <div className="flex flex-col items-center text-gray-400 animate-pulse">
                        <div className="h-6 w-6 bg-gray-300 rounded-full mb-2"></div>
                        <span className="text-[10px]">Compressing...</span>
                      </div>
                    ) : (
                      <>
                        <span className="text-xl mb-1">📷</span>
                        <p className="text-[10px] font-medium text-gray-700 text-center">Tap to Upload</p>
                      </>
                    )}
                  </label>
                )}
                <input
                  id={`side-image-upload-${side}`}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleFileChange(e, `${side}_image`)}
                  disabled={isProcessingImage[`${side}_image`]}
                />
              </div>
            </div>
          </div>
        </div>
      );
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-8 text-black max-h-[80vh] overflow-y-auto px-2"
    >
      {/* Stock Arrival Section */}
      <div className="bg-white border-4 border-black p-6 rounded-2xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
        <div className="flex items-center gap-2 mb-4 border-b-2 border-black pb-2">
          <Truck className="w-5 h-5" />
          <h2 className="text-lg font-black uppercase italic tracking-tighter">
            Stock Arrival
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-gray-100 p-4 border-2 border-black rounded-xl">
            <label className="text-[10px] font-black uppercase text-gray-400 italic">
              Balance
            </label>
            <div className="text-2xl font-black">{formData.current_stock}</div>
          </div>
          <div className="md:col-span-2">
            <input
              type="number"
              value={restockPcs}
              onChange={(e) => setRestockPcs(e.target.value)}
              className="w-full border-2 border-black p-4 rounded-xl font-bold text-xl"
              placeholder={
                productType === "hardware" || productType === "pvc"
                  ? "+ Add Pieces"
                  : "+ Add Items"
              }
            />
          </div>
        </div>
      </div>

      {/* Unit Configuration for Hardware/PVC */}
      {(productType === "hardware" || productType === "pvc") && (
        <div className="bg-white border-4 border-black p-4 md:p-6 rounded-2xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] space-y-4 md:space-y-6">
          <div className="flex items-center gap-2 mb-4 border-b-2 border-black pb-2">
            <Package className="w-4 h-4 md:w-5 md:h-5" />
            <h2 className="text-base md:text-lg font-black uppercase italic tracking-tighter">
              Unit Config
            </h2>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
            <div className="space-y-1">
              <label className="text-[10px] md:text-xs font-black uppercase text-blue-600">
                Primary Unit
              </label>
              <select
                name="primary_unit"
                value={formData.primary_unit}
                onChange={handleChange}
                className="w-full border-2 border-black p-3 rounded-xl font-bold text-sm md:text-base"
              >
                <option value="pcs">pcs</option>
                <option value="box">box</option>
                <option value="bundle">bundle</option>
                <option value="carton">carton</option>
                <option value="meter">meter</option>
                <option value="kg">kg</option>
                <option value="inches">inches</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] md:text-xs font-black uppercase text-blue-600">
                Secondary Unit
              </label>
              <select
                name="secondary_unit"
                value={formData.secondary_unit}
                onChange={handleChange}
                className="w-full border-2 border-black p-3 rounded-xl font-bold text-sm md:text-base"
              >
                <option value="">None</option>
                <option value="pcs">pcs</option>
                <option value="box">box</option>
                <option value="bundle">bundle</option>
                <option value="carton">carton</option>
                <option value="meter">meter</option>
                <option value="kg">kg</option>
                <option value="inches">inches</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] md:text-xs font-black uppercase text-blue-600">
                Conversion
              </label>
              <input
                name="conversion_rate"
                type="number"
                min="1"
                value={formData.conversion_rate}
                onChange={handleChange}
                className="w-full border-2 border-black p-3 rounded-xl font-bold text-sm md:text-base"
                placeholder="1 Primary = X Secondary"
              />
              {formData.secondary_unit && (
                <p className="text-[9px] font-bold mt-1 uppercase text-gray-400">
                  1 {formData.primary_unit} = {formData.conversion_rate} {formData.secondary_unit}
                </p>
              )}
            </div>
          </div>

          <div className="pt-4 border-t-2 border-black border-dashed space-y-4">
            <div className="flex justify-between items-center gap-2">
              <h4 className="text-[10px] md:text-xs font-black uppercase text-red-600 italic">Stock Calculation</h4>
              <span className="text-[9px] md:text-[10px] font-black bg-black text-white px-2 py-0.5 rounded shrink-0">TOTAL: {formData.current_stock}</span>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase text-gray-400">
                  {formData.primary_unit}
                </label>
                <input
                  name="opening_stock_primary"
                  type="number"
                  min="0"
                  value={formData.opening_stock_primary}
                  onChange={handleChange}
                  className="w-full border-2 border-black p-3 rounded-xl font-bold bg-gray-50 text-gray-400 text-sm md:text-base"
                  readOnly
                />
              </div>
              {formData.secondary_unit && (
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-gray-400">
                    {formData.secondary_unit}
                  </label>
                  <input
                    name="opening_stock_secondary"
                    type="number"
                    min="0"
                    value={formData.opening_stock_secondary}
                    onChange={handleChange}
                    className="w-full border-2 border-black p-3 rounded-xl font-bold bg-gray-50 text-gray-400 text-sm md:text-base"
                    readOnly
                  />
                </div>
              )}
            </div>
            <p className="text-[8px] md:text-[9px] font-bold text-gray-300 uppercase italic leading-tight">
              * Opening stock is fixed after creation. Use "Stock Arrival" above to add more stock.
            </p>
          </div>
        </div>
      )}

      {/* Sheet Specific Grid */}
      {(productType === "sheet" || productType === "wood") && (
        <div className="space-y-4 md:space-y-6">
          <div className="p-4 border-2 border-black rounded-xl bg-gray-50 grid grid-cols-1 sm:grid-cols-3 gap-3 md:gap-4">
            <div>
              <label className="text-[10px] font-black uppercase">
                Grading
              </label>
              <select
                name="grading"
                value={formData.grading}
                onChange={handleChange}
                className="w-full border-2 border-black p-2 rounded-lg font-bold text-sm"
              >
                <option value="A">Grade A</option>
                <option value="B">Grade B</option>
                <option value="C">Grade C</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] font-black uppercase">Size</label>
              <input
                name="size"
                value={formData.size}
                onChange={handleChange}
                className="w-full border-2 border-black p-2 rounded-lg font-bold text-sm"
              />
            </div>
            <div>
              <label className="text-[10px] font-black uppercase">
                Thick
              </label>
              <input
                name="thickness"
                value={formData.thickness}
                onChange={handleChange}
                className="w-full border-2 border-black p-2 rounded-lg font-bold text-sm"
              />
            </div>
            {productType === "wood" && (
              <div className="sm:col-span-3">
                <label className="text-[10px] font-black uppercase">
                  Length/Other
                </label>
                <input
                  name="width"
                  value={formData.width}
                  onChange={handleChange}
                  className="w-full border-2 border-black p-2 rounded-lg font-bold text-sm"
                  placeholder="Additional size info"
                />
              </div>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 md:gap-6">
            {renderSideSpecs("front")}
            {renderSideSpecs("back")}
          </div>
        </div>
      )}

      {/* Basic Info */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {[
          { field: "name", label: "Product Name" },
          { field: "sku", label: "SKU" },
          { field: "code", label: "Product Code" },
          { field: "company_code", label: "Company Code" },
          { field: "cost_price", label: "Cost Price" },
          { field: "selling_price", label: "Price (Rs)" },
        ].map(({ field, label }) => (
          <div key={field} className="space-y-1">
            <label className="text-[10px] md:text-xs font-black uppercase">{label}</label>
            <input
              name={field}
              value={(formData as any)[field]}
              onChange={handleChange}
              className="w-full border-2 border-black p-3 rounded-xl font-bold text-sm md:text-base"
            />
          </div>
        ))}
      </div>

      <div className="flex justify-end space-x-4 pt-6 border-t-4 border-black">
        <button
          type="button"
          onClick={onCancel}
          className="px-6 py-3 border-2 border-black font-black rounded-xl uppercase hover:bg-gray-100 transition-all"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isLoading}
          className="px-10 py-3 bg-black text-white font-black rounded-xl uppercase shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:shadow-none transition-all disabled:opacity-50"
        >
          {isLoading ? "Saving..." : "Update Product"}
        </button>
      </div>
    </form>
  );
}
