-- Migration: Update GRN split inventory to use specific warehouses instead of generic locations
-- Description: Modify the split_locations column to reference actual warehouse names from the stores table
-- Date: 2026-01-28
-- Author: Claude Code

-- We'll update the split_locations structure to include warehouse-specific data
-- The existing split_locations JSONB structure will be enhanced to include proper warehouse references

-- Update the function to validate warehouse names against warehouse users (if tables exist)
CREATE OR REPLACE FUNCTION distribute_inventory_to_locations(
    grn_item_id UUID,
    split_data JSONB -- Array of objects like [{"warehouse_id": "uuid", "warehouse_name": "Warehouse A", "qty": 50}]
)
RETURNS VOID AS $$
DECLARE
    item_record RECORD;
    split_entry JSONB;
    total_split_qty INTEGER := 0;
    tables_exist BOOLEAN;
    warehouse_exists INTEGER;
BEGIN
    -- Get the original grn_item record
    SELECT * INTO item_record FROM grn_items WHERE id = grn_item_id;

    -- Validate that the sum of split quantities equals the received quantity
    FOR split_entry IN SELECT * FROM jsonb_array_elements(split_data)
    LOOP
        total_split_qty := total_split_qty + (split_entry->>'qty')::INTEGER;

        -- Check if the required tables exist
        SELECT EXISTS (
            SELECT FROM information_schema.tables
            WHERE table_schema = 'public'
            AND table_name IN ('profiles', 'stores')
        ) INTO tables_exist;

        -- If profiles table exists, validate the warehouse user ID
        IF tables_exist THEN
            -- Check if the warehouse_id refers to a valid warehouse user profile
            SELECT COUNT(*) INTO warehouse_exists
            FROM profiles
            WHERE id = (split_entry->>'warehouse_id')::UUID
            AND role = 'warehouse';

            IF warehouse_exists = 0 THEN
                RAISE EXCEPTION 'Warehouse user with ID % does not exist or is not assigned warehouse role', split_entry->>'warehouse_id';
            END IF;
        END IF;
    END LOOP;

    IF total_split_qty != item_record.received_qty THEN
        RAISE EXCEPTION 'Sum of split quantities (%) does not match received quantity (%)', total_split_qty, item_record.received_qty;
    END IF;

    -- Update the grn_item record with split information
    UPDATE grn_items
    SET
        split_locations = split_data,
        is_split = TRUE,
        assigned_location = NULL -- Clear assigned location when item is split
    WHERE id = grn_item_id;

END;
$$ LANGUAGE plpgsql;

-- Update the view to show warehouse-specific information
DROP VIEW IF EXISTS grn_items_with_split_locations;
CREATE OR REPLACE VIEW grn_items_with_split_locations AS
SELECT
    gi.id,
    gi.grn_id,
    gi.po_item_id,
    gi.product_id,
    gi.product_name,
    gi.ordered_qty,
    gi.received_qty,
    gi.is_extra,
    gi.notes,
    gi.is_split,
    gi.assigned_location,
    gi.split_locations,
    CASE
        WHEN gi.is_split AND gi.split_locations IS NOT NULL THEN
            CASE
                WHEN jsonb_array_length(gi.split_locations) = 1 THEN
                    'Assigned to: ' || (gi.split_locations->0->>'warehouse_name')
                ELSE
                    'Split Across ' || jsonb_array_length(gi.split_locations) || ' Warehouses'
            END
        WHEN gi.assigned_location IS NOT NULL THEN 'Assigned to: ' || gi.assigned_location
        ELSE 'Pending Assignment'
    END as location_status,
    g.po_id,
    g.store_id,
    g.rp_number,
    g.status as grn_status
FROM grn_items gi
JOIN grns g ON gi.grn_id = g.id;

-- Create a helper function to get available warehouses for a store (only if stores table exists)
DO $$
BEGIN
    IF EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'stores') THEN
        CREATE OR REPLACE FUNCTION get_store_warehouses(store_id_param UUID)
        RETURNS TABLE(
            id UUID,
            name TEXT,
            location TEXT
        ) AS $func$
        BEGIN
            RETURN QUERY
            SELECT s.id, s.name, s.location
            FROM stores s
            WHERE s.id = store_id_param;
        END;
        $func$ LANGUAGE plpgsql;
    END IF;
END $$;

-- Update the receipt generator function to show warehouse-specific splits
-- This requires updating the receipt generator to handle the new structure
-- We'll update the function to process the new split_locations format

-- Log the migration completion
DO $$
BEGIN
    INSERT INTO schema_migrations (version, description, applied_at)
    VALUES ('037_update_grn_split_inventory_to_use_warehouses', 'Updated GRN split inventory to use specific warehouses instead of generic locations', NOW())
    ON CONFLICT (version) DO UPDATE SET applied_at = NOW();
END $$;