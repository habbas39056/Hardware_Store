-- Improve GRN triggers to handle both Warehouse User IDs and Store IDs
-- Description: Update trigger functions to look up store_id from profiles OR stores table, using SECURITY DEFINER to bypass RLS
-- Date: 2026-02-17
-- Author: Assistant

-- 1. Fix handle_grn_item_insert (Store Inventory)
CREATE OR REPLACE FUNCTION handle_grn_item_insert()
RETURNS TRIGGER 
SECURITY DEFINER -- Bypass RLS to ensure we can read profiles/stores
SET search_path = public, extensions
AS $$
DECLARE
    grn_record RECORD;
    split_entry JSONB;
    warehouse_store_id UUID;
    split_qty INT;
    product_exists INT;
    warehouse_id_text TEXT;
BEGIN
    -- Get the GRN details
    SELECT * INTO grn_record FROM grns WHERE id = NEW.grn_id;

    -- Handle the main inventory update for the store
    IF NEW.product_id IS NOT NULL THEN
        -- Check if the product already exists in the store's inventory
        SELECT COUNT(*) INTO product_exists
        FROM products
        WHERE id = NEW.product_id AND store_id = grn_record.store_id;

        -- If the product exists, update the stock
        IF product_exists > 0 THEN
            UPDATE products
            SET current_stock = COALESCE(current_stock, 0) + NEW.received_qty
            WHERE id = NEW.product_id AND store_id = grn_record.store_id;
        ELSE
            -- If the product doesn't exist, create a new inventory entry
            -- First, try to get product details from the main products table if it exists
            INSERT INTO products (
                id,
                store_id,
                name,
                current_stock,
                product_type,
                sku,
                cost_price,
                selling_price,
                image_url,
                company,
                category,
                warehouse,
                specifications
            )
            SELECT
                NEW.product_id,
                grn_record.store_id,
                NEW.product_name,
                NEW.received_qty,
                p.product_type,
                p.sku,
                p.cost_price,
                p.selling_price,
                p.image_url,
                p.company,
                p.category,
                p.warehouse,
                p.specifications
            FROM products p
            WHERE p.id = NEW.product_id
            LIMIT 1;

            -- If no matching product was found in the main table, insert with minimal details
            IF NOT FOUND THEN
                INSERT INTO products (
                    id,
                    store_id,
                    name,
                    current_stock
                )
                VALUES (
                    NEW.product_id,
                    grn_record.store_id,
                    NEW.product_name,
                    NEW.received_qty
                );
            END IF;
        END IF;
    ELSE
        -- For items without a specific product_id (extra items), create a new product
        INSERT INTO products (
            id,
            store_id,
            name,
            current_stock
        )
        VALUES (
            gen_random_uuid(),
            grn_record.store_id,
            NEW.product_name,
            NEW.received_qty
        );
    END IF;

    -- Handle split inventory distribution to warehouses (if applicable)
    IF NEW.is_split AND NEW.split_locations IS NOT NULL THEN
        FOR split_entry IN SELECT * FROM jsonb_array_elements(NEW.split_locations)
        LOOP
            -- Validate warehouse_id before casting
            warehouse_id_text := split_entry->>'warehouse_id';
            
            -- Skip if warehouse_id is null or empty string or not a valid UUID format (basic check)
            IF warehouse_id_text IS NULL OR warehouse_id_text = '' THEN
                CONTINUE;
            END IF;

            BEGIN
                -- IMPROVED LOOKUP:
                -- 1. Try to find if it's a warehouse user
                -- (Running as SECURITY DEFINER allows this even if RLS hides it)
                SELECT store_id INTO warehouse_store_id
                FROM profiles
                WHERE id = warehouse_id_text::UUID AND role = 'warehouse';
                
                -- 2. If not found via profile, check if it is a store ID directly
                IF warehouse_store_id IS NULL THEN
                     SELECT id INTO warehouse_store_id
                     FROM stores
                     WHERE id = warehouse_id_text::UUID;
                END IF;
                
            EXCEPTION WHEN OTHERS THEN
                -- Log warning but don't fail transaction
                RAISE WARNING 'Error resolving warehouse ID %: %', warehouse_id_text, SQLERRM;
                CONTINUE;
            END;

            IF warehouse_store_id IS NOT NULL THEN
                split_qty := (split_entry->>'qty')::INT;

                -- For split items, create/update inventory in the specific warehouse
                IF NEW.product_id IS NOT NULL THEN
                    -- Check if the product already exists in the warehouse
                    SELECT COUNT(*) INTO product_exists
                    FROM products
                    WHERE id = NEW.product_id AND store_id = warehouse_store_id;

                    -- Update existing inventory in warehouse or create new
                    IF product_exists > 0 THEN
                        UPDATE products
                        SET current_stock = COALESCE(current_stock, 0) + split_qty
                        WHERE id = NEW.product_id AND store_id = warehouse_store_id;
                    ELSE
                        -- Copy product details from the main product if it exists
                        INSERT INTO products (
                            id,
                            store_id,
                            name,
                            current_stock,
                            product_type,
                            sku,
                            cost_price,
                            selling_price,
                            image_url,
                            company,
                            category,
                            warehouse,
                            specifications
                        )
                        SELECT
                            NEW.product_id,
                            warehouse_store_id,
                            NEW.product_name,
                            split_qty,
                            p.product_type,
                            p.sku,
                            p.cost_price,
                            p.selling_price,
                            p.image_url,
                            p.company,
                            p.category,
                            p.warehouse,
                            p.specifications
                        FROM products p
                        WHERE p.id = NEW.product_id
                        LIMIT 1;

                        -- If no matching product was found, insert with minimal details
                        IF NOT FOUND THEN
                            INSERT INTO products (
                                id,
                                store_id,
                                name,
                                current_stock
                            )
                            VALUES (
                                NEW.product_id,
                                warehouse_store_id,
                                NEW.product_name,
                                split_qty
                            );
                        END IF;
                    END IF;
                ELSE
                    -- For extra items without product_id, create new product in warehouse
                    INSERT INTO products (
                        id,
                        store_id,
                        name,
                        current_stock
                    )
                    VALUES (
                        gen_random_uuid(),
                        warehouse_store_id,
                        NEW.product_name,
                        split_qty
                    );
                END IF;
            END IF;
        END LOOP;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 2. Fix process_split_grn_items_to_warehouse (Warehouse Inventory Logs)
