-- Fix for GRN functionality
-- This script will clean up conflicting triggers and functions and reinstall the correct ones

-- First, drop all existing GRN-related triggers and functions to clean slate
DROP TRIGGER IF EXISTS trigger_handle_grn_item_insert ON grn_items;
DROP TRIGGER IF EXISTS trigger_create_inventory_addition_log ON grn_items;
DROP FUNCTION IF EXISTS handle_grn_item_insert();
DROP FUNCTION IF EXISTS create_inventory_addition_log();

-- Create the corrected function to handle inventory updates when GRN items are created
CREATE OR REPLACE FUNCTION handle_grn_item_insert()
RETURNS TRIGGER AS $$
DECLARE
    grn_record RECORD;
    split_entry JSONB;
    warehouse_store_id UUID;
    split_qty INT;
    product_exists INT;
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
            -- Get the warehouse store_id from the profile
            SELECT store_id INTO warehouse_store_id
            FROM profiles
            WHERE id = (split_entry->>'warehouse_id')::UUID AND role = 'warehouse';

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

-- Create the corrected function to track inventory additions from GRNs
CREATE OR REPLACE FUNCTION create_inventory_addition_log()
RETURNS TRIGGER AS $$
DECLARE
    grn_record RECORD;
    split_entry JSONB;
    warehouse_store_id UUID;
    split_qty INT;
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
            -- Get the warehouse store_id from the profile
            SELECT store_id INTO warehouse_store_id
            FROM profiles
            WHERE id = (split_entry->>'warehouse_id')::UUID AND role = 'warehouse';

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

-- Create triggers to call the functions when a new GRN item is inserted
CREATE TRIGGER trigger_handle_grn_item_insert
    AFTER INSERT ON grn_items
    FOR EACH ROW
    EXECUTE FUNCTION handle_grn_item_insert();

CREATE TRIGGER trigger_create_inventory_addition_log
    AFTER INSERT ON grn_items
    FOR EACH ROW
    EXECUTE FUNCTION create_inventory_addition_log();

-- Update schema migrations table
INSERT INTO schema_migrations (version, description, applied_at)
VALUES ('066_fix_grn_warehouse_inventory', 'Fixed GRN functionality and warehouse inventory updates', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();

-- Verify the functions and triggers were created
SELECT proname FROM pg_proc WHERE proname LIKE '%grn%';
SELECT tgname, tablname FROM pg_trigger t JOIN pg_class c ON t.tgrelid = c.oid WHERE tgname LIKE '%grn%';