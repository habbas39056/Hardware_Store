-- Migration: Add bank details to sales table
-- Description: Add fields to store bank name and other banking details for sales
-- Date: 2026-01-26
-- Author: Claude Code

-- Add new columns for bank details
ALTER TABLE sales ADD COLUMN IF NOT EXISTS bank_name TEXT;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS bank_account_number TEXT;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS bank_reference_number TEXT;

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_sales_bank_name ON sales(bank_name);
CREATE INDEX IF NOT EXISTS idx_sales_bank_account_number ON sales(bank_account_number);

-- Update RLS policy for sales table to include the new fields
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

-- Update the receipt number generation function to handle the new fields properly
-- The trigger will automatically populate receipt numbers for all sales, including those with bank details

-- Add a view to easily query sales by bank details
CREATE OR REPLACE VIEW sales_with_bank_details_view AS
SELECT
    s.id,
    s.receipt_number,
    s.total_amount,
    s.discount,
    s.final_amount,
    s.payment_method,
    s.cash_amount,
    s.bank_amount,
    s.bank_name,
    s.bank_account_number,
    s.bank_reference_number,
    s.is_credit_sale,
    s.is_advance_sale,
    s.created_at,
    s.store_id,
    st.name as store_name,
    u.email as user_email
FROM sales s
LEFT JOIN stores st ON s.store_id = st.id
LEFT JOIN auth.users u ON s.user_id = u.id
WHERE s.payment_method IN ('full_bank', 'split')
AND (s.bank_name IS NOT NULL OR s.bank_amount > 0);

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
VALUES ('047_add_bank_details_to_sales', 'Added bank details fields to sales table', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();