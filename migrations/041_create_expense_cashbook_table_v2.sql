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
CREATE TYPE payment_method_enum AS ENUM ('cash', 'bank_transfer', 'cheque', 'credit_card', 'mobile_payment');

-- Create expense_cashbook table
CREATE TABLE expense_cashbook (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    expense_name TEXT NOT NULL,
    amount NUMERIC NOT NULL,
    category expense_category_enum NOT NULL,
    payment_method payment_method_enum NOT NULL DEFAULT 'cash',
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
VALUES ('041_create_expense_cashbook_table_v2', 'Created expense and cashbook table for manual expense tracking', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();