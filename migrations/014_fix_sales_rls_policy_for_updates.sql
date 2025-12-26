-- Fix the RLS policy to ensure proper access for updating sales
-- The original policy may have been too restrictive for UPDATE operations

-- Drop and recreate the store user policy to ensure it allows UPDATE operations properly
DROP POLICY IF EXISTS "Allow store users access to their store sales" ON sales;

-- Create policy that allows store users to access their store's sales
-- This policy should allow all operations (SELECT, INSERT, UPDATE, DELETE) for sales in their assigned store
CREATE POLICY "Allow store users access to their store sales" ON sales
FOR ALL TO authenticated  -- This means ALL operations (SELECT, INSERT, UPDATE, DELETE)
USING (
    EXISTS (
        SELECT 1 FROM profiles
        WHERE profiles.id = auth.uid()
        AND profiles.store_id = sales.store_id
        AND COALESCE(profiles.role, 'store_user') != 'admin'  -- Only non-admin users
    )
);

-- Ensure the admin policy still exists and allows all operations for admins
-- Drop and recreate to ensure it's properly configured
DROP POLICY IF EXISTS "Allow admin full access to sales" ON sales;

CREATE POLICY "Allow admin full access to sales" ON sales
FOR ALL TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM profiles
        WHERE profiles.id = auth.uid()
        AND profiles.role = 'admin'
    )
);