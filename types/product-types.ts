// Product types and interfaces for the store

export interface Product {
  id: string;
  name: string;
  sku?: string;
  cost_price?: number;
  selling_price: number;
  current_stock: number;
  image_url?: string;
  product_type: string; // "hardware", "sheet", "wood", "pvc", etc.
  company?: string;
  category?: string;
  company_code?: string;
  code?: string;
  warehouse?: string;
  specifications?: any;
  created_at: string;
  store_id: string;
}

export interface CartItem {
  product: Product;
  qty: number;
  size?: string;
  length?: string;
  width?: string;
  thickness?: string;
  customPrice?: number;
}

// Product type constants
export const PRODUCT_TYPES = {
  HARDWARE: "hardware",
  SHEET: "sheet",
  WOOD: "wood",
  PVC: "pvc"
} as const;

// Product types that require size input
export const SIZE_REQUIRED_PRODUCT_TYPES = [
  PRODUCT_TYPES.SHEET,
  PRODUCT_TYPES.WOOD
];

// Function to check if a product type requires size input
export function requiresSizeInput(productType: string): boolean {
  return SIZE_REQUIRED_PRODUCT_TYPES.some(type =>
    type.toLowerCase() === productType.toLowerCase()
  );
}