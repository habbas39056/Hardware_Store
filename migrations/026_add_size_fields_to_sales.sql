-- Migration: Add size fields to sales and sale_items tables
-- Description: Add fields to track size information for sheet and wood items in sales
-- Date: 2026-01-16
-- Author: Claude Code

-- Add columns to sales table for online sales
ALTER TABLE sales ADD COLUMN IF NOT EXISTS is_online_sale BOOLEAN DEFAULT FALSE;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS online_sale_image_url TEXT;

-- Add columns to sale_items table for size tracking
ALTER TABLE sale_items ADD COLUMN IF NOT EXISTS item_size TEXT;
ALTER TABLE sale_items ADD COLUMN IF NOT EXISTS item_length TEXT;
ALTER TABLE sale_items ADD COLUMN IF NOT EXISTS item_width TEXT;
ALTER TABLE sale_items ADD COLUMN IF NOT EXISTS item_thickness TEXT;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_sales_is_online ON sales(is_online_sale);
CREATE INDEX IF NOT EXISTS idx_sales_online_image ON sales(online_sale_image_url);
CREATE INDEX IF NOT EXISTS idx_sale_items_size ON sale_items(item_size);
CREATE INDEX IF NOT EXISTS idx_sale_items_dimensions ON sale_items(item_length, item_width, item_thickness);

-- Add comments for documentation
COMMENT ON COLUMN sales.is_online_sale IS 'Indicates if this sale was made online';
COMMENT ON COLUMN sales.online_sale_image_url IS 'Image URL for online sale proof';
COMMENT ON COLUMN sale_items.item_size IS 'General size information for the sold item';
COMMENT ON COLUMN sale_items.item_length IS 'Length dimension for wood/sheet items';
COMMENT ON COLUMN sale_items.item_width IS 'Width dimension for wood/sheet items';
COMMENT ON COLUMN sale_items.item_thickness IS 'Thickness dimension for wood/sheet items';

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
VALUES ('026_add_size_fields_to_sales', 'Added size fields to sales and sale_items tables', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();