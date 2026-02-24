-- Migration: Add 'sheet' value to product_type_enum
-- Description: Extend the product type enum to include 'sheet' type
-- Date: 2026-01-10
-- Author: Claude Code

-- This migration adds 'sheet' value to the existing product_type_enum
-- Application-level validation will enforce the business rules

-- Add comments to explain the purpose of this migration
COMMENT ON TABLE products IS 'Inventory items supporting hardware, sheet, and wooden_sheet types';

-- Add 'sheet' value to the existing product_type_enum if it doesn't exist
DO $$
BEGIN
  -- Check if 'sheet' value already exists in the enum
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum
    WHERE enumlabel = 'sheet'
    AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'product_type_enum')
  ) THEN
    -- Add 'sheet' to the enum type
    ALTER TYPE product_type_enum ADD VALUE 'sheet';
  END IF;
END $$;

-- Add indexes for better performance on product_type and key fields
CREATE INDEX IF NOT EXISTS idx_products_product_type ON products(product_type);
CREATE INDEX IF NOT EXISTS idx_products_store_id_type ON products(store_id, product_type);

-- Add indexes for improved query performance on commonly filtered fields
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
CREATE INDEX IF NOT EXISTS idx_products_company ON products(company);
CREATE INDEX IF NOT EXISTS idx_products_warehouse ON products(warehouse);

-- Add comments to document the purpose of important columns
COMMENT ON COLUMN products.image_url IS 'Main product image URL (used primarily for hardware items)';
COMMENT ON COLUMN products.specifications IS 'JSONB field containing product-specific attributes like units for hardware or finish options for sheets';

-- Log the migration completion
DO $$
BEGIN
  -- Create schema_migrations table if it doesn't exist
  CREATE TABLE IF NOT EXISTS schema_migrations (
    version VARCHAR(255) PRIMARY KEY,
    description TEXT,
    applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
EXCEPTION
  WHEN duplicate_table THEN
    -- Table already exists, do nothing
    NULL;
END $$;

INSERT INTO schema_migrations (version, description, applied_at)
VALUES ('018_add_sheet_enum_value', 'Added sheet enum value to product_type_enum', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();