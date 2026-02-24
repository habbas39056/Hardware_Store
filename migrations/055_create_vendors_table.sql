-- Migration: Create vendors table for managing vendor information
-- Description: Creates a table to store vendor information and payment tracking
-- Date: 2026-01-29

-- Create vendors table to store vendor information
CREATE TABLE IF NOT EXISTS vendors (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    address TEXT,
    balance NUMERIC DEFAULT 0, -- Track how much we owe to the vendor
    total_paid NUMERIC DEFAULT 0, -- Track total amount paid to the vendor
    total_received NUMERIC DEFAULT 0, -- Track total amount received from vendor (returns, refunds)
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_vendors_store_id ON vendors(store_id);
CREATE INDEX IF NOT EXISTS idx_vendors_name ON vendors(name);
CREATE INDEX IF NOT EXISTS idx_vendors_phone ON vendors(phone);

-- Enable Row Level Security (RLS) for vendors table
ALTER TABLE vendors ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
-- Vendors can be viewed by users belonging to the same store
CREATE POLICY vendors_select_policy ON vendors FOR SELECT TO authenticated
    USING (
        store_id IN (
            SELECT store_id FROM profiles WHERE id = auth.uid()
        )
    );

-- Vendors can be inserted by users belonging to the same store
CREATE POLICY vendors_insert_policy ON vendors FOR INSERT TO authenticated
    WITH CHECK (
        store_id IN (
            SELECT store_id FROM profiles WHERE id = auth.uid()
        )
    );

-- Vendors can be updated by users belonging to the same store
CREATE POLICY vendors_update_policy ON vendors FOR UPDATE TO authenticated
    USING (
        store_id IN (
            SELECT store_id FROM profiles WHERE id = auth.uid()
        )
    );

-- Vendors can be deleted by users belonging to the same store
CREATE POLICY vendors_delete_policy ON vendors FOR DELETE TO authenticated
    USING (
        store_id IN (
            SELECT store_id FROM profiles WHERE id = auth.uid()
        )
    );

-- Create a trigger to update the updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column_for_vendors()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_vendors_updated_at
    BEFORE UPDATE ON vendors
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column_for_vendors();

-- Create vendor_payments table to track payments made to vendors
CREATE TABLE IF NOT EXISTS vendor_payments (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    vendor_id UUID NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
    store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
    amount NUMERIC NOT NULL,
    payment_type TEXT DEFAULT 'payment', -- 'payment', 'refund', 'adjustment'
    description TEXT,
    payment_date TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for vendor_payments table
CREATE INDEX IF NOT EXISTS idx_vendor_payments_vendor_id ON vendor_payments(vendor_id);
CREATE INDEX IF NOT EXISTS idx_vendor_payments_store_id ON vendor_payments(store_id);
CREATE INDEX IF NOT EXISTS idx_vendor_payments_payment_date ON vendor_payments(payment_date);

-- Enable RLS for vendor_payments table
ALTER TABLE vendor_payments ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for vendor_payments
CREATE POLICY vendor_payments_select_policy ON vendor_payments FOR SELECT TO authenticated
    USING (
        store_id IN (
            SELECT store_id FROM profiles WHERE id = auth.uid()
        )
    );

CREATE POLICY vendor_payments_insert_policy ON vendor_payments FOR INSERT TO authenticated
    WITH CHECK (
        store_id IN (
            SELECT store_id FROM profiles WHERE id = auth.uid()
        )
    );

CREATE POLICY vendor_payments_update_policy ON vendor_payments FOR UPDATE TO authenticated
    USING (
        store_id IN (
            SELECT store_id FROM profiles WHERE id = auth.uid()
        )
    );

CREATE POLICY vendor_payments_delete_policy ON vendor_payments FOR DELETE TO authenticated
    USING (
        store_id IN (
            SELECT store_id FROM profiles WHERE id = auth.uid()
        )
    );

-- Create trigger for vendor_payments updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column_for_vendor_payments()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_vendor_payments_updated_at
    BEFORE UPDATE ON vendor_payments
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column_for_vendor_payments();

-- Add comment to explain the purpose of the tables
COMMENT ON TABLE vendors IS 'Table to store vendor information linked to specific stores';
COMMENT ON COLUMN vendors.balance IS 'Current balance owed to the vendor (positive = we owe them, negative = they owe us)';
COMMENT ON COLUMN vendors.total_paid IS 'Total amount paid to the vendor';
COMMENT ON COLUMN vendors.total_received IS 'Total amount received from vendor (returns, refunds)';

COMMENT ON TABLE vendor_payments IS 'Table to track payments made to vendors';
COMMENT ON COLUMN vendor_payments.amount IS 'Amount of the payment (positive for payments to vendor, negative for refunds from vendor)';
COMMENT ON COLUMN vendor_payments.payment_type IS 'Type of payment transaction';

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
VALUES ('055_create_vendors_table', 'Created vendors table for managing vendor information and payments', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();