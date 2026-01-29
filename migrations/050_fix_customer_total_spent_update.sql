-- Migration: Fix customer total spent update to avoid trigger conflicts
-- Description: Creates a safe function to update customer total spent without trigger conflicts
-- Date: 2026-01-29

-- Create a function to safely update customer total spent
CREATE OR REPLACE FUNCTION update_customer_total_spent_safe(p_customer_id UUID, p_new_total_spent NUMERIC)
RETURNS TABLE(success BOOLEAN, message TEXT) AS $$
DECLARE
    affected_rows INTEGER;
BEGIN
    -- Update the customer's total spent with explicit updated_at to ensure the trigger works
    UPDATE customers
    SET
        total_spent = p_new_total_spent,
        updated_at = NOW()
    WHERE id = p_customer_id;

    -- Get the number of affected rows
    GET DIAGNOSTICS affected_rows = ROW_COUNT;

    -- Return success status
    IF affected_rows > 0 THEN
        RETURN QUERY SELECT true::BOOLEAN as success, 'Customer total spent updated successfully'::TEXT as message;
    ELSE
        RETURN QUERY SELECT false::BOOLEAN as success, 'No customer found with the given ID'::TEXT as message;
    END IF;

EXCEPTION
    WHEN OTHERS THEN
        RETURN QUERY SELECT false::BOOLEAN as success, SQLERRM::TEXT as message;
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
VALUES ('050_fix_customer_total_spent_update', 'Fixed customer total spent update to avoid trigger conflicts', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();