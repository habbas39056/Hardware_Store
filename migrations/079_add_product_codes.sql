-- Add company_code and code columns to products table
ALTER TABLE products 
ADD COLUMN company_code text,
ADD COLUMN code text;

-- Add index for faster searching
CREATE INDEX idx_products_company_code ON products(company_code);
CREATE INDEX idx_products_code ON products(code);
