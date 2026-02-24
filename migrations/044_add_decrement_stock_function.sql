-- Migration: Add decrement_stock function for sales processing
-- Description: Creates the missing decrement_stock function to properly reduce inventory when sales are made
-- Date: 2026-01-25
-- Author: Claude Code

-- Create the decrement_stock function to reduce inventory when sales are processed
CREATE OR REPLACE FUNCTION decrement_stock(p_id UUID, qty INTEGER)
RETURNS void AS $$
BEGIN
    -- Update the product's current stock by reducing the sold quantity
    UPDATE products
    SET current_stock = current_stock - qty
    WHERE id = p_id
    -- Only update if we have enough stock to sell
    AND current_stock >= qty;

    -- Check if the update happened
    IF NOT FOUND THEN
        -- If no rows were updated, it means there wasn't enough stock
        RAISE EXCEPTION 'Insufficient stock for product ID: %, requested: %, available: %',
               p_id, qty,
               (SELECT COALESCE(current_stock, 0) FROM products WHERE id = p_id);
    END IF;
END;
$$ LANGUAGE plpgsql;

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
VALUES ('044_add_decrement_stock_function', 'Added decrement_stock function for sales processing', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();