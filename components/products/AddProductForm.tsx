'use client';

import React, { useState } from 'react';
import { Product } from '@/types/supabase';
import { createProductSchema } from '@/lib/validations/products';
import { createProduct } from '@/app/actions/product-actions';
import { useRouter } from 'next/navigation';

interface AddProductFormProps {
  onSuccess?: (product: Product) => void;
  onCancel?: () => void;
}

export default function AddProductForm({ onSuccess, onCancel }: AddProductFormProps) {
  const [productType, setProductType] = useState<'hardware' | 'wooden_sheet' | ''>('');
  const [formData, setFormData] = useState({
    name: '',
    sku: '',
    cost_price: '',
    selling_price: '',
    current_stock: '',
    company: '',
    company_code: '',
    code: '',
    category: '',
    warehouse: '',
    // Hardware specific
    primary_unit: 'pcs',
    bulk_unit: '',
    ratio: '1',
    // Wooden sheet specific
    thickness: '',
    size: '',
    grading: 'A',
  });
  const [frontImageFile, setFrontImageFile] = useState<File | null>(null);
  const [backImageFile, setBackImageFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;

    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, setImageFile: React.Dispatch<React.SetStateAction<File | null>>) => {
    if (e.target.files && e.target.files[0]) {
      setImageFile(e.target.files[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      // Create FormData to send to the server action
      const formDataToSend = new FormData();

      // Add basic product data
      formDataToSend.append('name', formData.name);
      formDataToSend.append('sku', formData.sku);
      formDataToSend.append('cost_price', formData.cost_price);
      formDataToSend.append('selling_price', formData.selling_price);
      formDataToSend.append('current_stock', formData.current_stock);
      formDataToSend.append('product_type', productType);
      formDataToSend.append('company', formData.company);
      formDataToSend.append('company_code', formData.company_code);
      formDataToSend.append('code', formData.code);
      formDataToSend.append('category', formData.category);
      formDataToSend.append('warehouse', formData.warehouse);

      // Add specifications based on product type
      if (productType === 'hardware') {
        formDataToSend.append('specifications', JSON.stringify({
          units: {
            primary_unit: formData.primary_unit,
            bulk_unit: formData.bulk_unit,
            ratio: parseFloat(formData.ratio),
          }
        }));
      } else if (productType === 'wooden_sheet') {
        formDataToSend.append('specifications', JSON.stringify({
          dimensions: {
            thickness: parseFloat(formData.thickness),
            size: formData.size,
          },
          grading: formData.grading,
        }));
      }

      // Add images if they exist
      if (frontImageFile) {
        formDataToSend.append('front_image', frontImageFile);
      }
      if (backImageFile) {
        formDataToSend.append('back_image', backImageFile);
      }

      // Use the existing server action that handles form data
      const result = await createProduct(formDataToSend);

      if (result.success) {
        router.push('/store-inventory');
        router.refresh();
        onSuccess?.({} as Product); // Placeholder - actual product data isn't returned by this action
      } else {
        throw new Error(result.error || 'Failed to create product');
      }
    } catch (error: any) {
      console.error('Error creating product:', error);
      alert(error.message || 'Failed to create product');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Product Type Selection */}
      <div className="space-y-2">
        <label className="block text-sm font-extrabold text-black mb-2 uppercase tracking-wider">
          Product Type
        </label>
        <select
          name="productType"
          value={productType}
          onChange={(e) => setProductType(e.target.value as 'hardware' | 'wooden_sheet')}
          className="w-full border-2 border-gray-300 p-4 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-lg text-black placeholder:text-gray-400 transition-colors"
          required
        >
          <option value="">Select product type</option>
          <option value="hardware">Hardware Item</option>
          <option value="wooden_sheet">Wooden Sheet</option>
        </select>
      </div>

      {productType && (
        <div className="space-y-6">
          {/* Basic Fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-2">
              <label className="block text-sm font-extrabold text-black mb-2 uppercase tracking-wider">
                Product Name *
              </label>
              <input
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
                placeholder="Product Name"
                className="w-full border-2 border-gray-300 p-4 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-lg text-black placeholder:text-gray-400 transition-colors"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-extrabold text-black mb-2 uppercase tracking-wider">
                SKU (Optional)
              </label>
              <input
                name="sku"
                value={formData.sku}
                onChange={handleChange}
                placeholder="SKU"
                className="w-full border-2 border-gray-300 p-4 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-lg text-black placeholder:text-gray-400 transition-colors"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-extrabold text-black mb-2 uppercase tracking-wider">
                Cost Price (Rs)
              </label>
              <input
                name="cost_price"
                type="number"
                value={formData.cost_price}
                onChange={handleChange}
                step="0.01"
                placeholder="0.00"
                className="w-full border-2 border-gray-300 p-4 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-lg text-black placeholder:text-gray-400 transition-colors"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-extrabold text-black mb-2 uppercase tracking-wider">
                Selling Price (Rs) *
              </label>
              <input
                name="selling_price"
                type="number"
                value={formData.selling_price}
                onChange={handleChange}
                step="0.01"
                required
                placeholder="0.00"
                className="w-full border-2 border-gray-300 p-4 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-lg text-black placeholder:text-gray-400 transition-colors"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-extrabold text-black mb-2 uppercase tracking-wider">
                Initial Stock *
              </label>
              <input
                name="current_stock"
                type="number"
                value={formData.current_stock}
                onChange={handleChange}
                required
                placeholder="0"
                className="w-full border-2 border-gray-300 p-4 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-lg text-black placeholder:text-gray-400 transition-colors"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-extrabold text-black mb-2 uppercase tracking-wider">
                Company
              </label>
              <input
                name="company"
                value={formData.company}
                onChange={handleChange}
                placeholder="Company"
                className="w-full border-2 border-gray-300 p-4 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-lg text-black placeholder:text-gray-400 transition-colors"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-extrabold text-black mb-2 uppercase tracking-wider">
                Company Code
              </label>
              <input
                name="company_code"
                value={formData.company_code}
                onChange={handleChange}
                placeholder="Company Code"
                className="w-full border-2 border-gray-300 p-4 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-lg text-black placeholder:text-gray-400 transition-colors"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-extrabold text-black mb-2 uppercase tracking-wider">
                Code
              </label>
              <input
                name="code"
                value={formData.code}
                onChange={handleChange}
                placeholder="Product Code"
                className="w-full border-2 border-gray-300 p-4 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-lg text-black placeholder:text-gray-400 transition-colors"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-extrabold text-black mb-2 uppercase tracking-wider">
                Category
              </label>
              <input
                name="category"
                value={formData.category}
                onChange={handleChange}
                placeholder="Category"
                className="w-full border-2 border-gray-300 p-4 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-lg text-black placeholder:text-gray-400 transition-colors"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-extrabold text-black mb-2 uppercase tracking-wider">
                Warehouse
              </label>
              <input
                name="warehouse"
                value={formData.warehouse}
                onChange={handleChange}
                placeholder="Warehouse"
                className="w-full border-2 border-gray-300 p-4 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-lg text-black placeholder:text-gray-400 transition-colors"
              />
            </div>
          </div>

          {/* Hardware-specific fields */}
          {productType === 'hardware' && (
            <div className="space-y-4 bg-gray-50 p-6 rounded-xl border-2 border-gray-200">
              <h3 className="text-lg font-extrabold text-black uppercase tracking-wider">Hardware Specifications</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <label className="block text-sm font-extrabold text-black mb-2 uppercase tracking-wider">
                    Primary Unit
                  </label>
                  <input
                    name="primary_unit"
                    value={formData.primary_unit}
                    onChange={handleChange}
                    className="w-full border-2 border-gray-300 p-4 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-lg text-black placeholder:text-gray-400 transition-colors"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-extrabold text-black mb-2 uppercase tracking-wider">
                    Bulk Unit
                  </label>
                  <input
                    name="bulk_unit"
                    value={formData.bulk_unit}
                    onChange={handleChange}
                    placeholder="Bulk Unit"
                    className="w-full border-2 border-gray-300 p-4 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-lg text-black placeholder:text-gray-400 transition-colors"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-extrabold text-black mb-2 uppercase tracking-wider">
                    Ratio
                  </label>
                  <input
                    name="ratio"
                    type="number"
                    value={formData.ratio}
                    onChange={handleChange}
                    step="0.01"
                    placeholder="Ratio"
                    className="w-full border-2 border-gray-300 p-4 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-lg text-black placeholder:text-gray-400 transition-colors"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Wooden sheet-specific fields */}
          {productType === 'wooden_sheet' && (
            <div className="space-y-4 bg-gray-50 p-6 rounded-xl border-2 border-gray-200">
              <h3 className="text-lg font-extrabold text-black uppercase tracking-wider">Wooden Sheet Specifications</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <label className="block text-sm font-extrabold text-black mb-2 uppercase tracking-wider">
                    Thickness (mm)
                  </label>
                  <input
                    name="thickness"
                    type="number"
                    value={formData.thickness}
                    onChange={handleChange}
                    step="0.1"
                    placeholder="Thickness"
                    className="w-full border-2 border-gray-300 p-4 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-lg text-black placeholder:text-gray-400 transition-colors"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-extrabold text-black mb-2 uppercase tracking-wider">
                    Size
                  </label>
                  <input
                    name="size"
                    value={formData.size}
                    onChange={handleChange}
                    placeholder="Size (e.g., 4x8 feet)"
                    className="w-full border-2 border-gray-300 p-4 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-lg text-black placeholder:text-gray-400 transition-colors"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-extrabold text-black mb-2 uppercase tracking-wider">
                    Grading
                  </label>
                  <select
                    name="grading"
                    value={formData.grading}
                    onChange={handleChange}
                    className="w-full border-2 border-gray-300 p-4 rounded-xl focus:border-black focus:ring-0 outline-none font-bold text-lg text-black placeholder:text-gray-400 transition-colors"
                  >
                    <option value="A">Grade A</option>
                    <option value="B">Grade B</option>
                    <option value="C">Grade C</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Image Uploads - Front and Back images for wooden sheets, main image for hardware */}
          <div className="bg-gray-50 p-6 rounded-xl border-2 border-dashed border-gray-300 hover:border-gray-400 transition-colors">
            <label className="block text-sm font-extrabold text-black mb-4 uppercase tracking-wider">
              Product Images
            </label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="block text-sm font-extrabold text-black mb-2 uppercase tracking-wider">
                  Front Image (Main Image for Hardware)
                </label>
                <input
                  id="front-image-upload"
                  name="front_image"
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleFileChange(e, setFrontImageFile)}
                  className="block w-full text-sm font-bold text-gray-500
                    file:mr-4 file:py-3 file:px-6
                    file:rounded-full file:border-0
                    file:text-sm file:font-extrabold
                    file:bg-black file:text-white
                    hover:file:bg-gray-800 cursor-pointer transition-all"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-extrabold text-black mb-2 uppercase tracking-wider">
                  Back Image (for Wooden Sheets)
                </label>
                <input
                  id="back-image-upload"
                  name="back_image"
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleFileChange(e, setBackImageFile)}
                  className="block w-full text-sm font-bold text-gray-500
                    file:mr-4 file:py-3 file:px-6
                    file:rounded-full file:border-0
                    file:text-sm file:font-extrabold
                    file:bg-black file:text-white
                    hover:file:bg-gray-800 cursor-pointer transition-all"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex justify-end space-x-4 pt-4">
        <button
          type="button"
          onClick={onCancel}
          className="px-6 py-4 border-2 border-gray-300 text-black font-bold rounded-xl hover:bg-gray-100 transition-colors uppercase tracking-wide"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isLoading || !productType}
          className="px-8 py-4 bg-blue-600 text-white font-black rounded-xl hover:bg-blue-700 transition-all uppercase tracking-wide disabled:opacity-50"
        >
          {isLoading ? 'Saving...' : 'Save Product'}
        </button>
      </div>
    </form>
  );
}