-- Migration: Add missing email and address columns to customers table
-- Description: Ensures customers table has all required columns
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
    END IF;
END $$;

-- Add missing total_credit_due column if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'customers' AND column_name = 'total_credit_due') THEN
        ALTER TABLE customers ADD COLUMN total_credit_due NUMERIC DEFAULT 0;
    END IF;
END $$;

-- Fix the typo in numeric columns if needed
-- Check if total_spent column exists and has incorrect type
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_name = 'customers' AND column_name = 'total_spent'
               AND data_type = 'text') THEN
        ALTER TABLE customers ALTER COLUMN total_spent TYPE NUMERIC USING total_spent::NUMERIC;
    END IF;
END $$;

-- Also ensure the sales table has customer_id column
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'sales' AND column_name = 'customer_id') THEN
        ALTER TABLE sales ADD COLUMN customer_id UUID REFERENCES customers(id) ON DELETE SET NULL;
    END IF;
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
VALUES ('056_add_missing_columns_to_customers', 'Added missing email, address, and financial columns to customers table', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();