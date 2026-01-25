-- Migration: Create Payment Out log table for automated vendor payment tracking
-- Description: Creates a table to automatically log outgoing payments to vendors
-- Date: 2026-01-25
-- Author: Claude Code

-- Create ENUM type for payment out status
CREATE TYPE payment_out_status_enum AS ENUM ('pending', 'paid', 'partial', 'overdue');

-- Create payment_out_log table
CREATE TABLE payment_out_log (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    po_id UUID REFERENCES purchase_orders(id), -- Optional: link to purchase order
    grn_id UUID REFERENCES grns(id), -- Optional: link to goods received note
    vendor_name TEXT NOT NULL,
    total_payable NUMERIC NOT NULL, -- Total amount that should be paid
    amount_paid NUMERIC NOT NULL DEFAULT 0, -- Amount actually paid
    remaining_balance NUMERIC NOT NULL DEFAULT 0, -- Amount still owed
    cash_amount NUMERIC DEFAULT 0, -- Amount paid in cash
    bank_amount NUMERIC DEFAULT 0, -- Amount paid via bank/cheque
    status payment_out_status_enum NOT NULL DEFAULT 'pending',
    payment_ref TEXT, -- Cheque number, bank transfer reference, etc.
    payment_image_url TEXT, -- For storing images of cheques/payment receipts
    expected_payment_date TIMESTAMP WITH TIME ZONE, -- Date payment is expected
    actual_payment_date TIMESTAMP WITH TIME ZONE, -- Date payment was actually made
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX idx_payment_out_log_po_id ON payment_out_log(po_id);
CREATE INDEX idx_payment_out_log_grn_id ON payment_out_log(grn_id);
CREATE INDEX idx_payment_out_log_vendor_name ON payment_out_log(vendor_name);
CREATE INDEX idx_payment_out_log_status ON payment_out_log(status);
CREATE INDEX idx_payment_out_log_expected_payment_date ON payment_out_log(expected_payment_date);
CREATE INDEX idx_payment_out_log_created_at ON payment_out_log(created_at);

-- Create trigger function to automatically populate payment_out_log when a GRN is created
CREATE OR REPLACE FUNCTION create_payment_out_from_grn()
RETURNS TRIGGER AS $$
DECLARE
    v_vendor_name TEXT;
    v_total_amount NUMERIC := 0;
    v_expected_date TIMESTAMP WITH TIME ZONE;
BEGIN
    -- Get vendor information from the associated purchase order
    SELECT vendor_name INTO v_vendor_name
    FROM purchase_orders
    WHERE id = NEW.po_id;

    -- Calculate total amount from GRN items (this would typically come from PO or be calculated)
    -- For now, we'll set it to 0 and expect it to be updated later
    v_total_amount := 0; -- This will be updated when payment information is available

    -- Calculate expected payment date from PO payment terms
    SELECT calculate_expected_payment_date(NEW.po_id) INTO v_expected_date;

    -- Insert payment out log record
    INSERT INTO payment_out_log (
        grn_id,
        po_id,
        vendor_name,
        total_payable,
        remaining_balance,
        status,
        expected_payment_date
    ) VALUES (
        NEW.id,
        NEW.po_id,
        COALESCE(v_vendor_name, 'Unknown Vendor'),
        v_total_amount,
        v_total_amount,
        'pending',
        v_expected_date
    );

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically create payment out log when a GRN is inserted
CREATE TRIGGER trigger_create_payment_out_from_grn
    AFTER INSERT ON grns
    FOR EACH ROW
    EXECUTE FUNCTION create_payment_out_from_grn();

-- Create trigger function to update payment_out_log when a GRN is updated
CREATE OR REPLACE FUNCTION update_payment_out_from_grn()
RETURNS TRIGGER AS $$
BEGIN
    -- Update payment out log when GRN information changes
    UPDATE payment_out_log
    SET
        updated_at = NOW()
    WHERE grn_id = NEW.id;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update payment out log when a GRN is updated
CREATE TRIGGER trigger_update_payment_out_from_grn
    AFTER UPDATE ON grns
    FOR EACH ROW
    EXECUTE FUNCTION update_payment_out_from_grn();

-- Create function to record vendor payment
CREATE OR REPLACE FUNCTION record_vendor_payment(
    p_payment_out_id UUID,
    p_amount_paid NUMERIC,
    p_cash_amount NUMERIC,
    p_bank_amount NUMERIC,
    p_payment_ref TEXT DEFAULT NULL,
    p_payment_image_url TEXT DEFAULT NULL
)
RETURNS VOID AS $$
DECLARE
    v_current_record RECORD;
    v_new_remaining NUMERIC;
    v_new_status payment_out_status_enum;
BEGIN
    -- Get current payment out record
    SELECT * INTO v_current_record FROM payment_out_log WHERE id = p_payment_out_id;

    -- Calculate new remaining balance
    v_new_remaining := GREATEST(v_current_record.remaining_balance - p_amount_paid, 0);

    -- Determine new status based on payment
    v_new_status := CASE
        WHEN v_new_remaining = 0 THEN 'paid'
        WHEN p_amount_paid > 0 AND v_new_remaining > 0 THEN 'partial'
        ELSE 'pending'
    END;

    -- Update the payment out log
    UPDATE payment_out_log
    SET
        amount_paid = v_current_record.amount_paid + p_amount_paid,
        cash_amount = COALESCE(v_current_record.cash_amount, 0) + COALESCE(p_cash_amount, 0),
        bank_amount = COALESCE(v_current_record.bank_amount, 0) + COALESCE(p_bank_amount, 0),
        remaining_balance = v_new_remaining,
        status = v_new_status,
        payment_ref = COALESCE(p_payment_ref, payment_ref),
        payment_image_url = COALESCE(p_payment_image_url, payment_image_url),
        actual_payment_date = CASE WHEN p_amount_paid > 0 THEN NOW() ELSE actual_payment_date END,
        updated_at = NOW()
    WHERE id = p_payment_out_id;

END;
$$ LANGUAGE plpgsql;

-- Enable Row Level Security on payment_out_log table
ALTER TABLE payment_out_log ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for payment_out_log table
DO $$
BEGIN
    -- Admin full access policy
    DROP POLICY IF EXISTS "Allow admin full access to payment_out_log" ON payment_out_log;
    CREATE POLICY "Allow admin full access to payment_out_log" ON payment_out_log
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'admin'
        )
    );

    -- Store user access policy
    DROP POLICY IF EXISTS "Allow store users access to their store payment_out_log" ON payment_out_log;
    CREATE POLICY "Allow store users access to their store payment_out_log" ON payment_out_log
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM grns
            WHERE grns.id = payment_out_log.grn_id
            AND EXISTS (
                SELECT 1 FROM profiles
                WHERE profiles.id = auth.uid()
                AND profiles.store_id = grns.store_id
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
VALUES ('037_create_payment_out_log_table', 'Created Payment Out log table for automated vendor payment tracking', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();