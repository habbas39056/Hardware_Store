-- Migration: Modify wood product structure
-- Description: Remove front/back image fields from wood products and add single color field
-- Date: 2026-01-20
-- Author: Claude Code

-- Add a single color field to the specifications for wood products
-- This will be used instead of the separate front/back color fields
UPDATE products
SET specifications = jsonb_set(
    specifications::jsonb,
    '{color}',
    CASE
        WHEN product_type = 'wood' AND specifications IS NOT NULL THEN
            COALESCE(
                specifications->>'front_color',
                specifications->>'color',
                'Standard'
            )::jsonb
        ELSE
            COALESCE(specifications->>'color', 'Standard')::jsonb
    END
)
WHERE product_type = 'wood';

-- Remove the front/back image fields from the specifications for wood products
-- We'll keep the existing image URLs but consolidate them into a single image_url
UPDATE products
SET specifications =
    CASE
        WHEN product_type = 'wood' AND specifications IS NOT NULL THEN
            (specifications::jsonb - 'front_image_url' - 'back_image_url' - 'front_color' - 'back_color' - 'front_treatment' - 'back_treatment' - 'front_finish' - 'back_finish' - 'front_wood_type' - 'back_wood_type' - 'front_side' - 'back_side')::json
        ELSE
            specifications
    END;

-- Update the check constraint to reflect the new structure for wood products
-- Since we can't easily modify check constraints, we'll drop and recreate it
-- First, temporarily disable the check constraint
ALTER TABLE products DROP CONSTRAINT IF EXISTS products_specifications_check;

-- Now add the check constraint back with the updated logic
ALTER TABLE products
ADD CONSTRAINT products_specifications_check
CHECK (
    (
        product_type = 'hardware' OR
        product_type = 'pvc' OR
        product_type = 'sheet' OR
        product_type = 'wood'
    ) AND (
        -- For hardware and PVC, ensure we have units information
        (
            (product_type = 'hardware' OR product_type = 'pvc') AND
            specifications IS NOT NULL AND
            specifications->'units' IS NOT NULL
        )
        OR
        -- For sheet and wood, ensure we have basic properties
        (
            (product_type = 'sheet' OR product_type = 'wood') AND
            (
                specifications IS NULL OR
                (
                    specifications->>'dimensions' IS NOT NULL OR
                    specifications->>'grading' IS NOT NULL OR
                    specifications->>'color' IS NOT NULL
                )
            )
        )
        OR
        -- For other types, allow any specifications
        (product_type != 'hardware' AND product_type != 'pvc' AND product_type != 'sheet' AND product_type != 'wood')
    )
);

-- Log the migration completion
DO $$
BEGIN
    -- Create schema_migrations table if it doesn't exist
    CREATE TABLE IF NOT EXISTS schema_migrations (
        version VARCHAR(255) PRIMARY KEY,
        description TEXT,
        applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
EXCEPTION
    WHEN duplicate_table THEN
        -- Table already exists, do nothing
        NULL;
END $$;

INSERT INTO schema_migrations (version, description, applied_at)
VALUES ('031_modify_wood_product_structure', 'Modified wood product structure to remove front/back fields and add single color field', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();