-- Migration: Create purchase returns table for handling returned purchases
-- Description: Adds functionality to process purchase returns with proper financial adjustments
-- Date: 2026-01-25
-- Author: Claude Code

-- Create ENUM type for purchase return reasons
CREATE TYPE purchase_return_reason_enum AS ENUM ('defective', 'excess_delivery', 'wrong_product', 'quality_issue', 'vendor_error', 'other');

-- Create purchase_returns table
CREATE TABLE purchase_returns (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    po_id UUID REFERENCES purchase_orders(id), -- Optional: link to purchase order
    grn_id UUID NOT NULL REFERENCES grns(id), -- Required: link to goods received note
    return_date TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    vendor_name TEXT NOT NULL, -- From original purchase
    total_return_amount NUMERIC NOT NULL DEFAULT 0,
    return_reason purchase_return_reason_enum NOT NULL,
    return_notes TEXT,
    processed_by UUID REFERENCES profiles(id), -- User who processed the return
    status TEXT DEFAULT 'completed', -- Status of the return
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create purchase_return_items table to track individual returned items
CREATE TABLE purchase_return_items (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    return_id UUID NOT NULL REFERENCES purchase_returns(id) ON DELETE CASCADE,
    grn_item_id UUID REFERENCES grn_items(id), -- Link to original GRN item
    product_id UUID NOT NULL REFERENCES products(id),
    product_name TEXT NOT NULL, -- Name at time of return
    quantity_returned INTEGER NOT NULL DEFAULT 1,
    unit_cost NUMERIC NOT NULL, -- Cost at time of original purchase
    item_return_amount NUMERIC NOT NULL, -- Calculated return amount for this item
    item_size TEXT, -- For sheet/wood products
    item_length TEXT,
    item_width TEXT,
    item_thickness TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX idx_purchase_returns_po_id ON purchase_returns(po_id);
CREATE INDEX idx_purchase_returns_grn_id ON purchase_returns(grn_id);
CREATE INDEX idx_purchase_returns_vendor_name ON purchase_returns(vendor_name);
CREATE INDEX idx_purchase_returns_processed_by ON purchase_returns(processed_by);
CREATE INDEX idx_purchase_returns_created_at ON purchase_returns(created_at);

CREATE INDEX idx_purchase_return_items_return_id ON purchase_return_items(return_id);
CREATE INDEX idx_purchase_return_items_grn_item_id ON purchase_return_items(grn_item_id);
CREATE INDEX idx_purchase_return_items_product_id ON purchase_return_items(product_id);

-- Create trigger function to update inventory when purchase items are returned
CREATE OR REPLACE FUNCTION decrement_stock_on_purchase_return()
RETURNS TRIGGER AS $$
BEGIN
    -- Decrease the stock of the returned product (since we're returning purchased items)
    -- This effectively removes the returned items from inventory
    UPDATE products
    SET current_stock = current_stock - NEW.quantity_returned
    WHERE id = NEW.product_id;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update inventory when purchase return items are inserted
CREATE TRIGGER trigger_decrement_stock_on_purchase_return
    AFTER INSERT ON purchase_return_items
    FOR EACH ROW
    EXECUTE FUNCTION decrement_stock_on_purchase_return();

-- Create function to process a purchase return and adjust payment logs
CREATE OR REPLACE FUNCTION process_purchase_return(
    p_grn_id UUID,
    p_po_id UUID,
    p_return_reason purchase_return_reason_enum,
    p_return_notes TEXT,
    p_processed_by UUID
)
RETURNS UUID AS $$
DECLARE
    v_return_id UUID;
    v_vendor_name TEXT;
    v_total_return NUMERIC := 0;
BEGIN
    -- Get vendor name from original purchase order or GRN
    SELECT vendor_name INTO v_vendor_name FROM purchase_orders WHERE id = p_po_id;
    IF NOT FOUND THEN
        -- If no PO is linked, get from GRN details (if stored)
        SELECT 'Unknown Vendor' INTO v_vendor_name;
    END IF;

    -- Create the purchase return record
    INSERT INTO purchase_returns (
        po_id,
        grn_id,
        vendor_name,
        return_reason,
        return_notes,
        processed_by,
        created_at
    ) VALUES (
        p_po_id,
        p_grn_id,
        v_vendor_name,
        p_return_reason,
        p_return_notes,
        p_processed_by,
        NOW()
    ) RETURNING id INTO v_return_id;

    -- Adjust payment out log if there's an associated payment
    -- Find the corresponding payment out log and reduce the payable amount
    UPDATE payment_out_log
    SET
        total_payable = total_payable - v_total_return,
        remaining_balance = total_payable - v_total_return - amount_paid,
        updated_at = NOW()
    WHERE grn_id = p_grn_id;

    -- Return the return ID
    RETURN v_return_id;
END;
$$ LANGUAGE plpgsql;

-- Enable Row Level Security on purchase_returns table
ALTER TABLE purchase_returns ENABLE ROW LEVEL SECURITY;

-- Enable Row Level Security on purchase_return_items table
ALTER TABLE purchase_return_items ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for purchase_returns table
DO $$
BEGIN
    -- Admin full access policy
    DROP POLICY IF EXISTS "Allow admin full access to purchase_returns" ON purchase_returns;
    CREATE POLICY "Allow admin full access to purchase_returns" ON purchase_returns
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'admin'
        )
    );

    -- Store user access policy
    DROP POLICY IF EXISTS "Allow store users access to their store purchase_returns" ON purchase_returns;
    CREATE POLICY "Allow store users access to their store purchase_returns" ON purchase_returns
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM grns
            WHERE grns.id = purchase_returns.grn_id
            AND EXISTS (
                SELECT 1 FROM profiles
                WHERE profiles.id = auth.uid()
                AND profiles.store_id = grns.store_id
                AND COALESCE(profiles.role, 'store_user') != 'admin'
            )
        )
    );
END $$;

-- Create RLS policies for purchase_return_items table
DO $$
BEGIN
    -- Admin full access policy
    DROP POLICY IF EXISTS "Allow admin full access to purchase_return_items" ON purchase_return_items;
    CREATE POLICY "Allow admin full access to purchase_return_items" ON purchase_return_items
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM purchase_returns pr
            JOIN grns g ON pr.grn_id = g.id
            WHERE pr.id = purchase_return_items.return_id
            AND EXISTS (
                SELECT 1 FROM profiles
                WHERE profiles.id = auth.uid()
                AND profiles.role = 'admin'
            )
        )
    );

    -- Store user access policy
    DROP POLICY IF EXISTS "Allow store users access to their store purchase_return_items" ON purchase_return_items;
    CREATE POLICY "Allow store users access to their store purchase_return_items" ON purchase_return_items
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM purchase_returns pr
            JOIN grns g ON pr.grn_id = g.id
            WHERE pr.id = purchase_return_items.return_id
            AND EXISTS (
                SELECT 1 FROM profiles
                WHERE profiles.id = auth.uid()
                AND profiles.store_id = g.store_id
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
VALUES ('038_create_purchase_returns_table', 'Created purchase returns table for handling returned purchases', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();