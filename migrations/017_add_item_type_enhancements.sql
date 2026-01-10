-- Migration: Enhance item type management for hardware store inventory
-- Description: Add structure to support hardware and sheet item types with proper validation
-- Date: 2026-01-10
-- Author: Claude Code

-- This migration enhances the existing products table to properly support
-- the new hardware and sheet item types while preserving all existing data

-- Add comments to explain the purpose of this migration
-- COMMENT ON TABLE products IS 'Inventory items supporting both hardware and sheet types with specific validation rules';

-- We're not adding strict database constraints since we need to maintain backward compatibility
-- and handle the validation at the application level to preserve existing data

-- Add indexes for better performance on product_type and key fields
CREATE INDEX IF NOT EXISTS idx_products_product_type ON products(product_type);
CREATE INDEX IF NOT EXISTS idx_products_store_id_type ON products(store_id, product_type);

-- The application-level validation will enforce:
-- 1. Hardware items: exactly 1 main image, cartons between 1-5, pieces_per_carton defined
-- 2. Sheet items: 2 finish images (shiny and textured finish), color and lamination options
-- 3. Proper calculation of total_pieces for hardware items (cartons * pieces_per_carton)

-- This migration is intentionally lightweight to preserve all existing data
-- while enabling the new functionality through application-level validation