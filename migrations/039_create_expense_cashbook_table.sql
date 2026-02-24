-- Migration: Create expense and cashbook table for manual expense tracking
-- Description: Adds functionality to track manual expenses and cashbook entries
-- Date: 2026-01-25
-- Author: Claude Code

-- Create ENUM type for expense categories
CREATE TYPE expense_category_enum AS ENUM (
    'petty_cash',
    'office_supplies',
    'utilities',
    'transportation',
    'meals',
    'maintenance',
    'marketing',
    'other'
);

-- Create ENUM type for payment methods in cashbook
CREATE TYPE cashbook_payment_method_enum AS ENUM ('cash', 'bank_transfer', 'cheque', 'credit_card', 'mobile_payment');

-- Create expense_cashbook table
CREATE TABLE expense_cashbook (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    expense_name TEXT NOT NULL,
    amount NUMERIC NOT NULL,
    category expense_category_enum NOT NULL,
    payment_method cashbook_payment_method_enum NOT NULL DEFAULT 'cash',
    date_spent DATE NOT NULL DEFAULT CURRENT_DATE,
    description TEXT,
    receipt_image_url TEXT, -- For storing images of receipts
    store_id UUID NOT NULL REFERENCES stores(id),
    created_by UUID NOT NULL REFERENCES profiles(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX idx_expense_cashbook_store_id ON expense_cashbook(store_id);
CREATE INDEX idx_expense_cashbook_created_by ON expense_cashbook(created_by);
CREATE INDEX idx_expense_cashbook_category ON expense_cashbook(category);
CREATE INDEX idx_expense_cashbook_payment_method ON expense_cashbook(payment_method);
CREATE INDEX idx_expense_cashbook_date_spent ON expense_cashbook(date_spent);
CREATE INDEX idx_expense_cashbook_created_at ON expense_cashbook(created_at);

-- Create a view for cashbook reconciliation showing all cash movements
CREATE OR REPLACE VIEW cashbook_reconciliation_view AS
SELECT
    ecb.id,
    ecb.expense_name,
    ecb.description,
    '-' || ecb.amount::TEXT as debit_amount, -- Expenses are debits
    NULL as credit_amount, -- Expenses don't add money to cashbook
    ecb.category,
    ecb.payment_method,
    ecb.date_spent,
    ecb.store_id,
    s.name as store_name,
    p.name as created_by_name,
    p.email as created_by_email,
    ecb.created_at,
    'expense' as transaction_type
FROM expense_cashbook ecb
JOIN stores s ON ecb.store_id = s.id
JOIN profiles p ON ecb.created_by = p.id

UNION ALL

-- Add cash received from sales that are paid in cash
SELECT
    s.id::TEXT as id,
    'Sale - ' || s.receipt_number as expense_name,
    'Cash sale: ' || s.receipt_number as description,
    NULL as debit_amount, -- Sales don't debit cashbook
    s.cash_amount::TEXT as credit_amount, -- Cash sales add money to cashbook
    'sales' as category,
    'cash' as payment_method,
    s.created_at::DATE as date_spent,
    s.store_id,
    st.name as store_name,
    p.name as created_by_name,
    u.email as created_by_email,
    s.created_at,
    'cash_sale' as transaction_type
FROM sales s
JOIN stores st ON s.store_id = st.id
JOIN profiles p ON s.user_id = p.id
JOIN auth.users u ON s.user_id = u.id
WHERE s.cash_amount > 0

ORDER BY date_spent DESC, created_at DESC;

-- Create a summary view for daily cashbook activity
CREATE OR REPLACE VIEW daily_cashbook_summary AS
SELECT
    date_spent,
    store_id,
    SUM(CASE WHEN transaction_type = 'cash_sale' THEN CAST(credit_amount AS NUMERIC) ELSE 0 END) as total_cash_in,
    SUM(CASE WHEN transaction_type = 'expense' THEN CAST(debit_amount AS NUMERIC) * -1 ELSE 0 END) as total_cash_out,
    SUM(
        CASE
            WHEN transaction_type = 'cash_sale' THEN CAST(credit_amount AS NUMERIC)
            WHEN transaction_type = 'expense' THEN CAST(debit_amount AS NUMERIC) * -1
            ELSE 0
        END
    ) as net_cash_flow
FROM cashbook_reconciliation_view
GROUP BY date_spent, store_id
ORDER BY date_spent DESC;

-- Create a function to calculate cash in hand balance
CREATE OR REPLACE FUNCTION get_cash_in_hand(store_id_param UUID, as_of_date DATE DEFAULT CURRENT_DATE)
RETURNS NUMERIC AS $$
DECLARE
    cash_balance NUMERIC := 0;
BEGIN
    -- Calculate cash balance by summing all cash inflows and outflows up to the specified date
    SELECT
        COALESCE(SUM(
            CASE
                WHEN transaction_type = 'cash_sale' THEN CAST(credit_amount AS NUMERIC)
                WHEN transaction_type = 'expense' THEN CAST(debit_amount AS NUMERIC) * -1
                ELSE 0
            END
        ), 0)
    INTO cash_balance
    FROM cashbook_reconciliation_view
    WHERE store_id = store_id_param
    AND date_spent <= as_of_date;

    RETURN cash_balance;
END;
$$ LANGUAGE plpgsql;

-- Enable Row Level Security on expense_cashbook table
ALTER TABLE expense_cashbook ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for expense_cashbook table
DO $$
BEGIN
    -- Admin full access policy
    DROP POLICY IF EXISTS "Allow admin full access to expense_cashbook" ON expense_cashbook;
    CREATE POLICY "Allow admin full access to expense_cashbook" ON expense_cashbook
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'admin'
        )
    );

    -- Store user access policy
    DROP POLICY IF EXISTS "Allow store users access to their store expense_cashbook" ON expense_cashbook;
    CREATE POLICY "Allow store users access to their store expense_cashbook" ON expense_cashbook
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.store_id = expense_cashbook.store_id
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
VALUES ('039_create_expense_cashbook_table', 'Created expense and cashbook table for manual expense tracking', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();