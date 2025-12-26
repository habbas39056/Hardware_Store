-- Add discount, is_admin_sale, and receipt_number fields to sales table
-- Also add necessary constraints and indexes

-- Add new columns to sales table
ALTER TABLE sales ADD COLUMN IF NOT EXISTS discount NUMERIC DEFAULT 0;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS is_admin_sale BOOLEAN DEFAULT FALSE;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS receipt_number TEXT;

-- Add unique constraint for receipt_number
ALTER TABLE sales ADD CONSTRAINT receipt_number_unique UNIQUE (receipt_number);

-- Add check constraint for discount validation (discount >= 0 AND discount <= total_amount)
ALTER TABLE sales ADD CONSTRAINT valid_discount CHECK (discount >= 0 AND discount <= total_amount);

-- Add check constraint for final amount validation (total_amount - discount >= 0)
-- This is redundant with the above constraint but added for clarity
ALTER TABLE sales ADD CONSTRAINT valid_final_amount CHECK (total_amount - discount >= 0);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_sales_store_id ON sales(store_id);
CREATE INDEX IF NOT EXISTS idx_sales_created_at ON sales(created_at);
CREATE INDEX IF NOT EXISTS idx_sales_receipt_number ON sales(receipt_number);
CREATE INDEX IF NOT EXISTS idx_sales_store_created_at ON sales(store_id, created_at);

-- Enable Row Level Security on sales table
ALTER TABLE sales ENABLE ROW LEVEL SECURITY;

-- Create RLS policy for admin full access to sales
DO $$
BEGIN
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
EXCEPTION
    WHEN undefined_table THEN
        -- profiles table doesn't exist yet, will be created later
        RAISE NOTICE 'profiles table not found, skipping admin RLS policy';
END $$;

-- Create RLS policy for store user access to their sales
DO $$
BEGIN
    DROP POLICY IF EXISTS "Allow store users access to their store sales" ON sales;
    CREATE POLICY "Allow store users access to their store sales" ON sales
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.store_id = sales.store_id
            AND COALESCE(profiles.role, 'store_user') != 'admin'
        )
    );
EXCEPTION
    WHEN undefined_table THEN
        -- profiles table doesn't exist yet, will be created later
        RAISE NOTICE 'profiles table not found, skipping store user RLS policy';
END $$;

-- Function to generate receipt number
CREATE OR REPLACE FUNCTION generate_receipt_number()
RETURNS TRIGGER AS $$
DECLARE
  receipt_seq INTEGER;
  receipt_number TEXT;
BEGIN
  -- Get today's sequence number
  SELECT COALESCE(MAX(CAST(SUBSTRING(receipt_number FROM 12) AS INTEGER)), 0) + 1
  INTO receipt_seq
  FROM sales
  WHERE receipt_number LIKE 'RCP-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-%';

  -- Generate receipt number in format: RCP-YYYYMMDD-NNNN
  receipt_number := 'RCP-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || LPAD(receipt_seq::TEXT, 4, '0');

  NEW.receipt_number := receipt_number;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-generate receipt number before insert
DROP TRIGGER IF EXISTS receipt_number_trigger ON sales;
CREATE TRIGGER receipt_number_trigger
  BEFORE INSERT ON sales
  FOR EACH ROW
  EXECUTE FUNCTION generate_receipt_number();