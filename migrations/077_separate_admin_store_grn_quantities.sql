-- Add admin_received_qty column to purchase_order_items
ALTER TABLE purchase_order_items
ADD COLUMN IF NOT EXISTS admin_received_qty INTEGER DEFAULT 0;

-- Comment: This column tracks how many items have been received specifically via Admin GRNs.
-- It works independently of 'received_qty' which tracks Store GRNs.
