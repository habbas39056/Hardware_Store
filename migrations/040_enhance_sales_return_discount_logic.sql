-- Migration: Enhance sales return functionality with proper discount recalculation
-- Description: Add functionality to properly handle discount recalculation during returns
-- Date: 2026-01-25
-- Author: Claude Code

-- Update the sales_return_items table to include more accurate discount handling
ALTER TABLE sales_return_items ADD COLUMN IF NOT EXISTS original_item_discount NUMERIC DEFAULT 0; -- Original discount applied to the item
ALTER TABLE sales_return_items ADD COLUMN IF NOT EXISTS refund_with_discount BOOLEAN DEFAULT TRUE; -- Whether to refund with discount applied
ALTER TABLE sales_return_items ADD COLUMN IF NOT EXISTS original_unit_price_before_discount NUMERIC; -- Price before discount was applied

-- Create function to calculate return amount considering discounts
CREATE OR REPLACE FUNCTION calculate_return_amount_with_discounts(
    unit_price NUMERIC,
    quantity_returned INTEGER,
    original_discount NUMERIC,
    refund_with_discount BOOLEAN
)
RETURNS NUMERIC AS $$
DECLARE
    calculated_amount NUMERIC;
BEGIN
    -- If refunding with discount, calculate based on discounted price
    IF refund_with_discount THEN
        calculated_amount := unit_price * quantity_returned;
    ELSE
        -- If refunding without discount, calculate based on original price before discount
        -- First, we need to calculate the original price before discount was applied
        -- Formula: original_price = discounted_price / (1 - discount_rate)
        IF original_discount < 1 THEN -- Assuming discount is stored as decimal (e.g., 0.1 for 10%)
            calculated_amount := (unit_price / (1 - original_discount)) * quantity_returned;
        ELSE -- If discount is stored as percentage (e.g., 10 for 10%)
            calculated_amount := (unit_price / (1 - (original_discount / 100))) * quantity_returned;
        END IF;
    END IF;

    RETURN calculated_amount;
END;
$$ LANGUAGE plpgsql;

-- Create function to process a sales return with proper discount handling
CREATE OR REPLACE FUNCTION process_sales_return_with_discounts(
    p_sale_id UUID,
    p_receipt_number TEXT,
    p_return_reason TEXT,
    p_return_notes TEXT,
    p_processed_by UUID,
    p_return_items JSONB -- Array of return items with format: [{"sale_item_id": "...", "quantity_returned": 2, "refund_with_discount": true, "return_notes": "..."}]
)
RETURNS UUID AS $$
DECLARE
    v_return_id UUID;
    v_customer_name TEXT;
    v_total_return NUMERIC := 0;
    v_total_discount_return NUMERIC := 0;
    v_original_sale RECORD;
    return_item JSONB;
    v_item_return_amount NUMERIC;
    v_original_unit_price NUMERIC;
    v_original_item_discount NUMERIC;
    v_original_unit_price_before_discount NUMERIC;
