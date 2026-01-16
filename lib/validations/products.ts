import { z } from 'zod';

// Validation schema for hardware items (supporting both old and new formats)
const hardwareSpecsSchema = z.object({
  units: z.object({
    primary_unit: z.string().optional().default('pcs'),
    bulk_unit: z.string().optional(),
    ratio: z.number().optional(),
    // Old format (deprecated but maintained for backward compatibility)
    cartons: z.number().optional(),
    pieces_per_carton: z.number().optional(),
    // New format
    carton_1_pieces: z.number().min(0).optional().default(0),
    carton_2_pieces: z.number().min(0).optional().default(0),
    carton_3_pieces: z.number().min(0).optional().default(0),
    carton_4_pieces: z.number().min(0).optional().default(0),
    carton_5_pieces: z.number().min(0).optional().default(0),
  }).optional(),
});

// Validation schema for pvc items (same as hardware)
const pvcSpecsSchema = z.object({
  units: z.object({
    primary_unit: z.string().optional().default('pcs'),
    bulk_unit: z.string().optional(),
    ratio: z.number().optional(),
    // Old format (deprecated but maintained for backward compatibility)
    cartons: z.number().optional(),
    pieces_per_carton: z.number().optional(),
    // New format
    carton_1_pieces: z.number().min(0).optional().default(0),
    carton_2_pieces: z.number().min(0).optional().default(0),
    carton_3_pieces: z.number().min(0).optional().default(0),
    carton_4_pieces: z.number().min(0).optional().default(0),
    carton_5_pieces: z.number().min(0).optional().default(0),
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

// Validation schema for wood items (similar to wooden sheet but with additional size option)
const woodSpecsSchema = z.object({
  dimensions: z.object({
    thickness: z.number().positive('Thickness must be a positive number'),
    size: z.string().optional(),
    length: z.string().optional(),  // Additional size option for wood
    width: z.string().optional(),   // Additional size option for wood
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
  product_type: z.enum(['hardware', 'sheet', 'wooden_sheet', 'pvc', 'wood']).describe('Product type is required'),
  company: z.string().optional(),
  category: z.string().optional(),
  warehouse: z.string().optional(),
  specifications: z.object({}).optional(), // Will be validated based on product type
});

// Schema for creating a new product
export const createProductSchema = baseProductSchema.extend({
  specifications: z.union([
    hardwareSpecsSchema,
    pvcSpecsSchema,
    woodenSheetSpecsSchema,
    woodSpecsSchema,
  ]).optional(),
}).refine((data) => {
  // Calculate total pieces for hardware and pvc items
  if ((data.product_type === 'hardware' || data.product_type === 'pvc') && data.specifications) {
    const specs = data.specifications as any;
    if (specs.units) {
      // Handle both old and new formats
      let totalPieces = 0;

      // Check if using new format
      if (specs.units.carton_1_pieces !== undefined) {
        totalPieces = (specs.units.carton_1_pieces || 0) +
                     (specs.units.carton_2_pieces || 0) +
                     (specs.units.carton_3_pieces || 0) +
                     (specs.units.carton_4_pieces || 0) +
                     (specs.units.carton_5_pieces || 0);
      }
      // Fallback to old format
      else if (specs.units.cartons !== undefined && specs.units.pieces_per_carton !== undefined) {
        totalPieces = (specs.units.cartons || 0) * (specs.units.pieces_per_carton || 0);
      }
      // If neither format is complete, calculate based on available data
      else {
        totalPieces = (specs.units.carton_1_pieces || 0) +
                     (specs.units.carton_2_pieces || 0) +
                     (specs.units.carton_3_pieces || 0) +
                     (specs.units.carton_4_pieces || 0) +
                     (specs.units.carton_5_pieces || 0);
      }

      // Compare calculated total with current_stock
      return Math.abs(totalPieces - (data.current_stock || 0)) < 0.001;
    }
  }
  return true;
}, {
  message: 'Current stock must equal the sum of all carton pieces for hardware/PVC items',
  path: ['current_stock'],
});

// Schema for updating a product
export const updateProductSchema = baseProductSchema.partial().extend({
  id: z.string().min(1, 'Product ID is required'),
  specifications: z.union([
    hardwareSpecsSchema,
    pvcSpecsSchema,
    woodenSheetSpecsSchema,
    woodSpecsSchema,
  ]).optional(),
}).refine((data) => {
  // Additional validation based on product type
  if ((data.product_type === 'wooden_sheet' || data.product_type === 'wood') && data.specifications) {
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
}).refine((data) => {
  // Calculate total pieces for hardware and pvc items
  if ((data.product_type === 'hardware' || data.product_type === 'pvc') && data.specifications) {
    const specs = data.specifications as any;
    if (specs.units) {
      // Handle both old and new formats
      let totalPieces = 0;

      // Check if using new format
      if (specs.units.carton_1_pieces !== undefined) {
        totalPieces = (specs.units.carton_1_pieces || 0) +
                     (specs.units.carton_2_pieces || 0) +
                     (specs.units.carton_3_pieces || 0) +
                     (specs.units.carton_4_pieces || 0) +
                     (specs.units.carton_5_pieces || 0);
      }
      // Fallback to old format
      else if (specs.units.cartons !== undefined && specs.units.pieces_per_carton !== undefined) {
        totalPieces = (specs.units.cartons || 0) * (specs.units.pieces_per_carton || 0);
      }
      // If neither format is complete, calculate based on available data
      else {
        totalPieces = (specs.units.carton_1_pieces || 0) +
                     (specs.units.carton_2_pieces || 0) +
                     (specs.units.carton_3_pieces || 0) +
                     (specs.units.carton_4_pieces || 0) +
                     (specs.units.carton_5_pieces || 0);
      }

      // Compare calculated total with current_stock
      return Math.abs(totalPieces - (data.current_stock || 0)) < 0.001;
    }
  }
  return true;
}, {
  message: 'Current stock must equal the sum of all carton pieces for hardware/PVC items',
  path: ['current_stock'],
});

// Type inference
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;