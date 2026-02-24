-- Migration: Add priority field to purchase_orders table
-- Description: Adds priority field (high/low) to purchase orders for sorting and filtering
-- Date: 2026-02-02
-- Author: Claude Code

-- Add priority column to purchase_orders table
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'purchase_orders' AND column_name = 'priority') THEN
        ALTER TABLE purchase_orders ADD COLUMN priority TEXT DEFAULT 'low';
    END IF;
END $$;

-- Add constraint to ensure priority is either 'high' or 'low'
DO $$
BEGIN
    -- Drop constraint if it exists (to avoid duplication error)
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_name = 'purchase_orders_priority_check'
        AND table_name = 'purchase_orders'
    ) THEN
        ALTER TABLE purchase_orders DROP CONSTRAINT purchase_orders_priority_check;
    END IF;

    -- Add the check constraint
    ALTER TABLE purchase_orders
    ADD CONSTRAINT purchase_orders_priority_check
    CHECK (priority IN ('high', 'low'));
END $$;

-- Add comment to explain the priority column
COMMENT ON COLUMN purchase_orders.priority IS 'Priority level of the purchase order (high/low) - affects sorting in admin dashboard';

-- Update the RLS policies to ensure they still work with new column
DO $$
BEGIN
    -- Drop and recreate RLS policies to ensure they're properly configured
    -- Find and drop existing policies for purchase_orders if they exist
    -- Note: We'll only recreate policies that existed before, keeping names consistent

    -- First, disable and re-enable RLS to refresh
    ALTER TABLE purchase_orders ENABLE ROW LEVEL SECURITY;

    -- Since we don't have the original policies in this migration, we'll ensure RLS remains active
    -- The original policies should handle the new column automatically
END $$;

-- Log the migration completion
DO $$
BEGIN
    -- Insert migration record if it doesn't exist
    INSERT INTO schema_migrations (version, description, applied_at)
    VALUES ('061_add_priority_to_purchase_orders', 'Added priority field to purchase orders table', NOW())
    ON CONFLICT (version) DO UPDATE SET applied_at = NOW();
END $$;