CREATE OR REPLACE FUNCTION process_split_grn_items_to_warehouse()
RETURNS TRIGGER 
SECURITY DEFINER -- Bypass RLS
SET search_path = public, extensions
AS $$
DECLARE
    split_entry JSONB;
    total_split_qty INTEGER := 0;
    store_id UUID;
    item_type TEXT;
    warehouse_id_text TEXT;
    split_qty INT;
    actual_warehouse_store_id UUID;
    valid_warehouse_id UUID;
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

    -- Iterate through split locations manually instead of via jsonb_to_recordset to strictly handle types
    FOR split_entry IN SELECT * FROM jsonb_array_elements(NEW.split_locations)
    LOOP
        split_qty := (split_entry->>'qty')::INT;
        total_split_qty := total_split_qty + split_qty;
    END LOOP;

    IF total_split_qty > NEW.received_qty THEN
        RAISE EXCEPTION 'Sum of split quantities (%) exceeds received quantity (%)', total_split_qty, NEW.received_qty;
    END IF;

    -- Process each split location for warehouse inventory only
    -- Only process items that have a valid product_id for warehouse inventory
    IF NEW.product_id IS NOT NULL THEN
        FOR split_entry IN SELECT * FROM jsonb_array_elements(NEW.split_locations)
        LOOP
            warehouse_id_text := split_entry->>'warehouse_id';
            split_qty := (split_entry->>'qty')::INT;

             -- Validate warehouse_id before using
            IF warehouse_id_text IS NULL OR warehouse_id_text = '' THEN
                CONTINUE; 
            END IF;

            BEGIN
                valid_warehouse_id := warehouse_id_text::UUID;
            EXCEPTION WHEN OTHERS THEN
                CONTINUE;
            END;

            -- IMPROVED LOOKUP with Security permission:
            -- 1. Try to find if it's a warehouse user
            SELECT profiles.store_id INTO actual_warehouse_store_id
            FROM profiles
            WHERE id = valid_warehouse_id AND role = 'warehouse';
            
            -- 2. If not found via profile, check if it is a store ID directly
            IF actual_warehouse_store_id IS NULL THEN
                 SELECT id INTO actual_warehouse_store_id
                 FROM stores
                 WHERE id = valid_warehouse_id;
            END IF;

            -- If we found a valid warehouse user with a store assignment, update warehouse inventory
            IF actual_warehouse_store_id IS NOT NULL THEN
                -- Get item_type using product info
                BEGIN
                    SELECT COALESCE(p.product_type::TEXT, 'standard') INTO item_type
                    FROM products p
                    WHERE p.id = NEW.product_id
                    LIMIT 1;

                    IF NOT FOUND THEN
                        item_type := 'standard'; 
                    END IF;
                EXCEPTION
                    WHEN OTHERS THEN
                        item_type := 'standard'; 
                END;

                -- Upsert warehouse inventory record
                INSERT INTO warehouse_inventory (warehouse_id, product_id, qty, extra_qty, item_type, created_at, updated_at)
                VALUES (
                    actual_warehouse_store_id, 
                    NEW.product_id,
                    CASE WHEN NEW.is_extra THEN 0 ELSE split_qty END,
                    CASE WHEN NEW.is_extra THEN split_qty ELSE 0 END,
                    item_type,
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
                    actual_warehouse_store_id, 
                    store_id,
                    NEW.grn_id,
                    NEW.id,
                    NEW.product_id,
                    split_qty,
                    NEW.is_extra,
                    NOW()
                );
            END IF;
        END LOOP;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. Also fix create_inventory_addition_log just in case
