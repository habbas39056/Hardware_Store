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
  role: "admin" | "store_user" | "cashier" | "warehouse";
  store_id: string;
  full_name: string;
  warehouse_id?: string; // For warehouse users to link to a specific warehouse/store
  warehouse_capacity?: number; // Storage capacity in units for warehouse users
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
  product_type?: "hardware" | "sheet" | "wooden_sheet" | "pvc" | "wood";
  company?: string;
  category?: string;
  company_code?: string;
  code?: string;
  warehouse?: string;
  specifications?: {
    // For hardware items
  units?: {
    primary_unit?: string;
    secondary_unit?: string;
    conversion_rate?: number;
    opening_stock_primary?: number;
    opening_stock_secondary?: number;
    total_pieces?: number;
    // Legacy fields
    cartons?: number;
    pieces_per_carton?: number;
  };
    // For sheet items
    finish_type?: string;
    color?: string;
    lamination?: string;
    front_texture?: string;
    back_texture?: string;
    // For wooden sheet items
    front_image_url?: string;
    back_image_url?: string;
    // For sheet items (legacy)
    shiny_finish_image_url?: string;
    textured_finish_image_url?: string;
    image_url?: string;
    dimensions?: {
      size?: string;
      thickness?: number;
    };
    grading?: string;
  };
  created_at: string;
}

export interface Customer {
  id: string;
  store_id: string;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  total_spent?: number;
  total_credit_due?: number;
  opening_balance?: number;
  credit_limit?: number;
  credit_taken?: number;
  credit_available?: number;
  created_at: string;
}

export interface PurchaseOrder {
  id: string;
  po_number?: string;  // Human-readable PO number in format like "1[16/01/2026]"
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
  vendor_name?: string;
  vendor_price?: number;
  payment_type?: string;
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
  received_qty: number;
  vendor_price?: number;
}

export interface GRN {
  id: string;
  po_id: string;
  store_id: string;
  rp_number: string;
  received_at: string;  // Changed from received_date to match your schema
  received_date?: string;  // Optional alias for compatibility
  driver_name?: string;
  vehicle_number?: string;
  notes?: string;
  received_by?: string;
  status: "pending" | "received" | "partial" | "completed";
  driver_image_url?: string;  // Direct image URL in grns table
  vehicle_image_url?: string;  // Direct image URL in grns table
  created_at: string;
  updated_at: string;
}

// GRNImage interface removed as your schema stores image URLs directly in the grns table
// driver_image_url and vehicle_image_url are now part of the GRN interface

export interface GRNItem {
  id: string;
  grn_id: string;
  po_item_id?: string;
  product_id: string;
  product_name: string;
  ordered_qty: number;
  received_qty: number;
  is_extra: boolean;
  is_split: boolean;
  split_locations: any; // JSONB field containing warehouse splits
  notes?: string;
  created_at: string;
  updated_at: string;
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
  cashier_approved?: boolean;
  warehouse_approved?: boolean;
  sale_status?: 'pending' | 'cashier_pending' | 'warehouse_pending' | 'processing' | 'completed' | 'cancelled';
  is_advance_sale?: boolean;
  expected_delivery_date?: string | null;
  advance_remaining_balance?: number;
  advance_completed?: boolean;
  advance_completed_at?: string | null;
  cash_amount?: number;
  bank_amount?: number;
  bank_name?: string;
  bank_account_number?: string;
  bank_reference_number?: string;
}

export interface SaleItem {
  id: string;
  sale_id?: string;
  product_id?: string;
  quantity: number;
  unit_price: number;
}

export interface SaleApproval {
  id: string;
  sale_id: string;
  approver_type: 'cashier' | 'warehouse';
  approver_id: string;
  approval_status: 'pending' | 'approved' | 'rejected';
  approval_notes?: string;
  approved_at?: string;
  created_at: string;
  updated_at: string;
}

// Input types for product operations
export interface CreateProductInput {
  name: string;
  sku: string;
  cost_price: number;
  selling_price: number;
  current_stock: number;
  image_url?: string;
  product_type: 'hardware' | 'sheet' | 'wooden_sheet' | 'pvc' | 'wood';
  company?: string;
  category?: string;
  warehouse?: string;
  specifications?: {
    units?: {
      cartons?: number;
      pieces_per_carton?: number;
      total_pieces?: number;
    };
    finish_type?: string;
    color?: string;
    lamination?: string;
    front_texture?: string;
    back_texture?: string;
    front_image_url?: string;
    back_image_url?: string;
    shiny_finish_image_url?: string;
    textured_finish_image_url?: string;
    image_url?: string;
    dimensions?: {
      size?: string;
      thickness?: number;
    };
    grading?: string;
  };
}

export interface UpdateProductInput {
  name?: string;
  sku?: string;
  cost_price?: number;
  selling_price?: number;
  current_stock?: number;
  image_url?: string;
  product_type?: 'hardware' | 'sheet' | 'wooden_sheet' | 'pvc' | 'wood';
  company?: string;
  category?: string;
  warehouse?: string;
  specifications?: {
    units?: {
      cartons?: number;
      pieces_per_carton?: number;
      total_pieces?: number;
    };
    finish_type?: string;
    color?: string;
    lamination?: string;
    front_texture?: string;
    back_texture?: string;
    front_image_url?: string;
    back_image_url?: string;
    shiny_finish_image_url?: string;
    textured_finish_image_url?: string;
    image_url?: string;
    dimensions?: {
      size?: string;
      thickness?: number;
    };
    grading?: string;
  };
}

// Response type for all server actions
export interface Notification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  message: string;
  read: boolean;
  metadata?: any;
  created_at: string;
  updated_at: string;
}

export interface Vendor {
  id: string;
  store_id: string;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  balance?: number;
  total_paid?: number;
  total_received?: number;
  created_at: string;
  updated_at: string;
}

export interface VendorPayment {
  id: string;
  vendor_id: string;
  store_id: string;
  amount: number;
  payment_type?: string;
  description?: string;
  payment_date: string;
  created_at: string;
  updated_at: string;
}

export interface WarehouseInventoryItem {
  warehouse_id: string;
  product_id: string;
  qty: number;
  extra_qty: number;
  item_type?: string;
  created_at: string;
  updated_at: string;
}

export interface ServerActionResponse {
  success: boolean;
  message?: string;
  error?: any;
  saleId?: string; // For processSale action
}
