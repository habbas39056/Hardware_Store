-- Migration: Add PO number field to purchase_orders table
-- Description: Add a human-readable PO number field that follows the format 1[DD/MM/YYYY]
-- Date: 2026-01-16
-- Author: Claude Code

-- Add po_number column to purchase_orders table
ALTER TABLE purchase_orders ADD COLUMN IF NOT EXISTS po_number TEXT;

-- Create a unique index to ensure PO numbers are unique
CREATE UNIQUE INDEX IF NOT EXISTS idx_purchase_orders_po_number ON purchase_orders(po_number);

-- Update the purchase_orders table to add the status that was referenced in migration 020
DO $$
BEGIN
    -- Check if the enum already exists
    IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_enum e ON t.oid = e.enumtypid WHERE t.typname = 'purchase_order_status_enum') THEN
        CREATE TYPE purchase_order_status_enum AS ENUM ('pending', 'admin_reviewed', 'store_accepted', 'shipped', 'partial_received', 'completed');
    END IF;

    -- Check if the enum already has the needed values
    IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_enum e ON t.oid = e.enumtypid WHERE t.typname = 'purchase_order_status_enum' AND e.enumlabel = 'partially_received') THEN
        ALTER TYPE purchase_order_status_enum ADD VALUE IF NOT EXISTS 'partially_received';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_enum e ON t.oid = e.enumtypid WHERE t.typname = 'purchase_order_status_enum' AND e.enumlabel = 'received') THEN
        ALTER TYPE purchase_order_status_enum ADD VALUE IF NOT EXISTS 'received';
    END IF;
END $$;

-- Update the purchase_orders table to use the enum type
ALTER TABLE purchase_orders ALTER COLUMN status SET DATA TYPE purchase_order_status_enum
    USING CASE
        WHEN status = 'partially_received' THEN 'partial_received'::purchase_order_status_enum
        WHEN status = 'received' THEN 'completed'::purchase_order_status_enum
        ELSE status::purchase_order_status_enum
    END;

-- Add a check constraint to ensure status values are valid
ALTER TABLE purchase_orders ADD CONSTRAINT chk_valid_status CHECK (status IN ('pending', 'admin_reviewed', 'store_accepted', 'shipped', 'partial_received', 'completed'));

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
VALUES ('021_add_po_number_field', 'Added PO number field to purchase_orders table', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();