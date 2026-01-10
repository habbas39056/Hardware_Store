-- Migration: Drop problematic constraints that reference non-existent columns
-- Description: Clean up constraints that cause issues due to missing columns
-- Date: 2026-01-10
-- Author: Claude Code

-- Drop problematic constraints that reference non-existent columns
DO $$
BEGIN
  -- Drop the hardware image exclusivity constraint if it exists
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'products_hardware_image_exclusivity_check') THEN
    ALTER TABLE products DROP CONSTRAINT products_hardware_image_exclusivity_check;
  END IF;

  -- Drop the sheet image exclusivity constraint if it exists
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'products_sheet_image_exclusivity_check') THEN
    ALTER TABLE products DROP CONSTRAINT products_sheet_image_exclusivity_check;
  END IF;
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
VALUES ('018_drop_problematic_constraints', 'Dropped constraints referencing non-existent columns', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();