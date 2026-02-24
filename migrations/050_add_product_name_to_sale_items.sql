-- Add product_name to sale_items table
ALTER TABLE sale_items
ADD COLUMN product_name TEXT;

-- Backfill existing data
UPDATE sale_items si
SET product_name = p.name
FROM products p
WHERE si.product_id = p.id;
