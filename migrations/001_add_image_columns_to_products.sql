-- Migration: Add front_image_url and back_image_url columns to products table

-- Add front_image_url column to products table
ALTER TABLE products
ADD COLUMN IF NOT EXISTS front_image_url TEXT;

-- Add back_image_url column to products table
ALTER TABLE products
ADD COLUMN IF NOT EXISTS back_image_url TEXT;

-- Optional: Add comments to document the new columns
COMMENT ON COLUMN products.front_image_url IS 'URL to the front view image of the product';
COMMENT ON COLUMN products.back_image_url IS 'URL to the back view image of the product';

-- If you want to add constraints for future use, you can uncomment these:
-- ALTER TABLE products ADD CONSTRAINT chk_front_image_url CHECK (front_image_url IS NULL OR front_image_url ~ '^https?://');
-- ALTER TABLE products ADD CONSTRAINT chk_back_image_url CHECK (back_image_url IS NULL OR back_image_url ~ '^https?://');