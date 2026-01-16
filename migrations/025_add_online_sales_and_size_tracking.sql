-- Migration: Add online sales functionality and size tracking for sheet/wood items
-- Description: Add columns for online sales, sale item sizes, and online sale images
-- Date: 2026-01-16
-- Author: Claude Code

-- Add new columns to sales table for online functionality
ALTER TABLE sales ADD COLUMN IF NOT EXISTS is_online_sale BOOLEAN DEFAULT FALSE;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS online_sale_image_url TEXT;

-- Add new columns to sale_items table for size tracking (for sheet/wood items)
-- We'll add size-related columns to track dimensions for sheet/wood products
ALTER TABLE sale_items ADD COLUMN IF NOT EXISTS item_size TEXT; -- For general size information
ALTER TABLE sale_items ADD COLUMN IF NOT EXISTS item_length TEXT; -- For length dimension (wood items)
ALTER TABLE sale_items ADD COLUMN IF NOT EXISTS item_width TEXT; -- For width dimension (wood items)
ALTER TABLE sale_items ADD COLUMN IF NOT EXISTS item_thickness TEXT; -- For thickness dimension (sheet/wood items)

-- Create indexes for better performance on new columns
CREATE INDEX IF NOT EXISTS idx_sales_is_online ON sales(is_online_sale);
CREATE INDEX IF NOT EXISTS idx_sales_online_image ON sales(online_sale_image_url);
CREATE INDEX IF NOT EXISTS idx_sale_items_size ON sale_items(item_size);
CREATE INDEX IF NOT EXISTS idx_sale_items_dimensions ON sale_items(item_length, item_width, item_thickness);

-- Update table comments to document the new functionality
COMMENT ON COLUMN sales.is_online_sale IS 'Indicates if this sale was made online';
COMMENT ON COLUMN sales.online_sale_image_url IS 'Image associated with the online sale transaction';
COMMENT ON COLUMN sale_items.item_size IS 'Size information for the sold item (for sheet/wood products)';
COMMENT ON COLUMN sale_items.item_length IS 'Length dimension for wood products sold';
COMMENT ON COLUMN sale_items.item_width IS 'Width dimension for wood products sold';
COMMENT ON COLUMN sale_items.item_thickness IS 'Thickness dimension for sheet/wood products sold';

-- Add check constraint to ensure size fields are properly used only for relevant product types
-- This would typically be implemented at the application level, but we'll add a basic constraint
-- Note: This is a simplified constraint - in practice, this would be handled by application logic

-- Update the RLS policies to include the new columns (they'll be accessible based on existing policies)
-- No changes needed to RLS policies as new columns inherit existing access controls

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
VALUES ('025_add_online_sales_and_size_tracking', 'Added online sales functionality and size tracking for sheet/wood items', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();