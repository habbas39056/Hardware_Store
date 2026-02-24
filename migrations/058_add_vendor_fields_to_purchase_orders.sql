-- Migration: Add vendor fields to purchase_orders table
-- Description: Enables linking purchase orders to vendors
-- Date: 2026-01-29

-- Add vendor_id column to link to vendors table
ALTER TABLE purchase_orders ADD COLUMN IF NOT EXISTS vendor_id UUID REFERENCES vendors(id) ON DELETE SET NULL;

-- Add vendor_name column to store vendor name for historical reference
ALTER TABLE purchase_orders ADD COLUMN IF NOT EXISTS vendor_name TEXT;

-- Add vendor_price column to store negotiated price with vendor
ALTER TABLE purchase_orders ADD COLUMN IF NOT EXISTS vendor_price NUMERIC;

-- Add payment_time column to track payment terms
ALTER TABLE purchase_orders ADD COLUMN IF NOT EXISTS payment_time TEXT;

-- Create index for better performance on vendor_id
CREATE INDEX IF NOT EXISTS idx_purchase_orders_vendor_id ON purchase_orders(vendor_id);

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
VALUES ('058_add_vendor_fields_to_purchase_orders', 'Added vendor fields to purchase_orders table', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();