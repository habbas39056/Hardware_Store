-- Migration: Fix customers table - handle existing policies
-- Description: Handles the case where policies already exist
-- Date: 2026-01-29

-- Drop existing policies if they exist (to recreate them cleanly)
DROP POLICY IF EXISTS customers_select_policy ON customers;
DROP POLICY IF EXISTS customers_insert_policy ON customers;
DROP POLICY IF EXISTS customers_update_policy ON customers;
DROP POLICY IF EXISTS customers_delete_policy ON customers;

-- Recreate RLS policies
-- Customers can be viewed by users belonging to the same store
CREATE POLICY customers_select_policy ON customers FOR SELECT TO authenticated
    USING (
        store_id IN (
            SELECT store_id FROM profiles WHERE id = auth.uid()
        )
    );

-- Customers can be inserted by users belonging to the same store
CREATE POLICY customers_insert_policy ON customers FOR INSERT TO authenticated
    WITH CHECK (
        store_id IN (
            SELECT store_id FROM profiles WHERE id = auth.uid()
        )
    );

-- Customers can be updated by users belonging to the same store
CREATE POLICY customers_update_policy ON customers FOR UPDATE TO authenticated
    USING (
        store_id IN (
            SELECT store_id FROM profiles WHERE id = auth.uid()
        )
    );

-- Customers can be deleted by users belonging to the same store
CREATE POLICY customers_delete_policy ON customers FOR DELETE TO authenticated
    USING (
        store_id IN (
            SELECT store_id FROM profiles WHERE id = auth.uid()
        )
    );

-- Add comment to explain the purpose of the table
COMMENT ON TABLE customers IS 'Table to store customer information linked to specific stores';
COMMENT ON COLUMN customers.total_spent IS 'Total amount spent by the customer';
COMMENT ON COLUMN customers.total_credit_due IS 'Total credit amount owed by the customer';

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
VALUES ('054_fix_existing_customer_policies', 'Fixed existing customer policies that were duplicated', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();