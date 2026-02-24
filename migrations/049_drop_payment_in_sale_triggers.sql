-- Migration: Drop Payment In Triggers
-- Description: Drops the triggers on the sales table that automatically populated and updated payment_in_log since it overwrote individual installment values and duplicated totals.
-- Date: 2026-02-20
-- Author: Antigravity

-- Drop the triggers that corrupt the ledger
DROP TRIGGER IF EXISTS trigger_update_payment_in_from_sale ON sales;
DROP TRIGGER IF EXISTS trigger_create_payment_in_from_sale ON sales;

-- Drop the corresponding trigger functions to clean up the DB schema
DROP FUNCTION IF EXISTS update_payment_in_from_sale();
DROP FUNCTION IF EXISTS create_payment_in_from_sale();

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
VALUES ('049_drop_payment_in_sale_triggers', 'Dropped automatic triggers for payment_in_log that overwrote explicit ledger insertions', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();
