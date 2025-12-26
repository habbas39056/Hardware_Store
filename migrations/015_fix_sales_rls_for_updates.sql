-- Fix RLS policies to ensure store users can update their sales
-- This addresses both USING and WITH CHECK policies for UPDATE operations

-- Drop existing policies
DROP POLICY IF EXISTS "Allow store users access to their store sales" ON sales;
DROP POLICY IF EXISTS "Allow admin full access to sales" ON sales;

-- Create policy for store users that allows all operations
-- USING clause controls which rows can be accessed (for SELECT, UPDATE, DELETE)
-- WITH CHECK clause controls which values can be inserted/updated (for INSERT, UPDATE)
CREATE POLICY "Allow store users access to their store sales" ON sales
FOR ALL TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM profiles
        WHERE profiles.id = auth.uid()
        AND profiles.store_id = sales.store_id
        AND COALESCE(profiles.role, 'store_user') != 'admin'  -- Only non-admin users
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM profiles p
        WHERE p.id = auth.uid()
        AND p.store_id = NEW.store_id  -- NEW refers to the new row values in INSERT/UPDATE
        AND COALESCE(p.role, 'store_user') != 'admin'  -- Only non-admin users
    )
);

-- Create policy for admins that allows all operations
CREATE POLICY "Allow admin full access to sales" ON sales
FOR ALL TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM profiles
        WHERE profiles.id = auth.uid()
        AND profiles.role = 'admin'
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM profiles p
        WHERE p.id = auth.uid()
        AND p.role = 'admin'
    )
);