-- Migration: Fix customers table structure and ensure all required columns exist
-- Description: Fixes the customers table to ensure all required columns exist with correct types
-- Date: 2026-01-29

-- Add missing email column if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'customers' AND column_name = 'email') THEN
        ALTER TABLE customers ADD COLUMN email TEXT;
    END IF;
END $$;

-- Add missing address column if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'customers' AND column_name = 'address') THEN
        ALTER TABLE customers ADD COLUMN address TEXT;
    END IF;
END $$;

-- Add missing total_spent column if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'customers' AND column_name = 'total_spent') THEN
        ALTER TABLE customers ADD COLUMN total_spent NUMERIC DEFAULT 0;
    ELSIF (SELECT data_type FROM information_schema.columns
           WHERE table_name = 'customers' AND column_name = 'total_spent') = 'text' THEN
        -- If it exists but as text, alter it to numeric
        ALTER TABLE customers ALTER COLUMN total_spent TYPE NUMERIC USING total_spent::NUMERIC;
    END IF;
END $$;

-- Add missing total_credit_due column if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'customers' AND column_name = 'total_credit_due') THEN
        ALTER TABLE customers ADD COLUMN total_credit_due NUMERIC DEFAULT 0;
    ELSIF (SELECT data_type FROM information_schema.columns
           WHERE table_name = 'customers' AND column_name = 'total_credit_due') = 'text' THEN
        -- If it exists but as text, alter it to numeric
        ALTER TABLE customers ALTER COLUMN total_credit_due TYPE NUMERIC USING total_credit_due::NUMERIC;
    END IF;
END $$;

-- Add missing created_at column if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'customers' AND column_name = 'created_at') THEN
        ALTER TABLE customers ADD COLUMN created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
    END IF;
END $$;

-- Add missing updated_at column if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'customers' AND column_name = 'updated_at') THEN
        ALTER TABLE customers ADD COLUMN updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
    END IF;
END $$;

-- Ensure the sales table has customer_id column
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'sales' AND column_name = 'customer_id') THEN
        ALTER TABLE sales ADD COLUMN customer_id UUID REFERENCES customers(id) ON DELETE SET NULL;
    END IF;
END $$;

-- Ensure the trigger exists for updating updated_at
DO $$
BEGIN
    -- Create or replace the function
    CREATE OR REPLACE FUNCTION update_updated_at_column()
    RETURNS TRIGGER AS $$
    BEGIN
        NEW.updated_at = NOW();
        RETURN NEW;
    END;
    $$ language 'plpgsql';

    -- Check if trigger exists, drop and recreate if needed
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_customers_updated_at') THEN
        CREATE TRIGGER update_customers_updated_at
            BEFORE UPDATE ON customers
            FOR EACH ROW
            EXECUTE FUNCTION update_updated_at_column();
    END IF;
END $$;

-- Ensure RLS policies exist
DO $$
BEGIN
    -- Drop existing policies if they exist (to recreate them cleanly)
    DROP POLICY IF EXISTS customers_select_policy ON customers;
    DROP POLICY IF EXISTS customers_insert_policy ON customers;
    DROP POLICY IF EXISTS customers_update_policy ON customers;
    DROP POLICY IF EXISTS customers_delete_policy ON customers;

    -- Recreate RLS policies
    CREATE POLICY customers_select_policy ON customers FOR SELECT TO authenticated
        USING (
            store_id IN (
                SELECT store_id FROM profiles WHERE id = auth.uid()
            )
        );

    CREATE POLICY customers_insert_policy ON customers FOR INSERT TO authenticated
        WITH CHECK (
            store_id IN (
                SELECT store_id FROM profiles WHERE id = auth.uid()
            )
        );

    CREATE POLICY customers_update_policy ON customers FOR UPDATE TO authenticated
        USING (
            store_id IN (
                SELECT store_id FROM profiles WHERE id = auth.uid()
            )
        );

    CREATE POLICY customers_delete_policy ON customers FOR DELETE TO authenticated
        USING (
            store_id IN (
                SELECT store_id FROM profiles WHERE id = auth.uid()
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
VALUES ('057_fix_customers_table_structure', 'Fixed customers table structure and ensured all required columns exist', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();