-- Fix RLS policy to ensure store users can update sales
-- The issue may be that the USING policy works for SELECT but not UPDATE due to missing WITH CHECK

-- First, let's make sure RLS is enabled
ALTER TABLE sales ENABLE ROW LEVEL SECURITY;

-- Drop existing store user policy
DROP POLICY IF EXISTS "Allow store users access to their store sales" ON sales;

-- Create a new policy that explicitly allows store users to update their sales
-- USING clause: which existing rows can be accessed for UPDATE/DELETE
-- WITH CHECK clause: which new values can be inserted/updated
CREATE POLICY "Allow store users access to their store sales" ON sales
FOR ALL TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM profiles
        WHERE profiles.id = auth.uid()
        AND profiles.store_id = sales.store_id
        AND COALESCE(profiles.role, 'store_user') != 'admin'
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM profiles
        WHERE profiles.id = auth.uid()
        AND profiles.store_id = NEW.store_id
        AND COALESCE(profiles.role, 'store_user') != 'admin'
    )
);

-- Also make sure the admin policy is properly set
DROP POLICY IF EXISTS "Allow admin full access to sales" ON sales;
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
        SELECT 1 FROM profiles
        WHERE profiles.id = auth.uid()
        AND profiles.role = 'admin'
    )
);