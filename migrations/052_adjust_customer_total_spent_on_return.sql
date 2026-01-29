-- Migration: Add customer total spent adjustment for sales returns
-- Description: Updates customer total spent when items are returned
-- Date: 2026-01-29

-- Create a function to update customer's total spent after a return
CREATE OR REPLACE FUNCTION adjust_customer_total_spent_on_return()
RETURNS TRIGGER AS $$
DECLARE
    v_customer_id UUID;
    v_sale_record RECORD;
BEGIN
    -- Get the original sale record to find associated customer
    SELECT * INTO v_sale_record FROM sales WHERE id = NEW.sale_id;

    -- Only adjust if the original sale had a customer_id
    IF v_sale_record.customer_id IS NOT NULL THEN
        -- Reduce the customer's total spent by the return amount
        UPDATE customers
        SET
            total_spent = GREATEST(0, total_spent - NEW.total_return_amount),
            updated_at = NOW()
        WHERE id = v_sale_record.customer_id;

        -- Log the adjustment for debugging
        RAISE NOTICE 'Adjusted customer % total spent by reducing %', v_sale_record.customer_id, NEW.total_return_amount;
    END IF;

    RETURN NEW;
EXCEPTION
    WHEN OTHERS THEN
        -- Log error but don't fail the return process
        RAISE NOTICE 'Error adjusting customer total spent on return: %', SQLERRM;
        RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to adjust customer total spent when a return is created
CREATE TRIGGER trigger_adjust_customer_total_spent_on_return
    AFTER INSERT ON sales_returns
    FOR EACH ROW
    EXECUTE FUNCTION adjust_customer_total_spent_on_return();

-- Also create a function to handle individual return items and adjust total amounts
CREATE OR REPLACE FUNCTION update_return_totals_on_item_insert()
RETURNS TRIGGER AS $$
DECLARE
    v_return_record RECORD;
BEGIN
    -- Update the total amounts in the sales_returns record
    UPDATE sales_returns
    SET
        total_return_amount = (
            SELECT SUM(item_return_amount)
            FROM sales_return_items
            WHERE return_id = NEW.return_id
        ),
        total_return_discount_amount = (
            SELECT SUM(discount_applied)
            FROM sales_return_items
            WHERE return_id = NEW.return_id
        )
    WHERE id = NEW.return_id;

    RETURN NEW;
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Error updating return totals on item insert: %', SQLERRM;
        RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to update return totals when return items are inserted
CREATE TRIGGER trigger_update_return_totals_on_item_insert
    AFTER INSERT ON sales_return_items
    FOR EACH ROW
    EXECUTE FUNCTION update_return_totals_on_item_insert();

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
VALUES ('052_adjust_customer_total_spent_on_return', 'Added customer total spent adjustment for sales returns', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();