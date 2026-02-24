-- Add grn_number column to grns table
ALTER TABLE grns
ADD COLUMN IF NOT EXISTS grn_number VARCHAR(255) UNIQUE;

-- We could optionally backfill existing GRNs with a generated number here, but realistically 
-- new GRNs will just start picking up from 1[Date] without issue.
