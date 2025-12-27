import { z } from 'zod';

// Validation schema for hardware items
const hardwareSpecsSchema = z.object({
  units: z.object({
    primary_unit: z.string().optional().default('pcs'),
    bulk_unit: z.string().optional(),
    ratio: z.number().optional(),
  }).optional(),
});

// Validation schema for wooden sheet items
const woodenSheetSpecsSchema = z.object({
  dimensions: z.object({
    thickness: z.number().positive('Thickness must be a positive number'),
    size: z.string().optional(),
  }).optional(),
  grading: z.enum(['A', 'B', 'C']).optional(),
  front_side: z.object({
    image_url: z.string().url().optional(),
    lamination: z.boolean().optional(),
    veneering: z.boolean().optional(),
    color: z.string().optional(),
    finish: z.string().optional(),
  }).optional(),
  back_side: z.object({
    image_url: z.string().url().optional(),
    lamination: z.boolean().optional(),
    veneering: z.boolean().optional(),
    color: z.string().optional(),
    finish: z.string().optional(),
  }).optional(),
});

// Base product schema
export const baseProductSchema = z.object({
  name: z.string().min(1, 'Product name is required'),
  sku: z.string().min(1, 'SKU is required'),
  cost_price: z.number().nonnegative('Cost price must be non-negative'),
  selling_price: z.number().nonnegative('Selling price must be non-negative'),
  current_stock: z.number().int().nonnegative('Current stock must be a non-negative integer'),
  image_url: z.string().url().optional().or(z.literal('')),
  product_type: z.enum(['hardware', 'wooden_sheet'], {
    required_error: 'Product type is required',
  }),
  company: z.string().optional(),
  category: z.string().optional(),
  warehouse: z.string().optional(),
  specifications: z.object({}).optional(), // Will be validated based on product type
});

// Schema for creating a new product
export const createProductSchema = baseProductSchema.extend({
  specifications: z.union([
    hardwareSpecsSchema,
    woodenSheetSpecsSchema,
  ]).optional(),
});

// Schema for updating a product
export const updateProductSchema = baseProductSchema.partial().extend({
  id: z.string().min(1, 'Product ID is required'),
  specifications: z.union([
    hardwareSpecsSchema,
    woodenSheetSpecsSchema,
  ]).optional(),
}).refine((data) => {
  // Additional validation based on product type
  if (data.product_type === 'wooden_sheet' && data.specifications) {
    const specs = data.specifications as any;
    // Validate wooden sheet specific requirements
    if (specs.dimensions?.thickness !== undefined && specs.dimensions.thickness <= 0) {
      return false;
    }
  }
  return true;
}, {
  message: 'Invalid specifications for the selected product type',
  path: ['specifications'],
});

// Type inference
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;