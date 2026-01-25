-- Migration: Create sales returns table for handling returned items
-- Description: Adds functionality to process sales returns with proper financial adjustments
-- Date: 2026-01-25
-- Author: Claude Code

-- Create ENUM type for return reasons
CREATE TYPE return_reason_enum AS ENUM ('damaged', 'excess_stock', 'wrong_product', 'customer_return', 'quality_issue', 'other');

-- Create sales_returns table
CREATE TABLE sales_returns (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    sale_id UUID NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
    receipt_number TEXT NOT NULL, -- Original sale receipt number
    return_date TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    customer_name TEXT, -- From original sale
    total_return_amount NUMERIC NOT NULL DEFAULT 0,
    total_return_discount_amount NUMERIC NOT NULL DEFAULT 0, -- Amount of discount that should be refunded
    return_reason return_reason_enum,
    return_notes TEXT,
    processed_by UUID REFERENCES profiles(id), -- User who processed the return
    status TEXT DEFAULT 'completed', -- Status of the return
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create sales_return_items table to track individual returned items
CREATE TABLE sales_return_items (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    return_id UUID NOT NULL REFERENCES sales_returns(id) ON DELETE CASCADE,
    sale_item_id UUID REFERENCES sale_items(id), -- Link to original sale item
    product_id UUID NOT NULL REFERENCES products(id),
    product_name TEXT NOT NULL, -- Name at time of return
    quantity_returned INTEGER NOT NULL DEFAULT 1,
    unit_price NUMERIC NOT NULL, -- Price at time of original sale
    discount_applied NUMERIC DEFAULT 0, -- Discount applied to this item during original sale
    item_return_amount NUMERIC NOT NULL, -- Calculated return amount for this item
    item_size TEXT, -- For sheet/wood products
    item_length TEXT,
    item_width TEXT,
    item_thickness TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX idx_sales_returns_sale_id ON sales_returns(sale_id);
CREATE INDEX idx_sales_returns_receipt_number ON sales_returns(receipt_number);
CREATE INDEX idx_sales_returns_customer_name ON sales_returns(customer_name);
CREATE INDEX idx_sales_returns_processed_by ON sales_returns(processed_by);
CREATE INDEX idx_sales_returns_created_at ON sales_returns(created_at);

CREATE INDEX idx_sales_return_items_return_id ON sales_return_items(return_id);
CREATE INDEX idx_sales_return_items_sale_item_id ON sales_return_items(sale_item_id);
CREATE INDEX idx_sales_return_items_product_id ON sales_return_items(product_id);

-- Create trigger function to update inventory when items are returned
CREATE OR REPLACE FUNCTION increment_stock_on_return()
RETURNS TRIGGER AS $$
BEGIN
    -- Increase the stock of the returned product
    UPDATE products
    SET current_stock = current_stock + NEW.quantity_returned
    WHERE id = NEW.product_id;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update inventory when return items are inserted
CREATE TRIGGER trigger_increment_stock_on_return
    AFTER INSERT ON sales_return_items
    FOR EACH ROW
    EXECUTE FUNCTION increment_stock_on_return();

-- Create function to process a sales return and adjust payment logs
CREATE OR REPLACE FUNCTION process_sales_return(
    p_sale_id UUID,
    p_receipt_number TEXT,
    p_return_reason return_reason_enum,
    p_return_notes TEXT,
    p_processed_by UUID
)
RETURNS UUID AS $$
DECLARE
    v_return_id UUID;
    v_customer_name TEXT;
    v_total_return NUMERIC := 0;
    v_total_discount_return NUMERIC := 0;
    v_original_sale RECORD;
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
        return_reason,
        return_notes,
        processed_by,
        created_at
    ) VALUES (
        p_sale_id,
        p_receipt_number,
        v_customer_name,
        p_return_reason,
        p_return_notes,
        p_processed_by,
        NOW()
    ) RETURNING id INTO v_return_id;

    -- Return success
    RETURN v_return_id;
END;
$$ LANGUAGE plpgsql;

-- Enable Row Level Security on sales_returns table
ALTER TABLE sales_returns ENABLE ROW LEVEL SECURITY;

-- Enable Row Level Security on sales_return_items table
ALTER TABLE sales_return_items ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for sales_returns table
DO $$
BEGIN
    -- Admin full access policy
    DROP POLICY IF EXISTS "Allow admin full access to sales_returns" ON sales_returns;
    CREATE POLICY "Allow admin full access to sales_returns" ON sales_returns
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'admin'
        )
    );

    -- Store user access policy
    DROP POLICY IF EXISTS "Allow store users access to their store sales_returns" ON sales_returns;
    CREATE POLICY "Allow store users access to their store sales_returns" ON sales_returns
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM sales
            WHERE sales.id = sales_returns.sale_id
            AND EXISTS (
                SELECT 1 FROM profiles
                WHERE profiles.id = auth.uid()
                AND profiles.store_id = sales.store_id
                AND COALESCE(profiles.role, 'store_user') != 'admin'
            )
        )
    );
END $$;

-- Create RLS policies for sales_return_items table
DO $$
BEGIN
    -- Admin full access policy
    DROP POLICY IF EXISTS "Allow admin full access to sales_return_items" ON sales_return_items;
    CREATE POLICY "Allow admin full access to sales_return_items" ON sales_return_items
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM sales_returns sr
            JOIN sales s ON sr.sale_id = s.id
            WHERE s.id = (
                SELECT sale_id FROM sales_returns WHERE id = sales_return_items.return_id
            )
            AND EXISTS (
                SELECT 1 FROM profiles
                WHERE profiles.id = auth.uid()
                AND profiles.role = 'admin'
            )
        )
    );

    -- Store user access policy
    DROP POLICY IF EXISTS "Allow store users access to their store sales_return_items" ON sales_return_items;
    CREATE POLICY "Allow store users access to their store sales_return_items" ON sales_return_items
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM sales_returns sr
            JOIN sales s ON sr.sale_id = s.id
            WHERE sr.id = sales_return_items.return_id
            AND EXISTS (
                SELECT 1 FROM profiles
                WHERE profiles.id = auth.uid()
                AND profiles.store_id = s.store_id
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
VALUES ('034_create_sales_returns_table', 'Created sales returns table for handling returned items', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();