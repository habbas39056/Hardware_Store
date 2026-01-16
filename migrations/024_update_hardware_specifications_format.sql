-- Migration: Update hardware/PVC specifications format
-- Description: Document and support the new 5-carton system for hardware and PVC items
-- Date: 2026-01-16
-- Author: Claude Code

-- This migration updates the documentation and structure for hardware/PVC specifications
-- to support individual carton tracking (carton 1-5 with separate piece counts)

-- Update table comment to document the new format
COMMENT ON TABLE products IS 'Inventory items supporting hardware, sheet, wooden_sheet, pvc, and wood types with flexible specifications';

-- Add/update column comments to document the new specifications format
COMMENT ON COLUMN products.specifications IS 'JSONB field containing product-specific attributes. For hardware/PVC: carton_1_pieces through carton_5_pieces (new format) or cartons/pieces_per_carton (legacy format). For sheets/wood: finish options and dimensions';

-- Create a function to migrate old format to new format (for existing records)
-- This function can be called manually if needed to convert existing records
CREATE OR REPLACE FUNCTION migrate_hardware_to_new_carton_format(p_product_id UUID)
RETURNS VOID
LANGUAGE plpgsql
AS $$
BEGIN
  -- Update specifications to new format if old format exists
  UPDATE products
  SET specifications = jsonb_set(
    COALESCE(specifications, '{}'::jsonb),
    '{units}',
    CASE
      WHEN specifications->'units'->>'cartons' IS NOT NULL AND specifications->'units'->>'pieces_per_carton' IS NOT NULL THEN
        jsonb_build_object(
          'primary_unit', specifications->'units'->>'primary_unit',
          'bulk_unit', specifications->'units'->>'bulk_unit',
          'ratio', specifications->'units'->'ratio',
          'carton_1_pieces',
            (GREATEST((specifications->'units'->>'cartons')::INTEGER, 1) * (specifications->'units'->>'pieces_per_carton')::INTEGER),
          'carton_2_pieces', 0,
          'carton_3_pieces', 0,
          'carton_4_pieces', 0,
          'carton_5_pieces', 0,
          'total_pieces',
            (GREATEST((specifications->'units'->>'cartons')::INTEGER, 1) * (specifications->'units'->>'pieces_per_carton')::INTEGER)
        )
      ELSE specifications->'units'
    END
  )
  WHERE id = p_product_id
    AND product_type IN ('hardware', 'pvc')
    AND specifications->'units'->>'cartons' IS NOT NULL;
END;
$$;

-- Create a function to calculate total pieces from new format
CREATE OR REPLACE FUNCTION calculate_total_pieces_from_cartons(specs JSONB)
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
  total_pieces INTEGER := 0;
BEGIN
  -- Check if using new format
  IF specs->'units'->>'carton_1_pieces' IS NOT NULL THEN
    total_pieces := COALESCE((specs->'units'->>'carton_1_pieces')::INTEGER, 0) +
                   COALESCE((specs->'units'->>'carton_2_pieces')::INTEGER, 0) +
                   COALESCE((specs->'units'->>'carton_3_pieces')::INTEGER, 0) +
                   COALESCE((specs->'units'->>'carton_4_pieces')::INTEGER, 0) +
                   COALESCE((specs->'units'->>'carton_5_pieces')::INTEGER, 0);
  -- Fallback to old format
  ELSIF specs->'units'->>'cartons' IS NOT NULL AND specs->'units'->>'pieces_per_carton' IS NOT NULL THEN
    total_pieces := COALESCE((specs->'units'->>'cartons')::INTEGER, 0) *
                   COALESCE((specs->'units'->>'pieces_per_carton')::INTEGER, 0);
  END IF;

  RETURN total_pieces;
END;
$$;

-- Add indexes for improved query performance on commonly filtered fields
CREATE INDEX IF NOT EXISTS idx_products_product_type ON products(product_type);
CREATE INDEX IF NOT EXISTS idx_products_store_id_type ON products(store_id, product_type);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
CREATE INDEX IF NOT EXISTS idx_products_company ON products(company);
CREATE INDEX IF NOT EXISTS idx_products_warehouse ON products(warehouse);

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
VALUES ('024_update_hardware_specifications_format', 'Updated hardware/PVC specifications format to support 5 individual cartons', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();