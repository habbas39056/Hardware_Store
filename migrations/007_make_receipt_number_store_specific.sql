-- Make receipt number generation store-specific to avoid conflicts between stores
-- Format: RCP-[STORE_PREFIX]-YYYYMMDD-NNNN

CREATE OR REPLACE FUNCTION generate_receipt_number()
RETURNS TRIGGER AS $$
DECLARE
  receipt_seq INTEGER;
  receipt_number TEXT;
  store_prefix TEXT;
BEGIN
  -- Get the store's name to create a prefix for the receipt number
  SELECT LEFT(UPPER(REGEXP_REPLACE(s.name, '[^A-Z0-9]', '', 'g')), 3)
  INTO store_prefix
  FROM stores s
  WHERE s.id = NEW.store_id;

  -- If for some reason the store name is not found, use a default
  IF store_prefix IS NULL OR store_prefix = '' THEN
    store_prefix := 'DEF';
  END IF;

  -- Get today's sequence number for this specific store
  -- Format is RCP-[STORE_PREFIX]-YYYYMMDD-NNNN, so we extract the number after the third hyphen
  SELECT COALESCE(MAX(
    CASE
      WHEN s.receipt_number ~ '^RCP-' || store_prefix || '-[0-9]{8}-([0-9]+)$'
      THEN CAST(REGEXP_REPLACE(s.receipt_number, '^RCP-' || store_prefix || '-[0-9]{8}-([0-9]+)$', '\1') AS INTEGER)
      ELSE 0
    END
  ), 0) + 1
  INTO receipt_seq
  FROM sales s
  WHERE s.receipt_number LIKE 'RCP-' || store_prefix || '-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-%'
  AND s.store_id = NEW.store_id; -- Ensure we only count receipts from the same store

  -- Generate receipt number in format: RCP-[STORE_PREFIX]-YYYYMMDD-NNNN
  receipt_number := 'RCP-' || store_prefix || '-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || LPAD(receipt_seq::TEXT, 4, '0');

  NEW.receipt_number := receipt_number;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Update the trigger to use the store-specific function
DROP TRIGGER IF EXISTS receipt_number_trigger ON sales;
CREATE TRIGGER receipt_number_trigger
  BEFORE INSERT ON sales
  FOR EACH ROW
  EXECUTE FUNCTION generate_receipt_number();