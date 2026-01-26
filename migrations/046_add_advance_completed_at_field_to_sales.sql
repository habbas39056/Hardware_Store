-- Migration: Add advance_completed_at field to sales table
-- Description: Add timestamp field to track when advance sales were completed
-- Date: 2026-01-26
-- Author: Claude Code

-- Add advance_completed_at column to sales table if it doesn't exist
ALTER TABLE sales ADD COLUMN IF NOT EXISTS advance_completed_at TIMESTAMPTZ;

-- Add index for performance
CREATE INDEX IF NOT EXISTS idx_sales_advance_completed_at ON sales(advance_completed_at);

-- Update the advance_sales_view to include the new field
DROP VIEW IF EXISTS advance_sales_view;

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
    s.advance_completed_at,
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
VALUES ('046_add_advance_completed_at_field_to_sales', 'Added advance_completed_at field to sales table', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();