-- Migration: Add credit limit enforcement triggers to sales table
-- Description: Adds triggers to enforce credit limit when making credit sales
-- Date: 2026-02-02
-- Author: Claude Code

-- Create a function to check credit limit before inserting a credit sale
CREATE OR REPLACE FUNCTION check_credit_limit_before_sale()
RETURNS TRIGGER AS $$
DECLARE
    customer_record RECORD;
    total_new_credit NUMERIC;
BEGIN
    -- Only check if this is a credit sale and has a customer
    IF NEW.is_credit_sale = TRUE AND NEW.customer_id IS NOT NULL THEN
        -- Get the customer record
        SELECT * INTO customer_record FROM customers WHERE id = NEW.customer_id;

        -- Calculate the total credit that would be used after this sale
        total_new_credit := COALESCE(customer_record.credit_taken, 0) + COALESCE(NEW.final_amount, 0);

        -- Check if this would exceed the credit limit
        IF total_new_credit > COALESCE(customer_record.credit_limit, 0) THEN
            RAISE EXCEPTION 'Credit limit exceeded for customer %. Current credit: % + New sale: % > Limit: %',
                NEW.customer_id,
                COALESCE(customer_record.credit_taken, 0),
                COALESCE(NEW.final_amount, 0),
                COALESCE(customer_record.credit_limit, 0);
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to check credit limit before inserting a sale
DROP TRIGGER IF EXISTS check_credit_limit_before_sale_trigger ON sales;
CREATE TRIGGER check_credit_limit_before_sale_trigger
    BEFORE INSERT ON sales
    FOR EACH ROW
    EXECUTE FUNCTION check_credit_limit_before_sale();

-- Update the existing trigger function to handle updates as well
CREATE OR REPLACE FUNCTION update_customer_credit_on_sale()
RETURNS TRIGGER AS $$
DECLARE
    customer_record RECORD;
    old_final_amount NUMERIC := 0;
BEGIN
    -- Handle both INSERT and UPDATE operations
    IF TG_OP = 'INSERT' THEN
        -- For inserts, only process if this is a credit sale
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
    ELSIF TG_OP = 'UPDATE' THEN
        -- For updates, check if credit sale status changed or amount changed
        IF (OLD.is_credit_sale = TRUE AND OLD.customer_id IS NOT NULL) OR
           (NEW.is_credit_sale = TRUE AND NEW.customer_id IS NOT NULL) THEN

            -- Get the original amount to adjust credit accordingly
            old_final_amount := COALESCE(OLD.final_amount, 0);

            -- Update the credit_taken by removing the old amount and adding the new amount
            UPDATE customers
            SET credit_taken = GREATEST(COALESCE(credit_taken, 0) - old_final_amount + COALESCE(NEW.final_amount, 0), 0),
                total_credit_due = GREATEST(COALESCE(total_credit_due, 0) - old_final_amount + COALESCE(NEW.final_amount, 0), 0)
            WHERE id = NEW.customer_id;
        END IF;

        RETURN NEW;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Recreate the trigger for sales to update customer credit on both INSERT and UPDATE
DROP TRIGGER IF EXISTS update_customer_credit_on_sale_trigger ON sales;
CREATE TRIGGER update_customer_credit_on_sale_trigger
    AFTER INSERT OR UPDATE ON sales
    FOR EACH ROW
    EXECUTE FUNCTION update_customer_credit_on_sale();

-- Create a function to handle credit payments when sales are updated with payment info
CREATE OR REPLACE FUNCTION update_customer_credit_on_payment()
RETURNS TRIGGER AS $$
DECLARE
    payment_difference NUMERIC;
BEGIN
    -- Check if this is an update and credit payment information changed
    IF TG_OP = 'UPDATE' AND (OLD.credit_amount_paid IS DISTINCT FROM NEW.credit_amount_paid) THEN
        -- Calculate the difference in payment
        payment_difference := COALESCE(NEW.credit_amount_paid, 0) - COALESCE(OLD.credit_amount_paid, 0);

        -- If payment increased, reduce credit_taken (but not below 0)
        IF payment_difference > 0 AND NEW.customer_id IS NOT NULL THEN
            UPDATE customers
            SET credit_taken = GREATEST(COALESCE(credit_taken, 0) - payment_difference, 0),
                total_credit_due = GREATEST(COALESCE(total_credit_due, 0) - payment_difference, 0)
            WHERE id = NEW.customer_id;
        END IF;
    ELSIF TG_OP = 'INSERT' AND NEW.credit_amount_paid > 0 AND NEW.customer_id IS NOT NULL THEN
        -- Handle initial payment on insert
        UPDATE customers
        SET credit_taken = GREATEST(COALESCE(credit_taken, 0) - NEW.credit_amount_paid, 0),
            total_credit_due = GREATEST(COALESCE(total_credit_due, 0) - NEW.credit_amount_paid, 0)
        WHERE id = NEW.customer_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for payments to update customer credit on sales table
DROP TRIGGER IF EXISTS update_customer_credit_on_payment_trigger ON sales;
CREATE TRIGGER update_customer_credit_on_payment_trigger
    AFTER INSERT OR UPDATE ON sales
    FOR EACH ROW
    EXECUTE FUNCTION update_customer_credit_on_payment();

-- Log the migration completion
DO $$
BEGIN
    -- Insert migration record if it doesn't exist
    INSERT INTO schema_migrations (version, description, applied_at)
    VALUES ('059_add_credit_limit_enforcement_triggers', 'Added credit limit enforcement triggers to sales table', NOW())
    ON CONFLICT (version) DO UPDATE SET applied_at = NOW();
END $$;