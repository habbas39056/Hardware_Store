-- Apply the sales enhancements database changes

-- First, run the existing migration if not already applied
-- This is migration 003_add_discount_receipt_fields_to_sales.sql

-- Then apply the credit functionality migration
-- This is migration 004_add_credit_fields_to_sales.sql

-- Note: In a real application, you would run these migrations using your
-- database migration tool. For Supabase, you would typically run:
-- supabase db push
-- or
-- supabase migration up