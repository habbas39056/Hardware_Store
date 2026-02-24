-- Migration 080: Enable Warehouse Inventory for Admin GRN Splits
-- Description: Remove the admin GRN skip from process_split_grn_items_to_warehouse() 
--              so that admin GRN items with splits update warehouse_inventory.
--              The handle_grn_item_insert() skip is kept — admin GRN should NOT update the store products table.
-- Date: 2026-02-20
-- Author: Assistant

-- Redefine process_split_grn_items_to_warehouse WITHOUT the admin skip
CREATE OR REPLACE FUNCTION process_split_grn_items_to_warehouse()
RETURNS TRIGGER 
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    split_entry JSONB;
    total_split_qty INTEGER := 0;
    v_main_store_id UUID;
    item_type TEXT;
    warehouse_id_text TEXT;
    split_qty INT;
    target_warehouse_id UUID;
    valid_warehouse_id UUID;
    profile_record RECORD;
    resolved_product_id UUID;
    grn_record RECORD;
BEGIN
    -- Get the grn record
    SELECT * INTO grn_record FROM grns WHERE id = NEW.grn_id;

    -- NOTE: We intentionally NO LONGER skip admin GRNs here.
    -- Admin GRNs now support warehouse splits and should update warehouse_inventory.
    -- (The handle_grn_item_insert trigger still skips admin GRNs for STORE inventory in the products table.)

    -- DEBUG LOG
    RAISE WARNING 'DEBUG: Starting process_split_grn_items_to_warehouse for GRN Item %', NEW.id;

    -- Exit early if not a split item or no split locations
    IF NEW.is_split = false OR NEW.split_locations IS NULL THEN
        RETURN NEW;
    END IF;

    -- Additional check for valid array format
    BEGIN
        IF jsonb_typeof(NEW.split_locations) != 'array' OR jsonb_array_length(NEW.split_locations) = 0 THEN
            RAISE WARNING 'DEBUG: Invalid split_locations format: %', NEW.split_locations;
            RETURN NEW;
        END IF;
    EXCEPTION
        WHEN OTHERS THEN
            RAISE WARNING 'DEBUG: Error parsing JSONB: %', SQLERRM;
            RETURN NEW;
    END;

    v_main_store_id := grn_record.store_id;

    -- RESOLVE PRODUCT ID
    -- Extra Items come in with product_id = NULL.
    -- We must resolve this to a valid UUID for the warehouse_inventory table.
    resolved_product_id := NEW.product_id;
    
    IF resolved_product_id IS NULL THEN
        -- 1. Try to find the product created by the handle_grn_item_insert trigger (same name, same store, created just now)
        SELECT id INTO resolved_product_id 
        FROM products 
        WHERE store_id = v_main_store_id 
        AND name = NEW.product_name
        ORDER BY created_at DESC 
        LIMIT 1;
        
        RAISE WARNING 'DEBUG: Looked up NULL product_id. Found: % for item: %', resolved_product_id, NEW.product_name;
        
        -- 2. Failsafe: If still NULL, we MUST create a placeholder product to avoid foreign key/not-null violation
        IF resolved_product_id IS NULL THEN
             RAISE WARNING 'DEBUG: Product NOT found for extra item. Creating new placeholder.';
             resolved_product_id := gen_random_uuid();
             
             INSERT INTO products (id, store_id, name, current_stock, product_type)
             VALUES (resolved_product_id, v_main_store_id, NEW.product_name, NEW.received_qty, 'hardware');
        END IF;
    END IF;

    -- Process each split location
    FOR split_entry IN SELECT * FROM jsonb_array_elements(NEW.split_locations)
    LOOP
        warehouse_id_text := split_entry->>'warehouse_id';
        split_qty := (split_entry->>'qty')::INT;

        -- Validate warehouse_id before casting
        IF warehouse_id_text IS NULL OR warehouse_id_text = '' THEN
            CONTINUE;
        END IF;

        BEGIN
            valid_warehouse_id := warehouse_id_text::UUID;
        EXCEPTION WHEN OTHERS THEN
            CONTINUE;
        END;

        target_warehouse_id := NULL;

        -- IMPROVED LOOKUP LOGIC:
        -- 1. Check if the input ID is a Profile ID (Warehouse User)
        SELECT * INTO profile_record FROM profiles WHERE id = valid_warehouse_id;

        IF FOUND THEN
            target_warehouse_id := COALESCE(profile_record.warehouse_id, profile_record.store_id);
        ELSE
            -- 2. Check if it's a direct Store ID
             SELECT id INTO target_warehouse_id FROM stores WHERE id = valid_warehouse_id;
        END IF;

        -- Update Inventory if we found a valid target
        IF target_warehouse_id IS NOT NULL THEN
            -- Get item_type
            BEGIN
                SELECT COALESCE(p.product_type::TEXT, 'hardware') INTO item_type
                FROM products p
                WHERE p.id = resolved_product_id
                LIMIT 1;
            EXCEPTION WHEN OTHERS THEN item_type := 'hardware'; END;

            -- Upsert warehouse inventory using RESOLVED product ID
            INSERT INTO warehouse_inventory (warehouse_id, product_id, qty, extra_qty, item_type, created_at, updated_at)
            VALUES (
                target_warehouse_id, 
                resolved_product_id,
                CASE WHEN NEW.is_extra THEN 0 ELSE split_qty END,
                CASE WHEN NEW.is_extra THEN split_qty ELSE 0 END,
                COALESCE(item_type, 'hardware'),
                NOW(),
                NOW()
            )
            ON CONFLICT (warehouse_id, product_id)
            DO UPDATE SET
                qty = warehouse_inventory.qty + CASE WHEN NEW.is_extra THEN 0 ELSE split_qty END,
                extra_qty = warehouse_inventory.extra_qty + CASE WHEN NEW.is_extra THEN split_qty ELSE 0 END,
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
                target_warehouse_id, 
                v_main_store_id, -- Main store context
                NEW.grn_id,
                NEW.id,
                resolved_product_id,
                split_qty,
                NEW.is_extra,
                NOW()
            );
        END IF;
    END LOOP;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

INSERT INTO schema_migrations (version, description, applied_at)
VALUES ('080_enable_admin_grn_warehouse_splits', 'Remove admin GRN skip from warehouse split trigger so admin GRN splits update warehouse_inventory', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();
