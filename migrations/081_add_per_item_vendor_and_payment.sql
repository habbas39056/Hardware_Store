-- Migration 081: Add Per-Item Vendor and Payment Due Date to GRN Items
-- Description: Move vendor_id and payment_due_date from GRN-level to per-item on grn_items table
-- Date: 2026-02-20

ALTER TABLE grn_items 
ADD COLUMN IF NOT EXISTS vendor_id UUID REFERENCES vendors(id),
ADD COLUMN IF NOT EXISTS vendor_name TEXT,
ADD COLUMN IF NOT EXISTS payment_due_date DATE;

INSERT INTO schema_migrations (version, description, applied_at)
VALUES ('081_add_per_item_vendor_and_payment', 'Add vendor_id and payment_due_date to grn_items for per-item tracking', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();
