-- Migration: Add cashier and warehouse roles to user system
-- Description: Extend user roles to include cashier and warehouse roles with proper RLS policies
-- Date: 2026-01-17
-- Author: Claude Code

-- Update the user_role enum to include cashier and warehouse roles
DO $$
BEGIN
    -- Check if the enum already has the needed values
    IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_enum e ON t.oid = e.enumtypid WHERE t.typname = 'user_role' AND e.enumlabel = 'cashier') THEN
        ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'cashier';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_enum e ON t.oid = e.enumtypid WHERE t.typname = 'user_role' AND e.enumlabel = 'warehouse') THEN
        ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'warehouse';
    END IF;
END $$;

-- Add nullable warehouse_id column to profiles table for warehouse users
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS warehouse_id UUID REFERENCES stores(id);

-- Update the role constraint in profiles table to include new roles
-- We need to drop and recreate the constraint since enum values have changed
ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE profiles ADD CONSTRAINT profiles_role_check CHECK (role IN ('admin', 'store_user', 'cashier', 'warehouse'));

-- Update the RLS policy for profiles table to include new roles
-- First, drop existing policies
DROP POLICY IF EXISTS "Allow admin full access to profiles" ON profiles;
DROP POLICY IF EXISTS "Allow users to view their own profile only" ON profiles;

-- Admin full access policy
CREATE POLICY "Allow admin full access to profiles" ON profiles
FOR ALL TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM profiles
        WHERE profiles.id = auth.uid()
        AND profiles.role = 'admin'
    )
);

-- Allow users to view their own profile only
CREATE POLICY "Allow users to view their own profile only" ON profiles
FOR SELECT TO authenticated
USING (
    profiles.id = auth.uid()
);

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
VALUES ('027_add_cashier_warehouse_roles', 'Added cashier and warehouse roles to user system', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();