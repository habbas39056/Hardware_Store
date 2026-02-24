-- Migration: Enhance item type management for hardware store inventory
-- Description: Add constraints and structure to support hardware and sheet item types
-- Date: 2026-01-10
-- Author: Claude Code

-- This migration enhances the existing products table to properly support
-- the new hardware and sheet item types while preserving all existing data

-- Add comments to explain the purpose of this migration
COMMENT ON TABLE products IS 'Inventory items supporting both hardware and sheet types with specific validation rules';

-- Add constraint to ensure product_type is either 'hardware', 'sheet', or NULL (for legacy items)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'products_product_type_check'
  ) THEN
    ALTER TABLE products ADD CONSTRAINT products_product_type_check
    CHECK (product_type IN ('hardware', 'sheet', 'wooden_sheet'));
  END IF;
END $$;

-- Ensure hardware items have proper carton constraints in specifications
-- We'll add a check to ensure if product_type is 'hardware', then specifications contain proper carton data
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'products_hardware_spec_check'
  ) THEN
    ALTER TABLE products ADD CONSTRAINT products_hardware_spec_check
    CHECK (
      (product_type != 'hardware') OR
      (product_type = 'hardware' AND (
        specifications IS NULL OR
        specifications->>'cartons' IS NOT NULL
      ))
    );
  END IF;
END $$;

-- Ensure sheet items have proper finish image constraints in specifications
-- We'll add a check to ensure if product_type is 'sheet', then specifications contain proper finish images
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'products_sheet_spec_check'
  ) THEN
    ALTER TABLE products ADD CONSTRAINT products_sheet_spec_check
    CHECK (
      (product_type != 'sheet') OR
      (product_type = 'sheet' AND (
        specifications IS NULL OR
        (specifications->'shiny_finish_image_url' IS NOT NULL AND
         specifications->'textured_finish_image_url' IS NOT NULL)
      ))
    );
  END IF;
END $$;

-- Add indexes for better performance on product_type and key fields
CREATE INDEX IF NOT EXISTS idx_products_product_type ON products(product_type);
CREATE INDEX IF NOT EXISTS idx_products_store_id_type ON products(store_id, product_type);

-- Update existing wooden_sheet items to sheet type if needed (optional conversion)
-- This is commented out to preserve existing data as requested in the requirements
/*
UPDATE products
SET product_type = 'sheet'
WHERE product_type = 'wooden_sheet';
*/

-- Log the migration completion
INSERT INTO schema_migrations (version, description, applied_at)
VALUES ('001_item_type_enhancements', 'Enhanced item type management for hardware store inventory', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();