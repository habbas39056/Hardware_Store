-- Migration: Create warehouse inventory tables
-- Description: Add warehouse_inventory and warehouse_inventory_logs tables for tracking warehouse-specific inventory
-- Date: 2026-02-04
-- Author: Claude Code

-- Create warehouse_inventory table
CREATE TABLE warehouse_inventory (
    warehouse_id UUID NOT NULL,
    product_id UUID NOT NULL,
    qty INTEGER DEFAULT 0,
    extra_qty INTEGER DEFAULT 0,
    item_type TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    PRIMARY KEY (warehouse_id, product_id),
    CONSTRAINT fk_warehouse_inventory_product_id FOREIGN KEY (product_id) REFERENCES products(id)
);

-- Create warehouse_inventory_logs table
CREATE TABLE warehouse_inventory_logs (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    warehouse_id UUID NOT NULL,
    store_id UUID NOT NULL,
    grn_id UUID NOT NULL,
    grn_item_id UUID NOT NULL,
    product_id UUID NOT NULL,
    qty_added INTEGER NOT NULL,
    is_extra BOOLEAN NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX idx_warehouse_inventory_warehouse_product ON warehouse_inventory(warehouse_id, product_id);
CREATE INDEX idx_warehouse_inventory_logs_grn ON warehouse_inventory_logs(grn_id, grn_item_id);

-- Enable Row Level Security
ALTER TABLE warehouse_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE warehouse_inventory_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policy for warehouse_inventory
DO $$
BEGIN
    -- Admin full access
    DROP POLICY IF EXISTS "Admin full access to warehouse inventory" ON warehouse_inventory;
    CREATE POLICY "Admin full access to warehouse inventory" ON warehouse_inventory
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'admin'
        )
    );

    -- Warehouse user access (can only see their assigned warehouse or all if no specific warehouse assigned)
    DROP POLICY IF EXISTS "Warehouse users access to assigned warehouse inventory" ON warehouse_inventory;
    CREATE POLICY "Warehouse users access to assigned warehouse inventory" ON warehouse_inventory
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'warehouse'
            AND (
                profiles.warehouse_id = warehouse_inventory.warehouse_id  -- Specific warehouse assigned
                OR profiles.warehouse_id IS NULL  -- No specific warehouse assigned (can see all)
            )
        )
    );
END $$;

-- RLS Policy for warehouse_inventory_logs
DO $$
BEGIN
    -- Admin full access
    DROP POLICY IF EXISTS "Admin full access to warehouse inventory logs" ON warehouse_inventory_logs;
    CREATE POLICY "Admin full access to warehouse inventory logs" ON warehouse_inventory_logs
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'admin'
        )
    );

    -- Warehouse user access
    DROP POLICY IF EXISTS "Warehouse users access to assigned warehouse logs" ON warehouse_inventory_logs;
    CREATE POLICY "Warehouse users access to assigned warehouse logs" ON warehouse_inventory_logs
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'warehouse'
            AND (
                profiles.warehouse_id = warehouse_inventory_logs.warehouse_id
                OR profiles.warehouse_id IS NULL
            )
        )
    );
END $$;

-- Function to update warehouse inventory when split GRN items are inserted
-- This function will ONLY handle warehouse inventory, not store inventory, to avoid duplication
-- The store inventory is already handled by the existing handle_grn_item_insert function
CREATE OR REPLACE FUNCTION process_split_grn_items_to_warehouse()
RETURNS TRIGGER AS $$
DECLARE
    split_location RECORD;
    total_split_qty INTEGER := 0;
    store_id UUID;
    item_type TEXT;
