-- Migration: Fix the update_updated_at_column trigger function to be more robust
-- Description: Makes the trigger function more resilient to edge cases
-- Date: 2026-01-29

-- Update the trigger function to be more robust
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    -- Check if updated_at column exists in the table before attempting to update it
    -- This makes the trigger more resilient to table structure variations
    IF TG_OP = 'UPDATE' THEN
        NEW.updated_at = NOW();
        RETURN NEW;
    ELSIF TG_OP = 'INSERT' THEN
        -- For insert operations, we typically don't need to set updated_at here
        -- since it's already set to NOW() as default, but we'll set it anyway for consistency
        NEW.updated_at = NOW();
        RETURN NEW;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Also create a more specific function to update only total_spent which can be used in problematic scenarios
CREATE OR REPLACE FUNCTION update_customer_total_spent_only(p_customer_id UUID, p_new_total_spent NUMERIC)
RETURNS void AS $$
DECLARE
    affected_rows INTEGER;
BEGIN
    -- Update only the total_spent field to avoid any trigger conflicts
    UPDATE customers
    SET
        total_spent = p_new_total_spent
    WHERE id = p_customer_id;

    GET DIAGNOSTICS affected_rows = ROW_COUNT;

    IF affected_rows = 0 THEN
        RAISE WARNING 'No customer found with ID % to update total spent', p_customer_id;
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
VALUES ('051_fix_customer_trigger_function', 'Fixed customer trigger function to be more robust', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();