-- Migration: Add vendor fields to purchase_orders table
-- Description: Add vendor_name, vendor_price, and payment_type columns to purchase_orders table for admin approval process
-- Date: 2026-01-20
-- Author: Claude Code

-- Add the new columns to purchase_orders table
ALTER TABLE purchase_orders
ADD COLUMN IF NOT EXISTS vendor_name TEXT,
ADD COLUMN IF NOT EXISTS vendor_price NUMERIC,
ADD COLUMN IF NOT EXISTS payment_type TEXT;

-- Add RLS policies for the new columns if they don't exist
-- The new columns will inherit the same access controls as the rest of the purchase_orders table
-- since they're part of the same record and subject to the same row-level security policies

-- Update the purchase_orders RLS policies to include the new columns
DO $$
BEGIN
    -- Admin full access policy - already exists, but ensure it covers new columns
    DROP POLICY IF EXISTS "Allow admin full access to purchase_orders" ON purchase_orders;
    CREATE POLICY "Allow admin full access to purchase_orders" ON purchase_orders
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'admin'
        )
    );

    -- Store user access policy - already exists, but ensure it covers new columns
    DROP POLICY IF EXISTS "Allow store users access to their store purchase_orders" ON purchase_orders;
    CREATE POLICY "Allow store users access to their store purchase_orders" ON purchase_orders
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.store_id = purchase_orders.store_id
            AND COALESCE(profiles.role, 'store_user') != 'admin'
        )
    );
END $$;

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
VALUES ('030_add_vendor_fields_to_purchase_orders', 'Added vendor fields to purchase_orders table for admin approval process', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();