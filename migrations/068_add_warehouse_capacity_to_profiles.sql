-- Migration: Add warehouse capacity field to profiles table
-- Description: Add a capacity field to store warehouse capacity information for warehouse users
-- Date: 2026-02-06
-- Author: Claude Code

-- Add nullable warehouse_capacity column to profiles table for warehouse users
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS warehouse_capacity INTEGER DEFAULT NULL;

-- Add comment to document the purpose of the column
COMMENT ON COLUMN profiles.warehouse_capacity IS 'Storage capacity in units for warehouse users (applicable only when role is warehouse)';

-- Update the RLS policy for profiles table to include access for warehouse capacity
-- First, drop existing policies if they exist
DROP POLICY IF EXISTS "Allow admin full access to profiles" ON profiles;

-- Admin full access policy (updated to include the new column)
CREATE POLICY "Allow admin full access to profiles" ON profiles
FOR ALL TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM profiles
        WHERE profiles.id = auth.uid()
        AND profiles.role = 'admin'
    )
);

-- Log the migration completion
DO $$
BEGIN
    INSERT INTO schema_migrations (version, description, applied_at)
    VALUES ('068_add_warehouse_capacity_to_profiles', 'Added warehouse capacity field to profiles table', NOW())
    ON CONFLICT (version) DO UPDATE SET applied_at = NOW();
END $$;