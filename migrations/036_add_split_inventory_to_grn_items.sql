-- Migration: Add split inventory functionality to GRN items
-- Description: Allow GRN items to be split across multiple locations during receiving
-- Date: 2026-01-25
-- Author: Claude Code

-- Add columns to grn_items for split inventory tracking
ALTER TABLE grn_items ADD COLUMN IF NOT EXISTS split_locations JSONB; -- Stores array of location splits [{location: 'warehouse_a', qty: 50}, {location: 'shop_floor', qty: 50}]
ALTER TABLE grn_items ADD COLUMN IF NOT EXISTS assigned_location TEXT; -- Primary/default location if not split
ALTER TABLE grn_items ADD COLUMN IF NOT EXISTS is_split BOOLEAN DEFAULT FALSE; -- Flag indicating if item was split

-- Update existing records to set assigned_location from the store information
UPDATE grn_items
SET assigned_location = (
    SELECT s.name
    FROM grns g
    JOIN stores s ON g.store_id = s.id
    WHERE g.id = (
        SELECT grn_id FROM grn_items gri WHERE gri.id = grn_items.id
    )
)
WHERE assigned_location IS NULL;

-- Create a function to handle split inventory distribution
CREATE OR REPLACE FUNCTION distribute_inventory_to_locations(
    grn_item_id UUID,
    split_data JSONB -- Array of objects like [{"location": "warehouse_a", "qty": 50}, {"location": "shop_floor", "qty": 50}]
)
RETURNS VOID AS $$
DECLARE
    item_record RECORD;
    split_entry JSONB;
    total_split_qty INTEGER := 0;
BEGIN
    -- Get the original grn_item record
    SELECT * INTO item_record FROM grn_items WHERE id = grn_item_id;

    -- Validate that the sum of split quantities equals the received quantity
    FOR split_entry IN SELECT * FROM jsonb_array_elements(split_data)
    LOOP
        total_split_qty := total_split_qty + (split_entry->>'qty')::INTEGER;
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

    -- For each split location, we would typically create inventory records
    -- This is where you'd integrate with your inventory management system
    -- For now, we'll just store the split information in the JSONB field

END;
$$ LANGUAGE plpgsql;

-- Create a view to show GRN items with their split information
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
        WHEN gi.is_split THEN 'Split Across Locations'
        WHEN gi.assigned_location IS NOT NULL THEN 'Assigned to: ' || gi.assigned_location
        ELSE 'Pending Assignment'
    END as location_status,
    g.po_id,
    g.store_id,
    g.rp_number,
    g.status as grn_status
FROM grn_items gi
JOIN grns g ON gi.grn_id = g.id;

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_grn_items_is_split ON grn_items(is_split);
CREATE INDEX IF NOT EXISTS idx_grn_items_assigned_location ON grn_items(assigned_location);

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
VALUES ('036_add_split_inventory_to_grn_items', 'Added split inventory functionality to GRN items', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();