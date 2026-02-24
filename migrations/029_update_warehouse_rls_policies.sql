-- Migration: Update RLS policies for warehouse users to access all stores
-- Description: Modify row-level security policies to allow warehouse users to access all store data
-- Date: 2026-01-17
-- Author: Claude Code

-- Update RLS policy for sales table to allow warehouse users to access all sales
DO $$
BEGIN
    -- Drop existing policies for sales table
    DROP POLICY IF EXISTS "Allow admin full access to sales" ON sales;
    DROP POLICY IF EXISTS "Allow store users access to their store sales" ON sales;

    -- Admin full access policy
    CREATE POLICY "Allow admin full access to sales" ON sales
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'admin'
        )
    );

    -- Store user access policy - can only access their store's sales
    CREATE POLICY "Allow store users access to their store sales" ON sales
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.store_id = sales.store_id
            AND profiles.role = 'store_user'
        )
    );

    -- Cashier access policy - can access sales for their assigned store
    CREATE POLICY "Allow cashier access to their store sales" ON sales
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'cashier'
            AND profiles.store_id = sales.store_id
        )
    );

    -- Warehouse access policy - can access sales for all stores
    CREATE POLICY "Allow warehouse access to all sales" ON sales
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'warehouse'
        )
    );
END $$;

-- Update RLS policy for sale_items table
DO $$
BEGIN
    -- Drop existing policies for sale_items table
    DROP POLICY IF EXISTS "Allow admin full access to sale_items" ON sale_items;
    DROP POLICY IF EXISTS "Allow store users access to their store sale_items" ON sale_items;

    -- Admin full access policy
    CREATE POLICY "Allow admin full access to sale_items" ON sale_items
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM sales
            WHERE sales.id = sale_items.sale_id
            AND EXISTS (
                SELECT 1 FROM profiles
                WHERE profiles.id = auth.uid()
                AND profiles.role = 'admin'
            )
        )
    );

    -- Store user access policy
    CREATE POLICY "Allow store users access to their store sale_items" ON sale_items
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM sales
            WHERE sales.id = sale_items.sale_id
            AND EXISTS (
                SELECT 1 FROM profiles
                WHERE profiles.id = auth.uid()
                AND profiles.store_id = sales.store_id
                AND profiles.role = 'store_user'
            )
        )
    );

    -- Cashier access policy
    CREATE POLICY "Allow cashier access to their store sale_items" ON sale_items
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM sales
            WHERE sales.id = sale_items.sale_id
            AND EXISTS (
                SELECT 1 FROM profiles
                WHERE profiles.id = auth.uid()
                AND profiles.role = 'cashier'
                AND profiles.store_id = sales.store_id
            )
        )
    );

    -- Warehouse access policy
    CREATE POLICY "Allow warehouse access to all sale_items" ON sale_items
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM sales
            WHERE sales.id = sale_items.sale_id
            AND EXISTS (
                SELECT 1 FROM profiles
                WHERE profiles.id = auth.uid()
                AND profiles.role = 'warehouse'
            )
        )
    );
END $$;

-- Update RLS policy for sale_approvals table
DO $$
BEGIN
    -- Drop existing policies for sale_approvals table
    DROP POLICY IF EXISTS "Allow admin full access to sale_approvals" ON sale_approvals;
    DROP POLICY IF EXISTS "Allow cashier access to sale_approvals for their store" ON sale_approvals;
    DROP POLICY IF EXISTS "Allow warehouse access to sale_approvals for their store" ON sale_approvals;
    DROP POLICY IF EXISTS "Allow store users access to their store sale_approvals" ON sale_approvals;

    -- Admin full access policy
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

    -- Warehouse user access policy - can access approvals for all stores (since warehouse users access all sales)
    CREATE POLICY "Allow warehouse access to sale_approvals for all stores" ON sale_approvals
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'warehouse'
        )
    );

    -- Store user access policy - can access approvals for sales in their store
    CREATE POLICY "Allow store users access to their store sale_approvals" ON sale_approvals
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.store_id = (
                SELECT s.store_id FROM sales s WHERE s.id = sale_approvals.sale_id
            )
            AND profiles.role = 'store_user'
        )
    );
END $$;

-- Update RLS policy for products table to allow warehouse users to access all products
DO $$
BEGIN
    -- Drop existing policies for products table
    DROP POLICY IF EXISTS "Allow admin full access to products" ON products;
    DROP POLICY IF EXISTS "Allow store users access to their store products" ON products;

    -- Admin full access policy
    CREATE POLICY "Allow admin full access to products" ON products
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'admin'
        )
    );

    -- Store user access policy
    CREATE POLICY "Allow store users access to their store products" ON products
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.store_id = products.store_id
            AND profiles.role = 'store_user'
        )
    );

    -- Cashier access policy
    CREATE POLICY "Allow cashier access to their store products" ON products
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'cashier'
            AND profiles.store_id = products.store_id
        )
    );

    -- Warehouse access policy - can access products from all stores
    CREATE POLICY "Allow warehouse access to all products" ON products
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'warehouse'
        )
    );
END $$;

-- Update the profiles table to make store_id optional for warehouse users
-- This is already handled by the existing schema since store_id is nullable
-- But we'll update the application logic to allow warehouse users to have null store_id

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
VALUES ('029_update_warehouse_rls_policies', 'Updated RLS policies to allow warehouse users access to all stores', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();