BEGIN
    -- Exit early if not a split item or no split locations
    IF NEW.is_split = false OR NEW.split_locations IS NULL THEN
        RETURN NEW;
    END IF;

    -- Additional check for valid array format
    BEGIN
        -- Check if split_locations is a valid array and has elements
        IF jsonb_typeof(NEW.split_locations) != 'array' OR jsonb_array_length(NEW.split_locations) = 0 THEN
            RETURN NEW;
        END IF;
    EXCEPTION
        WHEN OTHERS THEN
            -- If there's any error parsing the JSON, exit gracefully
            RETURN NEW;
    END;

    -- Get the store_id from the grn record
    SELECT g.store_id INTO store_id
    FROM grns g
    WHERE g.id = NEW.grn_id;

    -- Validate that sum of split quantities doesn't exceed received quantity
    FOR split_location IN SELECT * FROM jsonb_to_recordset(NEW.split_locations) AS x(warehouse_id UUID, qty INTEGER)
    LOOP
        total_split_qty := total_split_qty + split_location.qty;
    END LOOP;

    IF total_split_qty > NEW.received_qty THEN
        RAISE EXCEPTION 'Sum of split quantities (%) exceeds received quantity (%)', total_split_qty, NEW.received_qty;
    END IF;

    -- Process each split location for warehouse inventory only
    -- Only process items that have a valid product_id for warehouse inventory
    -- Items without a product_id (pure extra items) should only be handled by the existing store inventory system
    IF NEW.product_id IS NOT NULL THEN
        FOR split_location IN SELECT * FROM jsonb_to_recordset(NEW.split_locations) AS x(warehouse_id UUID, qty INTEGER)
        LOOP
            -- Get the actual store_id associated with this warehouse user
            DECLARE
                actual_warehouse_store_id UUID;
            BEGIN
                -- Get the store_id for the warehouse user (the warehouse_id in split_locations refers to a user ID in profiles)
                SELECT store_id INTO actual_warehouse_store_id
                FROM profiles
                WHERE id = split_location.warehouse_id AND role = 'warehouse';

                -- If we found a valid warehouse user with a store assignment, update warehouse inventory
                IF actual_warehouse_store_id IS NOT NULL THEN
                    -- Get item_type from store product configuration (using product info from the original product if available)
                    BEGIN
                        SELECT COALESCE(p.product_type::TEXT, 'standard') INTO item_type
                        FROM products p
                        WHERE p.id = NEW.product_id
                        LIMIT 1;

                        IF NOT FOUND THEN
                            item_type := 'standard'; -- Default item type if not found
                        END IF;
                    EXCEPTION
                        WHEN OTHERS THEN
                            item_type := 'standard'; -- Fallback to default
                    END;

                    -- Upsert warehouse inventory record using the actual warehouse store_id
                    INSERT INTO warehouse_inventory (warehouse_id, product_id, qty, extra_qty, item_type, created_at, updated_at)
                    VALUES (
                        actual_warehouse_store_id, -- Use the store_id associated with the warehouse user
                        NEW.product_id,
                        CASE WHEN NEW.is_extra THEN 0 ELSE split_location.qty END,
                        CASE WHEN NEW.is_extra THEN split_location.qty ELSE 0 END,
                        item_type,
                        NOW(),
                        NOW()
                    )
                    ON CONFLICT (warehouse_id, product_id)
                    DO UPDATE SET
                        qty = warehouse_inventory.qty + CASE WHEN NEW.is_extra THEN 0 ELSE split_location.qty END,
                        extra_qty = warehouse_inventory.extra_qty + CASE WHEN NEW.is_extra THEN split_location.qty ELSE 0 END,
                        item_type = COALESCE(EXCLUDED.item_type, warehouse_inventory.item_type),
                        updated_at = NOW();

                    -- Insert log entry
                    INSERT INTO warehouse_inventory_logs (
                        warehouse_id,
                        store_id,
                        grn_id,
                        grn_item_id,
                        product_id,
                        qty_added,
                        is_extra,
                        created_at
                    )
                    VALUES (
                        actual_warehouse_store_id, -- Use the store_id associated with the warehouse user
                        store_id,
                        NEW.grn_id,
                        NEW.id,
                        NEW.product_id,
                        split_location.qty,
                        NEW.is_extra,
                        NOW()
                    );
                END IF;
            END;
        END LOOP;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger on grn_items table that runs AFTER the existing trigger
-- This ensures the store inventory is handled first by the existing function, then warehouse inventory
CREATE TRIGGER trigger_process_split_grn_items_to_warehouse
    AFTER INSERT ON grn_items
    FOR EACH ROW
    EXECUTE FUNCTION process_split_grn_items_to_warehouse();

-- Log the migration completion
DO $$
BEGIN
    INSERT INTO schema_migrations (version, description, applied_at)
    VALUES ('067_create_warehouse_inventory_tables', 'Created warehouse inventory tables and functions', NOW())
    ON CONFLICT (version) DO UPDATE SET applied_at = NOW();
END $$;