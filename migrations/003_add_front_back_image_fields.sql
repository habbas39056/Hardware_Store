-- Migration: Add front and back image URL columns for wooden sheet products

-- Add front_image_url column
ALTER TABLE products
ADD COLUMN front_image_url TEXT;

-- Add back_image_url column
ALTER TABLE products
ADD COLUMN back_image_url TEXT;

-- Optional: Create indexes for better query performance on image URLs
CREATE INDEX IF NOT EXISTS idx_products_front_image ON products(front_image_url);
CREATE INDEX IF NOT EXISTS idx_products_back_image ON products(back_image_url);

-- Migrate existing image_url to front_image_url for backward compatibility
-- This handles existing products that only had image_url
UPDATE products
SET front_image_url = image_url
WHERE image_url IS NOT NULL
  AND front_image_url IS NULL
  AND product_type = 'wooden_sheet';