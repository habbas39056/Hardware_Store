-- Create customers table to store customer information

CREATE TABLE IF NOT EXISTS customers (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    address TEXT,
    total_spent NUMERIC DEFAULT 0,
    total_credit_due NUMERIC DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_customers_store_id ON customers(store_id);
CREATE INDEX IF NOT EXISTS idx_customers_name ON customers(name);
CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone);

-- Enable Row Level Security (RLS) for customers table
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
-- Customers can be viewed by users belonging to the same store
CREATE POLICY customers_select_policy ON customers FOR SELECT TO authenticated
    USING (
        store_id IN (
            SELECT store_id FROM profiles WHERE id = auth.uid()
        )
    );

-- Customers can be inserted by users belonging to the same store
CREATE POLICY customers_insert_policy ON customers FOR INSERT TO authenticated
    WITH CHECK (
        store_id IN (
            SELECT store_id FROM profiles WHERE id = auth.uid()
        )
    );

-- Customers can be updated by users belonging to the same store
CREATE POLICY customers_update_policy ON customers FOR UPDATE TO authenticated
    USING (
        store_id IN (
            SELECT store_id FROM profiles WHERE id = auth.uid()
        )
    );

-- Customers can be deleted by users belonging to the same store
CREATE POLICY customers_delete_policy ON customers FOR DELETE TO authenticated
    USING (
        store_id IN (
            SELECT store_id FROM profiles WHERE id = auth.uid()
        )
    );

-- Update sales table to add proper foreign key constraint
ALTER TABLE sales ADD COLUMN IF NOT EXISTS customer_id UUID REFERENCES customers(id) ON DELETE SET NULL;

-- Update the view to properly handle customer information
DROP VIEW IF EXISTS credit_sales_view;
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
    COALESCE(c.name, s.credit_customer_name) as customer_name
FROM sales s
LEFT JOIN customers c ON s.customer_id = c.id
WHERE s.is_credit_sale = TRUE;

-- Create a trigger to update the updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_customers_updated_at
    BEFORE UPDATE ON customers
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Add comment to explain the purpose of the table
COMMENT ON TABLE customers IS 'Table to store customer information linked to specific stores';
COMMENT ON COLUMN customers.total_spent IS 'Total amount spent by the customer';
COMMENT ON COLUMN customers.total_credit_due IS 'Total credit amount owed by the customer';