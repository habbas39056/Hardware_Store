-- Migration: Add sale approvals tracking table
-- Description: Create table to track cashier and warehouse approvals for sales
-- Date: 2026-01-17
-- Author: Claude Code

-- Create ENUM type for approval status
CREATE TYPE approval_status_enum AS ENUM ('pending', 'approved', 'rejected');

-- Create sale_approvals table to track approvals by cashier and warehouse
CREATE TABLE sale_approvals (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    sale_id UUID NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
    approver_type VARCHAR(20) NOT NULL CHECK (approver_type IN ('cashier', 'warehouse')), -- Type of approver
    approver_id UUID NOT NULL REFERENCES profiles(id), -- ID of the user approving
    approval_status approval_status_enum DEFAULT 'pending',
    approval_notes TEXT, -- Optional notes about the approval
    approved_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add indexes for performance
CREATE INDEX idx_sale_approvals_sale_id ON sale_approvals(sale_id);
CREATE INDEX idx_sale_approvals_approver_type ON sale_approvals(approver_type);
CREATE INDEX idx_sale_approvals_approver_id ON sale_approvals(approver_id);
CREATE INDEX idx_sale_approvals_approval_status ON sale_approvals(approval_status);
CREATE INDEX idx_sale_approvals_created_at ON sale_approvals(created_at);

-- Enable Row Level Security on sale_approvals table
ALTER TABLE sale_approvals ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for sale_approvals table
DO $$
BEGIN
    -- Admin full access policy
    DROP POLICY IF EXISTS "Allow admin full access to sale_approvals" ON sale_approvals;
    CREATE POLICY "Allow admin full access to sale_approvals" ON sale_approvals
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'admin'
        )
    );

    -- Cashier access policy - can access approvals for sales in their assigned store
    DROP POLICY IF EXISTS "Allow cashier access to sale_approvals for their store" ON sale_approvals;
    CREATE POLICY "Allow cashier access to sale_approvals for their store" ON sale_approvals
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'cashier'
            AND profiles.store_id = (
                SELECT s.store_id FROM sales s WHERE s.id = sale_approvals.sale_id
            )
        )
    );

    -- Warehouse user access policy - can access approvals for sales in their assigned store
    DROP POLICY IF EXISTS "Allow warehouse access to sale_approvals for their store" ON sale_approvals;
    CREATE POLICY "Allow warehouse access to sale_approvals for their store" ON sale_approvals
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'warehouse'
            AND profiles.store_id = (
                SELECT s.store_id FROM sales s WHERE s.id = sale_approvals.sale_id
            )
        )
    );

    -- Store user access policy - can access approvals for sales in their store
    DROP POLICY IF EXISTS "Allow store users access to their store sale_approvals" ON sale_approvals;
    CREATE POLICY "Allow store users access to their store sale_approvals" ON sale_approvals
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.store_id = (
                SELECT s.store_id FROM sales s WHERE s.id = sale_approvals.sale_id
            )
            AND COALESCE(profiles.role, 'store_user') != 'admin'
        )
    );
END $$;

-- Add columns to sales table to track approval status
ALTER TABLE sales ADD COLUMN IF NOT EXISTS cashier_approved BOOLEAN DEFAULT FALSE;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS warehouse_approved BOOLEAN DEFAULT FALSE;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS sale_status VARCHAR(20) DEFAULT 'pending' CHECK (sale_status IN ('pending', 'cashier_pending', 'warehouse_pending', 'processing', 'completed', 'cancelled'));

-- Update existing sales to set initial status
UPDATE sales SET sale_status = 'completed' WHERE sale_status IS NULL OR sale_status = '';

-- Create a trigger function to update sale status based on approvals
CREATE OR REPLACE FUNCTION update_sale_status()
RETURNS TRIGGER AS $$
BEGIN
    -- Update sale status based on approval records
    UPDATE sales SET
        cashier_approved = (
            SELECT COUNT(*) > 0
            FROM sale_approvals sa
            WHERE sa.sale_id = sales.id
            AND sa.approver_type = 'cashier'
            AND sa.approval_status = 'approved'
        ),
        warehouse_approved = (
            SELECT COUNT(*) > 0
            FROM sale_approvals sa
            WHERE sa.sale_id = sales.id
            AND sa.approver_type = 'warehouse'
            AND sa.approval_status = 'approved'
        )
    WHERE sales.id = NEW.sale_id;

    -- Update sale status based on approvals
    UPDATE sales SET
        sale_status = CASE
            WHEN (
                SELECT COUNT(*) > 0
                FROM sale_approvals sa
                WHERE sa.sale_id = sales.id
                AND sa.approver_type = 'cashier'
                AND sa.approval_status = 'approved'
            ) AND (
                SELECT COUNT(*) > 0
                FROM sale_approvals sa
                WHERE sa.sale_id = sales.id
                AND sa.approver_type = 'warehouse'
                AND sa.approval_status = 'approved'
            ) THEN 'completed'
            WHEN (
                SELECT COUNT(*) > 0
                FROM sale_approvals sa
                WHERE sa.sale_id = sales.id
                AND sa.approver_type = 'cashier'
                AND sa.approval_status = 'approved'
            ) AND (
                SELECT COUNT(*) = 0
                FROM sale_approvals sa
                WHERE sa.sale_id = sales.id
                AND sa.approver_type = 'warehouse'
            ) THEN 'warehouse_pending'
            WHEN (
                SELECT COUNT(*) > 0
                FROM sale_approvals sa
                WHERE sa.sale_id = sales.id
                AND sa.approver_type = 'warehouse'
                AND sa.approval_status = 'approved'
            ) AND (
                SELECT COUNT(*) = 0
                FROM sale_approvals sa
                WHERE sa.sale_id = sales.id
                AND sa.approver_type = 'cashier'
            ) THEN 'cashier_pending'
            ELSE 'pending'
        END
    WHERE sales.id = NEW.sale_id;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to update sale status when approval is inserted or updated
CREATE TRIGGER trigger_update_sale_status
    AFTER INSERT OR UPDATE ON sale_approvals
    FOR EACH ROW
    EXECUTE FUNCTION update_sale_status();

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
VALUES ('028_add_sale_approvals_table', 'Added sale approvals tracking table for cashier and warehouse roles', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();