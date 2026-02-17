-- Migration: Make grns.po_id nullable
-- Description: Allow creating GRNs without a single specific PO (multi-PO GRN support)
-- Date: 2026-02-16

-- Alter the grns table to make po_id nullable
ALTER TABLE grns ALTER COLUMN po_id DROP NOT NULL;

-- Log the migration completion
INSERT INTO schema_migrations (version, description, applied_at)
VALUES ('071_make_grn_po_id_nullable', 'Made po_id nullable in grns table to support multi-PO GRNs', NOW())
ON CONFLICT (version) DO UPDATE SET applied_at = NOW();
