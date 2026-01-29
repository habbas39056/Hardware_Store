-- Migration: Fix customer_id foreign key constraint and ensure data integrity
-- Description: Ensures proper foreign key relationship between sales and customers
-- Date: 2026-01-29

-- First, let's make sure we don't have any invalid customer_id references in sales table
-- Delete any sales records with customer_id that doesn't exist in customers table
DELETE FROM sales
WHERE customer_id IS NOT NULL
AND NOT EXISTS (
    SELECT 1 FROM customers
    WHERE customers.id = sales.customer_id
);

-- Ensure the foreign key constraint exists with proper ON DELETE SET NULL
-- This ensures that if a customer is deleted, the sales records remain but with customer_id set to NULL
ALTER TABLE sales
DROP CONSTRAINT IF EXISTS sales_customer_id_fkey;

ALTER TABLE sales
ADD CONSTRAINT sales_customer_id_fkey
FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL;

-- Create an index on customer_id for better performance
CREATE INDEX IF NOT EXISTS idx_sales_customer_id ON sales(customer_id);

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
VALUES ('053_fix_customer_sales_relationship', 'Fixed customer_id foreign key constraint in sales table', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();