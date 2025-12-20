-- Migration: Update products table to use single image_url column instead of front/back images

-- First, add the new image_url column if it doesn't exist
ALTER TABLE products
ADD COLUMN IF NOT EXISTS image_url TEXT;

-- Update the new image_url column with front_image_url if available, otherwise back_image_url
UPDATE products
SET image_url = COALESCE(front_image_url, back_image_url)
WHERE image_url IS NULL;

-- Drop the old columns if they exist
ALTER TABLE products
DROP COLUMN IF EXISTS front_image_url,
DROP COLUMN IF EXISTS back_image_url;

-- Optional: Add comments to document the new column
COMMENT ON COLUMN products.image_url IS 'URL to the product image';