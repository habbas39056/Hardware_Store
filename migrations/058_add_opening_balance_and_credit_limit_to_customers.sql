-- Migration: Add opening balance and credit limit fields to customers table
-- Description: Adds functionality to track customer opening balance and credit limits
-- Date: 2026-02-02
-- Author: Claude Code

-- Add opening_balance column to customers table
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'customers' AND column_name = 'opening_balance') THEN
        ALTER TABLE customers ADD COLUMN opening_balance NUMERIC DEFAULT 0;
    END IF;
END $$;

-- Add credit_limit column to customers table
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'customers' AND column_name = 'credit_limit') THEN
        ALTER TABLE customers ADD COLUMN credit_limit NUMERIC DEFAULT 0;
    END IF;
END $$;

-- Add credit_taken column to customers table to track current credit used
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'customers' AND column_name = 'credit_taken') THEN
        ALTER TABLE customers ADD COLUMN credit_taken NUMERIC DEFAULT 0;
    END IF;
END $$;

-- Add credit_available column to customers table to calculate available credit
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'customers' AND column_name = 'credit_available') THEN
        ALTER TABLE customers ADD COLUMN credit_available NUMERIC GENERATED ALWAYS AS (credit_limit - credit_taken) STORED;
    END IF;
END $$;

-- Add comments to explain the new columns
COMMENT ON COLUMN customers.opening_balance IS 'Initial balance when customer account was opened';
COMMENT ON COLUMN customers.credit_limit IS 'Maximum credit amount allowed for this customer';
COMMENT ON COLUMN customers.credit_taken IS 'Total credit amount currently taken by customer';
COMMENT ON COLUMN customers.credit_available IS 'Available credit amount (computed as credit_limit - credit_taken)';

-- Update the total_credit_due column to reflect the actual credit taken
-- This will ensure existing credit is tracked in the new credit_taken field
UPDATE customers
SET credit_taken = total_credit_due
WHERE total_credit_due > 0;

-- Update credit_available to reflect the new credit_taken values
-- Note: credit_available is a computed column, so it will automatically update

-- Create a function to check if credit limit is exceeded
CREATE OR REPLACE FUNCTION check_credit_limit_exceeded(
    customer_id_param UUID,
    amount_to_add NUMERIC
) RETURNS BOOLEAN AS $$
DECLARE
    current_credit_taken NUMERIC;
    current_credit_limit NUMERIC;
    new_credit_taken NUMERIC;
BEGIN
    SELECT credit_taken, credit_limit
    INTO current_credit_taken, current_credit_limit
    FROM customers
    WHERE id = customer_id_param;

    new_credit_taken := COALESCE(current_credit_taken, 0) + COALESCE(amount_to_add, 0);

    -- Return TRUE if limit would be exceeded
    RETURN new_credit_taken > COALESCE(current_credit_limit, 0);
END;
$$ LANGUAGE plpgsql;

-- Create a function to update credit_taken when sales are made on credit
CREATE OR REPLACE FUNCTION update_customer_credit_on_sale()
RETURNS TRIGGER AS $$
DECLARE
    customer_record RECORD;
BEGIN
    -- Only process if this is a credit sale
    IF NEW.is_credit_sale = TRUE AND NEW.customer_id IS NOT NULL THEN
        -- Get the customer record to check credit limit
        SELECT * INTO customer_record FROM customers WHERE id = NEW.customer_id;

        -- Check if this would exceed the credit limit
        IF (COALESCE(customer_record.credit_taken, 0) + NEW.final_amount) > COALESCE(customer_record.credit_limit, 0) THEN
            RAISE EXCEPTION 'Credit limit exceeded for customer %. Current credit: % + New amount: % > Limit: %',
                NEW.customer_id,
                COALESCE(customer_record.credit_taken, 0),
                NEW.final_amount,
                COALESCE(customer_record.credit_limit, 0);
        END IF;

        -- Update the credit_taken for the customer
        UPDATE customers
        SET credit_taken = COALESCE(credit_taken, 0) + NEW.final_amount,
            total_credit_due = COALESCE(total_credit_due, 0) + NEW.final_amount
        WHERE id = NEW.customer_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for sales to update customer credit
DROP TRIGGER IF EXISTS update_customer_credit_on_sale_trigger ON sales;
CREATE TRIGGER update_customer_credit_on_sale_trigger
    AFTER INSERT ON sales
    FOR EACH ROW
    EXECUTE FUNCTION update_customer_credit_on_sale();

-- Create a function to handle credit payments
CREATE OR REPLACE FUNCTION update_customer_credit_on_payment()
RETURNS TRIGGER AS $$
DECLARE
    customer_record RECORD;
BEGIN
    -- If a payment is made towards credit, reduce credit_taken
    IF NEW.credit_amount_paid > 0 AND NEW.customer_id IS NOT NULL THEN
        -- Update the credit_taken for the customer (reduce it by the amount paid)
        UPDATE customers
        SET credit_taken = GREATEST(COALESCE(credit_taken, 0) - NEW.credit_amount_paid, 0),
            total_credit_due = GREATEST(COALESCE(total_credit_due, 0) - NEW.credit_amount_paid, 0)
        WHERE id = NEW.customer_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for payments to update customer credit (if we have payment records)
-- We'll need to create a payment table if one doesn't exist, or modify the sales table
-- to handle credit payments separately

-- Update RLS policies to ensure they still work with new columns
DO $$
BEGIN
    -- Drop and recreate RLS policies to ensure they're properly configured
    DROP POLICY IF EXISTS customers_select_policy ON customers;
    DROP POLICY IF EXISTS customers_insert_policy ON customers;
    DROP POLICY IF EXISTS customers_update_policy ON customers;
    DROP POLICY IF EXISTS customers_delete_policy ON customers;

    -- Recreate RLS policies
    CREATE POLICY customers_select_policy ON customers FOR SELECT TO authenticated
        USING (
            store_id IN (
                SELECT store_id FROM profiles WHERE id = auth.uid()
            )
        );

    CREATE POLICY customers_insert_policy ON customers FOR INSERT TO authenticated
        WITH CHECK (
            store_id IN (
                SELECT store_id FROM profiles WHERE id = auth.uid()
            )
        );

    CREATE POLICY customers_update_policy ON customers FOR UPDATE TO authenticated
        USING (
            store_id IN (
                SELECT store_id FROM profiles WHERE id = auth.uid()
            )
        );

    CREATE POLICY customers_delete_policy ON customers FOR DELETE TO authenticated
        USING (
            store_id IN (
                SELECT store_id FROM profiles WHERE id = auth.uid()
            )
        );
END $$;

-- Log the migration completion
DO $$
BEGIN
    -- Insert migration record if it doesn't exist
    INSERT INTO schema_migrations (version, description, applied_at)
    VALUES ('058_add_opening_balance_and_credit_limit_to_customers', 'Added opening balance and credit limit fields to customers table', NOW())
    ON CONFLICT (version) DO UPDATE SET applied_at = NOW();
END $$;