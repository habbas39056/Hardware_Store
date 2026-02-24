-- Migration: Add grn_return_id column to payment_out_log table
-- Description: Adds foreign key reference to purchase_returns table for GRN return refunds
-- Date: 2026-02-07
-- Author: Claude Code

-- Add grn_return_id column to payment_out_log table
ALTER TABLE payment_out_log 
ADD COLUMN grn_return_id UUID REFERENCES purchase_returns(id);

-- Create index for performance
CREATE INDEX idx_payment_out_log_grn_return_id ON payment_out_log(grn_return_id);

-- Update RLS policies if needed
-- The existing policies should still work since we're only adding a nullable column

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
VALUES ('039_add_grn_return_to_payment_out_log', 'Added grn_return_id column to payment_out_log table', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();