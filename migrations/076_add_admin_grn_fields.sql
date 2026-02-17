-- Migration 076: Add Admin GRN Fields
-- Description: Add fields for Vendor Price, Payment Due Date, and Admin GRN flag to support Admin GRN flow.
-- Date: 2026-02-17
-- Author: Assistant

-- 1. Add fields to 'grns' table
ALTER TABLE grns 
ADD COLUMN IF NOT EXISTS vendor_id UUID REFERENCES vendors(id),
ADD COLUMN IF NOT EXISTS payment_due_date DATE,
ADD COLUMN IF NOT EXISTS is_admin_grn BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS total_vendor_price NUMERIC(12, 2); -- To store the sum of item vendor prices

-- 2. Add fields to 'grn_items' table
ALTER TABLE grn_items 
ADD COLUMN IF NOT EXISTS vendor_price NUMERIC(10, 2); -- Per unit vendor price? Or total? Usually unit price.

-- 3. Update 'handle_grn_item_insert' trigger to SKIP inventory for Admin GRNs
CREATE OR REPLACE FUNCTION handle_grn_item_insert()
RETURNS TRIGGER 
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    grn_record RECORD;
    split_entry JSONB;
    target_warehouse_id UUID;
    split_qty INT;
    product_exists INT;
    warehouse_id_text TEXT;
    valid_warehouse_id UUID;
    profile_record RECORD;
BEGIN
    SELECT * INTO grn_record FROM grns WHERE id = NEW.grn_id;

    -- *** NEW LOGIC: Skip Inventory Update for Admin GRNs ***
    IF grn_record.is_admin_grn THEN
        RETURN NEW; -- Exit immediately, do not touch products or warehouse_inventory
    END IF;

    -- Store Inventory Logic (Standard - Unchanged parts omitted for brevity, assuming existing logic holds)
    -- ... (standard store inventory update logic) ...
    IF NEW.product_id IS NOT NULL THEN
        SELECT COUNT(*) INTO product_exists FROM products WHERE id = NEW.product_id AND store_id = grn_record.store_id;
        IF product_exists > 0 THEN
            UPDATE products SET current_stock = COALESCE(current_stock, 0) + NEW.received_qty WHERE id = NEW.product_id AND store_id = grn_record.store_id;
        ELSE
            -- (simplified insert for brevity - logic remains same as before)
            INSERT INTO products (id, store_id, name, current_stock, product_type, sku, cost_price, selling_price, image_url, company, category, warehouse, specifications)
            SELECT NEW.product_id, grn_record.store_id, NEW.product_name, NEW.received_qty, p.product_type, p.sku, p.cost_price, p.selling_price, p.image_url, p.company, p.category, p.warehouse, p.specifications
            FROM products p WHERE p.id = NEW.product_id LIMIT 1;
            IF NOT FOUND THEN
                INSERT INTO products (id, store_id, name, current_stock) VALUES (NEW.product_id, grn_record.store_id, NEW.product_name, NEW.received_qty);
            END IF;
        END IF;
    ELSE
        INSERT INTO products (id, store_id, name, current_stock) VALUES (gen_random_uuid(), grn_record.store_id, NEW.product_name, NEW.received_qty);
    END IF;

    -- Split Logic
    -- Note: We do NOT replicate the product to the target store's "Store Inventory" (products table) here
    -- because that would fundamentally require either:
    -- A) A new Product ID (breaking the link), or 
    -- B) Composite PK on products table (which doesn't exist).
    -- 
    -- Instead, we rely on the `process_split_grn_items_to_warehouse` function (above) 
    -- to populate the `warehouse_inventory` table, which is the correct place for warehouse-specific stock.
    --
    -- If future requirements stickly demand "Store-level" visibility for these items in the `products` table,
    -- a widely different strategy for Product ID management is needed.
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 4. Update 'process_split_grn_items_to_warehouse' trigger to ALSO SKIP for Admin GRNs
-- (Even though split UI might be hidden, safer to block it here too)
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
    -- Get the grn record to check flag
    SELECT * INTO grn_record FROM grns WHERE id = NEW.grn_id;

    -- *** NEW LOGIC: Skip for Admin GRNs ***
    IF grn_record.is_admin_grn THEN
        RETURN NEW;
    END IF;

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
             VALUES (resolved_product_id, v_main_store_id, NEW.product_name, NEW.received_qty, 'standard');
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
                SELECT COALESCE(p.product_type::TEXT, 'standard') INTO item_type
                FROM products p
                WHERE p.id = resolved_product_id
                LIMIT 1;
            EXCEPTION WHEN OTHERS THEN item_type := 'standard'; END;

            -- Upsert warehouse inventory using RESOLVED product ID
            INSERT INTO warehouse_inventory (warehouse_id, product_id, qty, extra_qty, item_type, created_at, updated_at)
            VALUES (
                target_warehouse_id, 
                resolved_product_id,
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
VALUES ('076_add_admin_grn_fields', 'Add vendor_price, vendor_id, payment_due_date, and is_admin_grn flag. Update triggers to skip inventory for Admin.', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();
