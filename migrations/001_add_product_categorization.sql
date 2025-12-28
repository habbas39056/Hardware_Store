-- Migration: Add product_type and specifications columns to products table

-- Create ENUM type for product_type
CREATE TYPE product_type_enum AS ENUM ('hardware', 'wooden_sheet');

-- Add new columns to products table
ALTER TABLE products
ADD COLUMN product_type product_type_enum,
ADD COLUMN company TEXT,
ADD COLUMN category TEXT,
ADD COLUMN warehouse TEXT,
ADD COLUMN specifications JSONB;

-- Create index on product_type for efficient filtering
CREATE INDEX idx_products_type ON products(product_type);

-- Create index on (store_id, product_type) for common queries
CREATE INDEX idx_products_store_type ON products(store_id, product_type);

-- Create index on sku for fast lookups
CREATE INDEX idx_products_sku ON products(sku);

-- Update existing products to default to 'hardware' type
UPDATE products SET product_type = 'hardware' WHERE product_type IS NULL;