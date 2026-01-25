-- Migration: Create Payment In log table for automated payment tracking
-- Description: Creates a table to automatically log incoming payments from sales
-- Date: 2026-01-25
-- Author: Claude Code

-- Create ENUM type for payment in status
CREATE TYPE payment_in_status_enum AS ENUM ('paid', 'partial', 'due');

-- Create payment_in_log table
CREATE TABLE payment_in_log (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    sale_id UUID NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
    receipt_number TEXT NOT NULL,
    customer_name TEXT, -- Could come from credit_customer_name or be null for cash customers
    cash_amount NUMERIC NOT NULL DEFAULT 0,
    bank_amount NUMERIC NOT NULL DEFAULT 0,
    total_amount NUMERIC NOT NULL,
    status payment_in_status_enum NOT NULL DEFAULT 'paid',
    payment_ref TEXT, -- For cheque numbers, bank transfer references, etc.
    payment_image_url TEXT, -- For storing images of cheques/receipts
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX idx_payment_in_log_sale_id ON payment_in_log(sale_id);
CREATE INDEX idx_payment_in_log_receipt_number ON payment_in_log(receipt_number);
CREATE INDEX idx_payment_in_log_customer_name ON payment_in_log(customer_name);
CREATE INDEX idx_payment_in_log_status ON payment_in_log(status);
CREATE INDEX idx_payment_in_log_created_at ON payment_in_log(created_at);

-- Create trigger function to automatically populate payment_in_log when a sale is created
CREATE OR REPLACE FUNCTION create_payment_in_from_sale()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO payment_in_log (
        sale_id,
        receipt_number,
        customer_name,
        cash_amount,
        bank_amount,
        total_amount,
        status,
        payment_ref
    ) VALUES (
        NEW.id,
        NEW.receipt_number,
        NEW.credit_customer_name, -- Use credit customer name if it's a credit sale
        COALESCE(NEW.cash_amount, 0),
        COALESCE(NEW.bank_amount, 0),
        NEW.final_amount,
        CASE
            WHEN NEW.final_amount = (COALESCE(NEW.cash_amount, 0) + COALESCE(NEW.bank_amount, 0)) THEN 'paid'
            WHEN (COALESCE(NEW.cash_amount, 0) + COALESCE(NEW.bank_amount, 0)) > 0 AND
                 (COALESCE(NEW.cash_amount, 0) + COALESCE(NEW.bank_amount, 0)) < NEW.final_amount THEN 'partial'
            ELSE 'due'
        END,
        NULL -- Payment reference would be added separately if needed
    );

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically create payment in log when a sale is inserted
CREATE TRIGGER trigger_create_payment_in_from_sale
    AFTER INSERT ON sales
    FOR EACH ROW
    EXECUTE FUNCTION create_payment_in_from_sale();

-- Create trigger function to update payment_in_log when a sale is updated
CREATE OR REPLACE FUNCTION update_payment_in_from_sale()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE payment_in_log
    SET
        cash_amount = COALESCE(NEW.cash_amount, 0),
        bank_amount = COALESCE(NEW.bank_amount, 0),
        total_amount = NEW.final_amount,
        status = CASE
            WHEN NEW.final_amount = (COALESCE(NEW.cash_amount, 0) + COALESCE(NEW.bank_amount, 0)) THEN 'paid'
            WHEN (COALESCE(NEW.cash_amount, 0) + COALESCE(NEW.bank_amount, 0)) > 0 AND
                 (COALESCE(NEW.cash_amount, 0) + COALESCE(NEW.bank_amount, 0)) < NEW.final_amount THEN 'partial'
            ELSE 'due'
        END,
        updated_at = NOW()
    WHERE sale_id = NEW.id;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update payment in log when a sale is updated
CREATE TRIGGER trigger_update_payment_in_from_sale
    AFTER UPDATE ON sales
    FOR EACH ROW
    EXECUTE FUNCTION update_payment_in_from_sale();

-- Enable Row Level Security on payment_in_log table
ALTER TABLE payment_in_log ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for payment_in_log table
DO $$
BEGIN
    -- Admin full access policy
    DROP POLICY IF EXISTS "Allow admin full access to payment_in_log" ON payment_in_log;
    CREATE POLICY "Allow admin full access to payment_in_log" ON payment_in_log
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'admin'
        )
    );

    -- Store user access policy
    DROP POLICY IF EXISTS "Allow store users access to their store payment_in_log" ON payment_in_log;
    CREATE POLICY "Allow store users access to their store payment_in_log" ON payment_in_log
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM sales
            WHERE sales.id = payment_in_log.sale_id
            AND EXISTS (
                SELECT 1 FROM profiles
                WHERE profiles.id = auth.uid()
                AND profiles.store_id = sales.store_id
                AND COALESCE(profiles.role, 'store_user') != 'admin'
            )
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
VALUES ('033_create_payment_in_log_table', 'Created Payment In log table for automated payment tracking', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();