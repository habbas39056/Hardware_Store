-- Migration: Add payment_time field to purchase_orders table
-- Description: Adds payment_time field to store payment terms for purchase orders
-- Date: 2026-01-25
-- Author: Claude Code

-- Add payment_time column to purchase_orders table if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'purchase_orders'
        AND column_name = 'payment_time'
    ) THEN
        ALTER TABLE purchase_orders ADD COLUMN payment_time TEXT;
    END IF;
END $$;

-- Add cash_amount, bank_amount, and payment_method fields to sales table if they don't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'sales'
        AND column_name = 'cash_amount'
    ) THEN
        ALTER TABLE sales ADD COLUMN cash_amount NUMERIC DEFAULT 0;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'sales'
        AND column_name = 'bank_amount'
    ) THEN
        ALTER TABLE sales ADD COLUMN bank_amount NUMERIC DEFAULT 0;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'sales'
        AND column_name = 'payment_method'
    ) THEN
        ALTER TABLE sales ADD COLUMN payment_method TEXT DEFAULT 'full_cash';
    END IF;
END $$;

-- Update RLS policy for sales table to include the new fields
-- We need to make sure the RLS policies still work with the new fields
DO $$
BEGIN
    -- Drop and recreate the sales RLS policy to ensure it includes new fields
    DROP POLICY IF EXISTS "Allow admin full access to sales" ON sales;
    CREATE POLICY "Allow admin full access to sales" ON sales
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'admin'
        )
    );

    DROP POLICY IF EXISTS "Allow store users access to their store sales" ON sales;
    CREATE POLICY "Allow store users access to their store sales" ON sales
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.store_id = sales.store_id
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
VALUES ('043_add_payment_fields_to_sales_and_pos', 'Added payment_time to POs and payment fields to sales', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();