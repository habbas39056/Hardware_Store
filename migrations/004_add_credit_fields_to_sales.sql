-- Add credit functionality to sales table

-- Add new columns for credit functionality
ALTER TABLE sales ADD COLUMN IF NOT EXISTS is_credit_sale BOOLEAN DEFAULT FALSE;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS credit_customer_name TEXT;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS credit_paid BOOLEAN DEFAULT FALSE;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS credit_amount_paid NUMERIC DEFAULT 0;

-- Create index for credit sales for performance
CREATE INDEX IF NOT EXISTS idx_sales_is_credit ON sales(is_credit_sale);
CREATE INDEX IF NOT EXISTS idx_sales_credit_customer ON sales(credit_customer_name);

-- Update the receipt number generation function to handle the new fields properly
-- The trigger will automatically populate receipt numbers for all sales, including credit sales

-- Add a view to easily query credit sales
CREATE OR REPLACE VIEW credit_sales_view AS
SELECT
    s.id,
    s.receipt_number,
    s.total_amount,
    s.discount,
    s.final_amount,
    s.credit_customer_name,
    s.credit_paid,
    s.credit_amount_paid,
    s.created_at,
    s.store_id,
    s.user_id,
    s.is_admin_sale,
    c.name as customer_name
FROM sales s
LEFT JOIN customers c ON s.customer_id = c.id
WHERE s.is_credit_sale = TRUE;