CREATE OR REPLACE FUNCTION create_inventory_addition_log()
RETURNS TRIGGER 
SECURITY DEFINER -- Bypass RLS
SET search_path = public, extensions
AS $$
DECLARE
    grn_record RECORD;
    split_entry JSONB;
    warehouse_store_id UUID;
    split_qty INT;
    warehouse_id_text TEXT;
BEGIN
    -- Get the GRN details
    SELECT * INTO grn_record FROM grns WHERE id = NEW.grn_id;

    -- Log the addition to store inventory (main store receiving the GRN)
    INSERT INTO inventory_logs (
        product_id,
        store_id,
        quantity_change,
        reason,
        reference_id,
        created_at
    )
    VALUES (
        NEW.product_id,
        grn_record.store_id,
        NEW.received_qty,
        CASE
            WHEN NEW.is_extra THEN 'GRN Addition - Extra Item'
            ELSE 'GRN Addition - Original Item'
        END,
        NEW.grn_id,
        NOW()
    );

    -- If there are split locations, log those additions to warehouses too
    IF NEW.is_split AND NEW.split_locations IS NOT NULL THEN
        FOR split_entry IN SELECT * FROM jsonb_array_elements(NEW.split_locations)
        LOOP
            warehouse_id_text := split_entry->>'warehouse_id';
            
             -- Validate warehouse_id before casting
            IF warehouse_id_text IS NULL OR warehouse_id_text = '' THEN
                CONTINUE;
            END IF;

            BEGIN
                -- IMPROVED LOOKUP:
                -- 1. Try to find if it's a warehouse user
                SELECT store_id INTO warehouse_store_id
                FROM profiles
                WHERE id = warehouse_id_text::UUID AND role = 'warehouse';
                
                -- 2. If not found via profile, check if it is a store ID directly
                IF warehouse_store_id IS NULL THEN
                     SELECT id INTO warehouse_store_id
                     FROM stores
                     WHERE id = warehouse_id_text::UUID;
                END IF;
            EXCEPTION WHEN OTHERS THEN
                CONTINUE;
            END;

            IF warehouse_store_id IS NOT NULL THEN
                split_qty := (split_entry->>'qty')::INT;

                INSERT INTO inventory_logs (
                    product_id,
                    store_id,
                    quantity_change,
                    reason,
                    reference_id,
                    created_at
                )
                VALUES (
                    NEW.product_id,
                    warehouse_store_id,
                    split_qty,
                    'GRN Split Addition - Warehouse',
                    NEW.grn_id,
                    NOW()
                );
            END IF;
        END LOOP;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Log the migration completion
INSERT INTO schema_migrations (version, description, applied_at)
VALUES ('073_improve_grn_warehouse_lookup', 'Update GRN triggers to support both profile IDs and store IDs for warehouses', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();
