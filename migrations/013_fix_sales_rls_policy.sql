-- Fix the RLS policy to allow both admins and store users to access sales from their store
-- The previous policy was incorrectly excluding admins from the store user policy

-- First, drop the incorrect store user policy
DROP POLICY IF EXISTS "Allow store users access to their store sales" ON sales;

-- Create the corrected policy that allows store users (but not admins - admins have their own policy)
CREATE POLICY "Allow store users access to their store sales" ON sales
FOR ALL TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM profiles
        WHERE profiles.id = auth.uid()
        AND profiles.store_id = sales.store_id
        AND COALESCE(profiles.role, 'store_user') = 'store_user'  -- Only store users, not admins
    )
);

-- Create a separate policy for admins to access sales from stores they're assigned to (if applicable)
-- Or modify the existing admin policy to be more comprehensive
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

-- Additionally, we need to create a policy for admins who might be assigned to a specific store
-- This would allow admins to access sales from stores they're assigned to
CREATE POLICY "Allow admin access to assigned store sales" ON sales
FOR ALL TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM profiles
        WHERE profiles.id = auth.uid()
        AND profiles.role = 'admin'
        AND profiles.store_id = sales.store_id  -- Admin can access sales from their assigned store
    )
);