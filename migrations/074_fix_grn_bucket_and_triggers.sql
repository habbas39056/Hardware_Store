-- Migration 074: Fix GRN logic
-- 1. Create 'grn-images' storage bucket if it doesn't exist
-- 2. Update trigger functions with SECURITY DEFINER and DEBUG LOGGING to fix warehouse inventory issues

-- Part 1: Storage Bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('grn-images', 'grn-images', true)
ON CONFLICT (id) DO NOTHING;

-- Policies for grn-images
-- Allow public read access
CREATE POLICY "Public Access"
ON storage.objects FOR SELECT
USING ( bucket_id = 'grn-images' );

-- Allow authenticated users to upload
CREATE POLICY "Authenticated Upload"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK ( bucket_id = 'grn-images' );

-- Part 2: Fix Triggers with Logging
-- We use SECURITY DEFINER to ensure we can read profiles/stores regardless of RLS
-- We add RAISE WARNING statements to help debug where the logic fails

CREATE OR REPLACE FUNCTION process_split_grn_items_to_warehouse()
RETURNS TRIGGER 
SECURITY DEFINER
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
    -- DEBUG LOG
    RAISE WARNING 'DEBUG: Starting process_split_grn_items_to_warehouse for GRN Item %', NEW.id;

    -- Exit early if not a split item or no split locations
    IF NEW.is_split = false OR NEW.split_locations IS NULL THEN
        RAISE WARNING 'DEBUG: Item is not split or no locations. IsSplit: %, Locations: %', NEW.is_split, NEW.split_locations;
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

    -- Get the store_id from the grn record
    SELECT g.store_id INTO store_id
    FROM grns g
    WHERE g.id = NEW.grn_id;

    -- Process each split location
    FOR split_entry IN SELECT * FROM jsonb_array_elements(NEW.split_locations)
    LOOP
        warehouse_id_text := split_entry->>'warehouse_id';
        split_qty := (split_entry->>'qty')::INT;

        RAISE WARNING 'DEBUG: Processing split entry. WarehouseID: %, Qty: %', warehouse_id_text, split_qty;

        -- Validate warehouse_id before casting
        IF warehouse_id_text IS NULL OR warehouse_id_text = '' THEN
            RAISE WARNING 'DEBUG: Skipping empty warehouse ID';
            CONTINUE;
        END IF;

        BEGIN
            valid_warehouse_id := warehouse_id_text::UUID;
        EXCEPTION WHEN OTHERS THEN
            RAISE WARNING 'DEBUG: Invalid UUID format for warehouse ID: %', warehouse_id_text;
            CONTINUE;
        END;

        actual_warehouse_store_id := NULL;

        -- IMPROVED LOOKUP:
        -- 1. Try to find if it's a warehouse user
        SELECT profiles.store_id INTO actual_warehouse_store_id
        FROM profiles
        WHERE id = valid_warehouse_id; -- AND role = 'warehouse'; -- Removed role check for debugging laxity, or maybe user has different role?

        RAISE WARNING 'DEBUG: Lookup via Profile returned StoreID: %', actual_warehouse_store_id;
        
        -- 2. If not found via profile, check if it is a store ID directly
        IF actual_warehouse_store_id IS NULL THEN
             SELECT id INTO actual_warehouse_store_id
             FROM stores
             WHERE id = valid_warehouse_id;
             RAISE WARNING 'DEBUG: Lookup via Store Table returned StoreID: %', actual_warehouse_store_id;
        END IF;

        -- If we found a valid warehouse user with a store assignment, update warehouse inventory
        IF actual_warehouse_store_id IS NOT NULL THEN
            -- Get item_type using product info
            IF NEW.product_id IS NOT NULL THEN
                BEGIN
                    SELECT COALESCE(p.product_type::TEXT, 'standard') INTO item_type
                    FROM products p
                    WHERE p.id = NEW.product_id
                    LIMIT 1;
                EXCEPTION
                    WHEN OTHERS THEN
                        item_type := 'standard'; 
                END;
            ELSE
                 item_type := 'standard';
            END IF;

            RAISE WARNING 'DEBUG: Upserting Warehouse Inventory. StoreID: %, ProductID: %, Qty: %', actual_warehouse_store_id, NEW.product_id, split_qty;

            -- Upsert warehouse inventory record
            INSERT INTO warehouse_inventory (warehouse_id, product_id, qty, extra_qty, item_type, created_at, updated_at)
            VALUES (
                actual_warehouse_store_id, 
                NEW.product_id,
                CASE WHEN NEW.is_extra THEN 0 ELSE split_qty END,
                CASE WHEN NEW.is_extra THEN split_qty ELSE 0 END,
                COALESCE(item_type, 'standard'),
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
        ELSE
             RAISE WARNING 'DEBUG: Could not resolve Warehouse Store ID for input ID: %', valid_warehouse_id;
        END IF;
    END LOOP;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. Update handle_grn_item_insert with similar logging and fix
CREATE OR REPLACE FUNCTION handle_grn_item_insert()
RETURNS TRIGGER 
SECURITY DEFINER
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
            -- (Insert logic as before...)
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
        -- Extra Item
        INSERT INTO products (id, store_id, name, current_stock)
        VALUES (gen_random_uuid(), grn_record.store_id, NEW.product_name, NEW.received_qty);
    END IF;

    -- Handle split inventory distribution to warehouses (CREATE PRODUCTS IN WAREHOUSE IF NOT EXISTS)
    IF NEW.is_split AND NEW.split_locations IS NOT NULL THEN
        FOR split_entry IN SELECT * FROM jsonb_array_elements(NEW.split_locations)
        LOOP
            warehouse_id_text := split_entry->>'warehouse_id';
            IF warehouse_id_text IS NULL OR warehouse_id_text = '' THEN CONTINUE; END IF;

            BEGIN
                SELECT store_id INTO warehouse_store_id FROM profiles WHERE id = warehouse_id_text::UUID;
                IF warehouse_store_id IS NULL THEN
                     SELECT id INTO warehouse_store_id FROM stores WHERE id = warehouse_id_text::UUID;
                END IF;
            EXCEPTION WHEN OTHERS THEN CONTINUE;
            END;

            IF warehouse_store_id IS NOT NULL THEN
                split_qty := (split_entry->>'qty')::INT;

                IF NEW.product_id IS NOT NULL THEN
                    SELECT COUNT(*) INTO product_exists FROM products WHERE id = NEW.product_id AND store_id = warehouse_store_id;
                    IF product_exists > 0 THEN
                        UPDATE products SET current_stock = COALESCE(current_stock, 0) + split_qty WHERE id = NEW.product_id AND store_id = warehouse_store_id;
                    ELSE
                        -- Copy product logic...
                        INSERT INTO products (id, store_id, name, current_stock, product_type, sku, cost_price, selling_price, image_url, company, category, warehouse, specifications)
                        SELECT NEW.product_id, warehouse_store_id, NEW.product_name, split_qty, p.product_type, p.sku, p.cost_price, p.selling_price, p.image_url, p.company, p.category, p.warehouse, p.specifications
                        FROM products p WHERE p.id = NEW.product_id LIMIT 1;

                        IF NOT FOUND THEN
                            INSERT INTO products (id, store_id, name, current_stock) VALUES (NEW.product_id, warehouse_store_id, NEW.product_name, split_qty);
                        END IF;
                    END IF;
                ELSE
                    -- Extra item in warehouse
                     INSERT INTO products (id, store_id, name, current_stock)
                     VALUES (gen_random_uuid(), warehouse_store_id, NEW.product_name, split_qty);
                END IF;
            END IF;
        END LOOP;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

INSERT INTO schema_migrations (version, description, applied_at)
VALUES ('074_fix_grn_bucket_and_debug_triggers', 'Create GRN images bucket and fix triggers with debug logs', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();
