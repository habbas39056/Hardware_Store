-- Migration: Add expense_type column to expense_cashbook table
-- Description: Add a new column to categorize expenses as direct or indirect

ALTER TABLE expense_cashbook ADD COLUMN IF NOT EXISTS expense_type TEXT DEFAULT 'other';

-- Add comment to document the column
COMMENT ON COLUMN expense_cashbook.expense_type IS 'Type of expense: direct, indirect, or other';