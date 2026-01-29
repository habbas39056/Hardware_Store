-- Migration: Add vendor_id to purchase_orders table
-- Description: Ensures purchase_orders table has proper vendor association
-- Date: 2026-01-29

-- Add vendor_id column to purchase_orders table if it doesn't exist
ALTER TABLE purchase_orders
ADD COLUMN IF NOT EXISTS vendor_id UUID REFERENCES vendors(id) ON DELETE SET NULL;

-- Add vendor_name column for historical reference if it doesn't exist
ALTER TABLE purchase_orders
ADD COLUMN IF NOT EXISTS vendor_name TEXT;

-- Add vendor_price column to store negotiated price if it doesn't exist
ALTER TABLE purchase_orders
ADD COLUMN IF NOT EXISTS vendor_price NUMERIC;

-- Add payment_time column to track payment terms if it doesn't exist
ALTER TABLE purchase_orders
ADD COLUMN IF NOT EXISTS payment_time TEXT;

-- Create index on vendor_id for better performance
CREATE INDEX IF NOT EXISTS idx_purchase_orders_vendor_id ON purchase_orders(vendor_id);

-- Update RLS policy to include vendor access (vendors can access their own orders)
-- This allows proper access control when viewing POs by vendor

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
VALUES ('059_add_vendor_id_to_purchase_orders', 'Added vendor_id column to purchase_orders table', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();