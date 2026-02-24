-- Migration: Add Goods Received Note (GRN) tables
-- Description: Create tables for managing goods received notes that correspond to purchase orders
-- Date: 2026-01-11
-- Author: Claude Code

-- Create ENUM type for GRN status
CREATE TYPE grn_status_enum AS ENUM ('pending', 'received', 'partial', 'completed');

-- Create ENUM type for image types in GRN
CREATE TYPE grn_image_type_enum AS ENUM ('driver', 'vehicle');

-- Create grns table
CREATE TABLE grns (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    po_id UUID NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
    store_id UUID NOT NULL REFERENCES stores(id),
    rp_number TEXT NOT NULL, -- Receiving Purchase number
    received_date TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    driver_name TEXT,
    vehicle_number TEXT,
    notes TEXT,
    received_by UUID REFERENCES profiles(id), -- User who received the goods
    status grn_status_enum DEFAULT 'pending',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create grn_images table for storing image references
CREATE TABLE grn_images (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    grn_id UUID NOT NULL REFERENCES grns(id) ON DELETE CASCADE,
    image_type grn_image_type_enum NOT NULL,
    image_url TEXT NOT NULL, -- URL to the image in Supabase storage
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create grn_items table for tracking received items
CREATE TABLE grn_items (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    grn_id UUID NOT NULL REFERENCES grns(id) ON DELETE CASCADE,
    po_item_id UUID REFERENCES purchase_order_items(id) ON DELETE SET NULL, -- Link to original PO item if it exists
    product_id UUID NOT NULL REFERENCES products(id), -- Product being received
    product_name TEXT NOT NULL, -- Name of the product at time of receiving
    ordered_qty INTEGER DEFAULT 0, -- Quantity from the original PO (if linked to PO item)
    received_qty INTEGER NOT NULL DEFAULT 0, -- Quantity actually received
    is_extra BOOLEAN DEFAULT FALSE, -- True if this is an extra item not in original PO
    notes TEXT, -- Additional notes about this item
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add indexes for performance
CREATE INDEX idx_grns_po_id ON grns(po_id);
CREATE INDEX idx_grns_store_id ON grns(store_id);
CREATE INDEX idx_grns_received_by ON grns(received_by);
CREATE INDEX idx_grns_status ON grns(status);
CREATE INDEX idx_grns_created_at ON grns(created_at);

CREATE INDEX idx_grn_images_grn_id ON grn_images(grn_id);
CREATE INDEX idx_grn_images_image_type ON grn_images(image_type);

CREATE INDEX idx_grn_items_grn_id ON grn_items(grn_id);
CREATE INDEX idx_grn_items_po_item_id ON grn_items(po_item_id);
CREATE INDEX idx_grn_items_product_id ON grn_items(product_id);
CREATE INDEX idx_grn_items_is_extra ON grn_items(is_extra);

-- Enable Row Level Security on all GRN tables
ALTER TABLE grns ENABLE ROW LEVEL SECURITY;
ALTER TABLE grn_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE grn_items ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for grns table
DO $$
BEGIN
    -- Admin full access policy
    DROP POLICY IF EXISTS "Allow admin full access to grns" ON grns;
    CREATE POLICY "Allow admin full access to grns" ON grns
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'admin'
        )
    );

    -- Store user access policy
    DROP POLICY IF EXISTS "Allow store users access to their store grns" ON grns;
    CREATE POLICY "Allow store users access to their store grns" ON grns
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.store_id = grns.store_id
            AND COALESCE(profiles.role, 'store_user') != 'admin'
        )
    );
END $$;

-- Create RLS policies for grn_images table
DO $$
BEGIN
    -- Admin full access policy
    DROP POLICY IF EXISTS "Allow admin full access to grn_images" ON grn_images;
    CREATE POLICY "Allow admin full access to grn_images" ON grn_images
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM grns
            WHERE grns.id = grn_images.grn_id
            AND EXISTS (
                SELECT 1 FROM profiles
                WHERE profiles.id = auth.uid()
                AND profiles.role = 'admin'
            )
        )
    );

    -- Store user access policy
    DROP POLICY IF EXISTS "Allow store users access to their store grn_images" ON grn_images;
    CREATE POLICY "Allow store users access to their store grn_images" ON grn_images
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM grns
            WHERE grns.id = grn_images.grn_id
            AND EXISTS (
                SELECT 1 FROM profiles
                WHERE profiles.id = auth.uid()
                AND profiles.store_id = grns.store_id
                AND COALESCE(profiles.role, 'store_user') != 'admin'
            )
        )
    );
END $$;

-- Create RLS policies for grn_items table
DO $$
BEGIN
    -- Admin full access policy
    DROP POLICY IF EXISTS "Allow admin full access to grn_items" ON grn_items;
    CREATE POLICY "Allow admin full access to grn_items" ON grn_items
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM grns
            WHERE grns.id = grn_items.grn_id
            AND EXISTS (
                SELECT 1 FROM profiles
                WHERE profiles.id = auth.uid()
                AND profiles.role = 'admin'
            )
        )
    );

    -- Store user access policy
    DROP POLICY IF EXISTS "Allow store users access to their store grn_items" ON grn_items;
    CREATE POLICY "Allow store users access to their store grn_items" ON grn_items
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM grns
            WHERE grns.id = grn_items.grn_id
            AND EXISTS (
                SELECT 1 FROM profiles
                WHERE profiles.id = auth.uid()
                AND profiles.store_id = grns.store_id
                AND COALESCE(profiles.role, 'store_user') != 'admin'
            )
        )
    );
END $$;

-- Update the purchase_order_items table to track received quantity
ALTER TABLE purchase_order_items ADD COLUMN IF NOT EXISTS received_qty INTEGER DEFAULT 0;

-- Update the purchase_orders table to add a status that reflects GRN completion
DO $$
BEGIN
    -- Check if the enum already has the needed values
    IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_enum e ON t.oid = e.enumtypid WHERE t.typname = 'purchase_order_status_enum' AND e.enumlabel = 'partially_received') THEN
        ALTER TYPE purchase_order_status_enum ADD VALUE IF NOT EXISTS 'partially_received';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_enum e ON t.oid = e.enumtypid WHERE t.typname = 'purchase_order_status_enum' AND e.enumlabel = 'received') THEN
        ALTER TYPE purchase_order_status_enum ADD VALUE IF NOT EXISTS 'received';
    END IF;
END $$;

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
VALUES ('020_add_grn_tables', 'Added Goods Received Note tables and related schema', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();