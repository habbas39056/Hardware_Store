-- Migration: Update Purchase Order table to change Payment Method to Payment Time
-- Description: Replace payment_method field with payment_time field in purchase_orders table
-- Date: 2026-01-25
-- Author: Claude Code

-- Add the new payment_time column to purchase_orders table
ALTER TABLE purchase_orders ADD COLUMN IF NOT EXISTS payment_time TEXT;

-- Update existing records to move payment_method data to payment_time if needed
-- We'll update records where payment_method exists and payment_time is NULL
UPDATE purchase_orders
SET payment_time = payment_method
WHERE payment_method IS NOT NULL AND payment_time IS NULL;

-- Drop the old payment_method column if it exists
ALTER TABLE purchase_orders DROP COLUMN IF EXISTS payment_method;

-- Add index for performance
CREATE INDEX IF NOT EXISTS idx_purchase_orders_payment_time ON purchase_orders(payment_time);

-- Create function to calculate expected payment date based on payment_time
CREATE OR REPLACE FUNCTION calculate_expected_payment_date(po_id UUID)
RETURNS TIMESTAMP WITH TIME ZONE AS $$
DECLARE
    v_order_date TIMESTAMP WITH TIME ZONE;
    v_payment_term TEXT;
    v_expected_date TIMESTAMP WITH TIME ZONE;
BEGIN
    SELECT created_at, payment_time INTO v_order_date, v_payment_term
    FROM purchase_orders WHERE id = po_id;

    IF v_payment_term IS NULL THEN
        RETURN NULL;
    END IF;

    -- Parse payment terms and calculate expected payment date
    IF v_payment_term ILIKE '%net%' OR v_payment_term ILIKE '%due in%' THEN
        -- Extract number of days from terms like "Net 30", "Due in 15 days", etc.
        v_expected_date := v_order_date + INTERVAL '1 day' * (
            CASE
                WHEN v_payment_term ~ '[0-9]+' THEN
                    CAST(SUBSTRING(v_payment_term FROM '[0-9]+') AS INTEGER)
                ELSE
                    30 -- Default to 30 days if no number found
            END
        );
    ELSIF LOWER(v_payment_term) = 'immediate' OR LOWER(v_payment_term) = 'cash' THEN
        v_expected_date := v_order_date; -- Immediate payment expected on order date
    ELSE
        -- For other terms, default to 30 days
        v_expected_date := v_order_date + INTERVAL '30 days';
    END IF;

    RETURN v_expected_date;
END;
$$ LANGUAGE plpgsql;

-- Create a view to show purchase orders with calculated payment dates
CREATE OR REPLACE VIEW purchase_orders_with_payment_schedule AS
SELECT
    po.id,
    po.po_number,
    po.vendor_name,
    po.total_amount,
    po.status,
    po.payment_time,
    po.created_at as order_date,
    calculate_expected_payment_date(po.id) as expected_payment_date,
    CASE
        WHEN calculate_expected_payment_date(po.id) < NOW() AND po.status != 'completed' THEN 'overdue'
        WHEN calculate_expected_payment_date(po.id) IS NULL THEN 'no_terms'
        ELSE 'on_time'
    END as payment_status
FROM purchase_orders po;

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
VALUES ('035_update_po_payment_time_field', 'Updated Purchase Order to change Payment Method to Payment Time', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();