// Type definitions for Supabase database entities

export interface Store {
  id: string;
  name: string;
  location?: string;
  created_at: string;
}

export interface Profile {
  id: string;
  email: string;
  role: "admin" | "store_user";
  store_id: string;
  full_name: string;
}

export interface Product {
  id: string;
  store_id: string;
  name: string;
  sku?: string;
  cost_price?: number;
  selling_price?: number;
  current_stock?: number;
  image_url?: string;
  product_type?: "hardware" | "wooden_sheet";
  company?: string;
  category?: string;
  warehouse?: string;
  specifications?: {
    // For hardware items
    units?: {
      primary_unit?: string;
      bulk_unit?: string;
      ratio?: number;
    };
    // For wooden sheets
    dimensions?: {
      thickness?: number;
      size?: string;
    };
    grading?: "A" | "B" | "C";
    front_side?: {
      image_url?: string;
      lamination?: boolean;
      veneering?: boolean;
      color?: string;
      finish?: string;
    };
    back_side?: {
      image_url?: string;
      lamination?: boolean;
      veneering?: boolean;
      color?: string;
      finish?: string;
    };
  };
  created_at: string;
}

export interface Customer {
  id: string;
  store_id: string;
  name: string;
  phone?: string;
  total_credit_due?: number;
  created_at: string;
}

export interface PurchaseOrder {
  id: string;
  store_id: string;
  created_by?: string;
  status:
    | "pending"
    | "admin_reviewed"
    | "store_accepted"
    | "shipped"
    | "partial_received"
    | "completed";
  admin_note?: string;
  created_at: string;
  updated_at: string;
}

export interface PurchaseOrderItem {
  id: string;
  po_id?: string;
  product_id?: string;
  product_name: string;
  requested_qty: number;
  approved_qty?: number;
  received_qty?: number;
}

export interface GRN {
  id: string;
  po_id?: string;
  store_id?: string;
  received_by?: string;
  image_url?: string;
  uploaded_at: string;
}

export interface Sale {
  id: string;
  store_id: string;
  user_id?: string;
  customer_id?: string;
  total_amount: number;
  amount_paid?: number;
  payment_type?: string;
  created_at: string;
  discount?: number;
  final_amount?: number;
  is_credit_sale?: boolean;
  credit_customer_name?: string;
  credit_paid?: boolean;
  credit_amount_paid?: number;
  is_admin_sale?: boolean;
  receipt_number?: string;
}

export interface SaleItem {
  id: string;
  sale_id?: string;
  product_id?: string;
  quantity: number;
  unit_price: number;
}

// Input types for product operations
export interface CreateProductInput {
  name: string;
  sku: string;
  cost_price: number;
  selling_price: number;
  current_stock: number;
  image_url?: string;
  product_type: 'hardware' | 'wooden_sheet';
  company?: string;
  category?: string;
  warehouse?: string;
  specifications?: {
    units?: {
      primary_unit?: string;
      bulk_unit?: string;
      ratio?: number;
    };
    dimensions?: {
      thickness?: number;
      size?: string;
    };
    grading?: "A" | "B" | "C";
    front_side?: {
      image_url?: string;
      lamination?: boolean;
      veneering?: boolean;
      color?: string;
      finish?: string;
    };
    back_side?: {
      image_url?: string;
      lamination?: boolean;
      veneering?: boolean;
      color?: string;
      finish?: string;
    };
  };
}

export interface UpdateProductInput {
  name?: string;
  sku?: string;
  cost_price?: number;
  selling_price?: number;
  current_stock?: number;
  image_url?: string;
  product_type?: 'hardware' | 'wooden_sheet';
  company?: string;
  category?: string;
  warehouse?: string;
  specifications?: {
    units?: {
      primary_unit?: string;
      bulk_unit?: string;
      ratio?: number;
    };
    dimensions?: {
      thickness?: number;
      size?: string;
    };
    grading?: "A" | "B" | "C";
    front_side?: {
      image_url?: string;
      lamination?: boolean;
      veneering?: boolean;
      color?: string;
      finish?: string;
    };
    back_side?: {
      image_url?: string;
      lamination?: boolean;
      veneering?: boolean;
      color?: string;
      finish?: string;
    };
  };
}

// Response type for all server actions
export interface ServerActionResponse {
  success: boolean;
  message?: string;
  error?: any;
  saleId?: string; // For processSale action
}
