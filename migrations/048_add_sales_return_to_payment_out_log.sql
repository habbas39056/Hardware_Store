-- Migration: Add sales_return_id to payment_out_log table for tracking customer refunds
-- Description: Extends payment_out_log to track sales returns (money refunded to customers)
-- Date: 2026-01-26
-- Author: Claude Code

-- Add sales_return_id column to link to sales returns
ALTER TABLE payment_out_log ADD COLUMN IF NOT EXISTS sales_return_id UUID REFERENCES sales_returns(id);

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_payment_out_log_sales_return_id ON payment_out_log(sales_return_id);

-- Note: We're not using a trigger for this since the application code handles it.
-- The trigger approach can cause issues with transaction handling.
-- The sales return page already handles creating payment_out_log entries manually.

-- Update RLS policies to include access based on sales returns
DO $$
BEGIN
    -- Update store user access policy to include sales returns
    DROP POLICY IF EXISTS "Allow store users access to their store payment_out_log" ON payment_out_log;
    CREATE POLICY "Allow store users access to their store payment_out_log" ON payment_out_log
    FOR ALL TO authenticated
    USING (
        -- Access through GRNs (existing logic)
        (
            grn_id IS NOT NULL
            AND EXISTS (
                SELECT 1 FROM grns
                WHERE grns.id = payment_out_log.grn_id
                AND EXISTS (
                    SELECT 1 FROM profiles
                    WHERE profiles.id = auth.uid()
                    AND profiles.store_id = grns.store_id
                    AND COALESCE(profiles.role, 'store_user') != 'admin'
                )
            )
        )
        OR
        -- Access through sales returns (new logic)
        (
            sales_return_id IS NOT NULL
            AND EXISTS (
                SELECT 1 FROM sales_returns sr
                JOIN sales s ON sr.sale_id = s.id
                WHERE sr.id = payment_out_log.sales_return_id
                AND EXISTS (
                    SELECT 1 FROM profiles
                    WHERE profiles.id = auth.uid()
                    AND profiles.store_id = s.store_id
                    AND COALESCE(profiles.role, 'store_user') != 'admin'
                )
            )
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
VALUES ('048_add_sales_return_to_payment_out_log', 'Added sales_return_id to payment_out_log for tracking customer refunds', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();