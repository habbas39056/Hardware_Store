-- Migration: Add split payment functionality to sales table
-- Description: Add fields to support multiple payment methods for a single sale
-- Date: 2026-01-25
-- Author: Claude Code

-- Add new columns for split payment functionality
ALTER TABLE sales ADD COLUMN IF NOT EXISTS cash_amount NUMERIC DEFAULT 0;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS bank_amount NUMERIC DEFAULT 0;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS payment_method TEXT DEFAULT 'full_cash'; -- 'full_cash', 'full_bank', 'split'

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_sales_cash_amount ON sales(cash_amount);
CREATE INDEX IF NOT EXISTS idx_sales_bank_amount ON sales(bank_amount);
CREATE INDEX IF NOT EXISTS idx_sales_payment_method ON sales(payment_method);

-- Update the receipt number generation function to handle the new fields properly
-- The trigger will automatically populate receipt numbers for all sales, including those with split payments

-- Add a view to easily query sales by payment method
CREATE OR REPLACE VIEW sales_payment_breakdown_view AS
SELECT
    s.id,
    s.receipt_number,
    s.total_amount,
    s.discount,
    s.final_amount,
    s.cash_amount,
    s.bank_amount,
    s.payment_method,
    s.is_credit_sale,
    s.credit_customer_name,
    s.credit_paid,
    s.credit_amount_paid,
    s.created_at,
    s.store_id,
    st.name as store_name,
    u.email as user_email,
    CASE
        WHEN s.final_amount = s.cash_amount THEN 'Cash Only'
        WHEN s.final_amount = s.bank_amount THEN 'Bank Only'
        ELSE 'Split Payment'
    END as payment_summary
FROM sales s
LEFT JOIN stores st ON s.store_id = st.id
LEFT JOIN auth.users u ON s.user_id = u.id;

-- Update existing sales to calculate cash and bank amounts based on payment method
-- For existing sales, assume they were full cash payments
UPDATE sales
SET cash_amount = final_amount,
    payment_method = 'full_cash'
WHERE cash_amount = 0 AND bank_amount = 0;

-- Create function to calculate remaining due amount for split payments
CREATE OR REPLACE FUNCTION calculate_due_amount(sale_id UUID)
RETURNS NUMERIC AS $$
DECLARE
    total_amount NUMERIC;
    paid_amount NUMERIC;
    due_amount NUMERIC;
BEGIN
    SELECT final_amount INTO total_amount FROM sales WHERE id = sale_id;
    SELECT (COALESCE(cash_amount, 0) + COALESCE(bank_amount, 0)) INTO paid_amount FROM sales WHERE id = sale_id;

    due_amount := total_amount - paid_amount;

    RETURN GREATEST(due_amount, 0);
END;
$$ LANGUAGE plpgsql;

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
VALUES ('032_add_split_payment_fields_to_sales', 'Added split payment functionality to sales table', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();