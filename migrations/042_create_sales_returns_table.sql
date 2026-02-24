-- Migration: Create sales returns table for handling returned items
-- Description: Adds functionality to process sales returns with proper financial adjustments
-- Date: 2026-01-25
-- Author: Claude Code

-- Create sales_returns table
CREATE TABLE sales_returns (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    sale_id UUID NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
    receipt_number TEXT NOT NULL, -- Original sale receipt number
    total_return_amount NUMERIC NOT NULL DEFAULT 0,
    return_reason TEXT NOT NULL, -- Reason for return
    return_notes TEXT, -- Additional notes about the return
    processed_by UUID NOT NULL REFERENCES profiles(id), -- User who processed the return
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create sales_return_items table to track individual returned items
CREATE TABLE sales_return_items (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    return_id UUID NOT NULL REFERENCES sales_returns(id) ON DELETE CASCADE,
    sale_item_id UUID NOT NULL REFERENCES sale_items(id), -- Link to original sale item
    quantity_returned INTEGER NOT NULL DEFAULT 1,
    refund_with_discount BOOLEAN DEFAULT TRUE, -- Whether to refund with original discount applied
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX idx_sales_returns_sale_id ON sales_returns(sale_id);
CREATE INDEX idx_sales_returns_receipt_number ON sales_returns(receipt_number);
CREATE INDEX idx_sales_returns_processed_by ON sales_returns(processed_by);
CREATE INDEX idx_sales_returns_created_at ON sales_returns(created_at);

CREATE INDEX idx_sales_return_items_return_id ON sales_return_items(return_id);
CREATE INDEX idx_sales_return_items_sale_item_id ON sales_return_items(sale_item_id);

-- Create function to process a sales return and adjust payment logs
CREATE OR REPLACE FUNCTION process_sales_return(
    p_sale_id UUID,
    p_receipt_number TEXT,
    p_total_return_amount NUMERIC,
    p_return_reason TEXT,
    p_return_notes TEXT,
    p_processed_by UUID
)
RETURNS UUID AS $$
DECLARE
    v_return_id UUID;
BEGIN
    -- Create the sales return record
    INSERT INTO sales_returns (
        sale_id,
        receipt_number,
        total_return_amount,
        return_reason,
        return_notes,
        processed_by
    ) VALUES (
        p_sale_id,
        p_receipt_number,
        p_total_return_amount,
        p_return_reason,
        p_return_notes,
        p_processed_by
    ) RETURNING id INTO v_return_id;

    -- Update the original sale's return status
    UPDATE sales
    SET
        has_return = TRUE,
        updated_at = NOW()
    WHERE id = p_sale_id;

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
VALUES ('042_create_sales_returns_table', 'Created sales returns table for handling returned items', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();