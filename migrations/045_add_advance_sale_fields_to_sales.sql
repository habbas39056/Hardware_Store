-- Migration: Add advance sale functionality to sales table
-- Description: Add fields to support advance sales for out-of-stock items
-- Date: 2026-01-26
-- Author: Claude Code

-- Add new columns for advance sale functionality
ALTER TABLE sales ADD COLUMN IF NOT EXISTS is_advance_sale BOOLEAN DEFAULT FALSE;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS expected_delivery_date TIMESTAMPTZ;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS advance_remaining_balance NUMERIC DEFAULT 0;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS advance_completed BOOLEAN DEFAULT FALSE;

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_sales_is_advance ON sales(is_advance_sale);
CREATE INDEX IF NOT EXISTS idx_sales_expected_delivery_date ON sales(expected_delivery_date);
CREATE INDEX IF NOT EXISTS idx_sales_advance_completed ON sales(advance_completed);

-- Update the receipt number generation function to handle the new fields properly
-- The trigger will automatically populate receipt numbers for all sales, including advance sales

-- Add a view to easily query advance sales
CREATE OR REPLACE VIEW advance_sales_view AS
SELECT
    s.id,
    s.receipt_number,
    s.total_amount,
    s.discount,
    s.final_amount,
    s.advance_remaining_balance,
    s.expected_delivery_date,
    s.advance_completed,
    s.is_advance_sale,
    s.customer_name,
    s.created_at,
    s.store_id,
    st.name as store_name,
    u.email as user_email
FROM sales s
LEFT JOIN stores st ON s.store_id = st.id
LEFT JOIN auth.users u ON s.user_id = u.id
WHERE s.is_advance_sale = TRUE;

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
VALUES ('045_add_advance_sale_fields_to_sales', 'Added advance sale functionality to sales table', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();