-- Migration 078: Backfill Admin GRNs and Quantities
-- Description: Ensure old Admin GRNs are flagged correctly and update admin_received_qty for existing items explicitly.

-- 1. Backfill 'is_admin_grn' for any GRN that has a vendor_id (assuming only Admin GRNs set vendor_id directly)
UPDATE grns
SET is_admin_grn = TRUE
WHERE vendor_id IS NOT NULL AND is_admin_grn IS NOT TRUE;

-- 2. Recalculate 'admin_received_qty' for purchase_order_items based on existing Admin GRNs
-- This ensures that if we missed updating it in previous code, it gets synced now.
-- We sum up quantities from grn_items belonging to Admin GRNs.

WITH admin_received_sums AS (
    SELECT 
        gi.po_item_id,
        SUM(gi.received_qty) as total_admin_received
    FROM grn_items gi
    JOIN grns g ON g.id = gi.grn_id
    WHERE g.is_admin_grn = TRUE
    AND gi.po_item_id IS NOT NULL
    GROUP BY gi.po_item_id
)
UPDATE purchase_order_items poi
SET admin_received_qty = ars.total_admin_received
FROM admin_received_sums ars
WHERE poi.id = ars.po_item_id;

-- 3. Ensure 'received_qty' is accurate for Store GRNs (optional but good for consistency)
-- Sum up quantities from grn_items belonging to Store GRNs (is_admin_grn = FALSE or NULL)

WITH store_received_sums AS (
    SELECT 
        gi.po_item_id,
        SUM(gi.received_qty) as total_store_received
    FROM grn_items gi
    JOIN grns g ON g.id = gi.grn_id
    WHERE (g.is_admin_grn = FALSE OR g.is_admin_grn IS NULL)
    AND gi.po_item_id IS NOT NULL
    GROUP BY gi.po_item_id
)
UPDATE purchase_order_items poi
SET received_qty = srs.total_store_received
FROM store_received_sums srs
WHERE poi.id = srs.po_item_id;