BEGIN
    -- Get original sale information
    SELECT * INTO v_original_sale FROM sales WHERE id = p_sale_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Original sale not found';
    END IF;

    -- Get customer name from original sale
    v_customer_name := COALESCE(v_original_sale.credit_customer_name, 'Walk-in Customer');

    -- Create the sales return record
    INSERT INTO sales_returns (
        sale_id,
        receipt_number,
        customer_name,
        total_return_amount,
        total_return_discount_amount,
        return_reason,
        return_notes,
        processed_by
    ) VALUES (
        p_sale_id,
        p_receipt_number,
        v_customer_name,
        0, -- Will update after processing items
        0, -- Will update after processing items
        p_return_reason,
        p_return_notes,
        p_processed_by
    ) RETURNING id INTO v_return_id;

    -- Process each return item
    FOR return_item IN SELECT * FROM jsonb_array_elements(p_return_items)
    LOOP
        -- Get original item information from sale_items
        SELECT
            unit_price,
            COALESCE(discount_percent, 0) as item_discount
        INTO
            v_original_unit_price,
            v_original_item_discount
        FROM sale_items
        WHERE id = (return_item->>'sale_item_id')::UUID;

        -- Calculate original price before discount
        IF v_original_item_discount < 1 THEN -- Assuming discount is stored as decimal
            v_original_unit_price_before_discount := v_original_unit_price / (1 - v_original_item_discount);
        ELSE -- If discount is stored as percentage
            v_original_unit_price_before_discount := v_original_unit_price / (1 - (v_original_item_discount / 100));
        END IF;

        -- Calculate return amount with discount consideration
        v_item_return_amount := calculate_return_amount_with_discounts(
            v_original_unit_price,
            (return_item->>'quantity_returned')::INTEGER,
            v_original_item_discount,
            COALESCE((return_item->>'refund_with_discount')::BOOLEAN, TRUE)
        );

        -- Insert return item record
        INSERT INTO sales_return_items (
            return_id,
            sale_item_id,
            product_id,
            product_name,
            quantity_returned,
            unit_price,
            discount_applied,
            item_return_amount,
            item_size,
            item_length,
            item_width,
            item_thickness,
            original_item_discount,
            refund_with_discount,
            original_unit_price_before_discount
        )
        SELECT
            v_return_id,
            si.id,
            si.product_id,
            si.product_name,
            (return_item->>'quantity_returned')::INTEGER,
            si.unit_price,
            COALESCE(si.discount_percent, 0),
            v_item_return_amount,
            si.item_size,
            si.item_length,
            si.item_width,
            si.item_thickness,
            COALESCE(si.discount_percent, 0),
            COALESCE((return_item->>'refund_with_discount')::BOOLEAN, TRUE),
            v_original_unit_price_before_discount
        FROM sale_items si
        WHERE si.id = (return_item->>'sale_item_id')::UUID;

        -- Accumulate totals
        v_total_return := v_total_return + v_item_return_amount;

        -- Calculate discount amount to be refunded
        IF NOT (return_item->>'refund_with_discount')::BOOLEAN THEN
            -- If not refunding with discount, the difference between original and discounted price is the discount to refund
            v_total_discount_return := v_total_discount_return +
                ABS(v_original_unit_price_before_discount - v_original_unit_price) * (return_item->>'quantity_returned')::INTEGER;
        ELSE
            -- If refunding with discount, add the discounted amount as the return
            v_total_discount_return := v_total_discount_return +
                (v_original_unit_price_before_discount - v_original_unit_price) * (return_item->>'quantity_returned')::INTEGER;
        END IF;
    END LOOP;

    -- Update the return record with calculated totals
    UPDATE sales_returns
    SET
        total_return_amount = v_total_return,
        total_return_discount_amount = v_total_discount_return
    WHERE id = v_return_id;

    -- Adjust payment_in_log if there's an associated payment record
    -- Reduce the amounts in the payment log to reflect the return
    UPDATE payment_in_log
    SET
        cash_amount = GREATEST(cash_amount - (v_total_return * (cash_amount / total_amount)), 0),
        bank_amount = GREATEST(bank_amount - (v_total_return * (bank_amount / total_amount)), 0),
        total_amount = GREATEST(total_amount - v_total_return, 0),
        status = CASE
            WHEN GREATEST(total_amount - v_total_return, 0) = 0 THEN 'paid'
            WHEN (cash_amount + bank_amount) > 0 AND (cash_amount + bank_amount) < total_amount THEN 'partial'
            ELSE 'due'
        END
    WHERE sale_id = p_sale_id;

    -- Return the return ID
    RETURN v_return_id;
END;
$$ LANGUAGE plpgsql;

-- Create a view to show sales returns with detailed discount information
CREATE OR REPLACE VIEW sales_returns_with_discount_details AS
SELECT
    sr.id as return_id,
    sr.sale_id,
    sr.receipt_number,
    sr.customer_name,
    sr.total_return_amount,
    sr.total_return_discount_amount,
    sr.return_reason,
    sr.return_notes,
    sr.processed_by,
    sr.status as return_status,
    sr.created_at as return_date,
    s.receipt_number as original_receipt_number,
    s.final_amount as original_total,
    s.discount as original_discount,
    s.cash_amount as original_cash_amount,
    s.bank_amount as original_bank_amount,
    s.payment_method as original_payment_method,
    (sr.total_return_amount + sr.total_return_discount_amount) as potential_refund_amount,
    p.name as processed_by_name
FROM sales_returns sr
JOIN sales s ON sr.sale_id = s.id
LEFT JOIN profiles p ON sr.processed_by = p.id;

-- Add index for performance
CREATE INDEX IF NOT EXISTS idx_sales_return_items_refund_with_discount ON sales_return_items(refund_with_discount);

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
VALUES ('040_enhance_sales_return_discount_logic', 'Enhanced sales return functionality with proper discount recalculation', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();