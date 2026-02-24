-- Migration: Add vendor_price column to purchase_order_items table
-- Description: Add individual vendor price field for each product in a purchase order
-- Date: 2026-02-07
-- Author: Assistant

-- Add vendor_price column to purchase_order_items table
ALTER TABLE purchase_order_items
ADD COLUMN IF NOT EXISTS vendor_price NUMERIC;

-- Add comment to document the new column
COMMENT ON COLUMN purchase_order_items.vendor_price IS 'Individual vendor price for this specific product item in the purchase order';

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_purchase_order_items_vendor_price ON purchase_order_items(vendor_price);

-- Update RLS policies if needed (they should inherit from the parent table policies)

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
VALUES ('069_add_vendor_price_to_po_items', 'Added vendor_price column to purchase_order_items table', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();