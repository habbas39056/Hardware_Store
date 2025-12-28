-- Migration: Add back_image_url column if it doesn't exist

-- Add back_image_url column only if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = 'products'
                   AND column_name = 'back_image_url') THEN
        ALTER TABLE products ADD COLUMN back_image_url TEXT;
    END IF;
END $$;

-- Create index on back_image_url if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_indexes
                   WHERE tablename = 'products'
                   AND indexname = 'idx_products_back_image_url') THEN
        CREATE INDEX idx_products_back_image_url ON products(back_image_url);
    END IF;
END $$;

-- Update existing products to ensure they have proper product_type
UPDATE products SET product_type = 'hardware' WHERE product_type IS NULL;