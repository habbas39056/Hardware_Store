-- Fix the receipt number function with corrected regex syntax
-- Format: RCP-[STORE_PREFIX]-YYYYMMDD-NNNN

CREATE OR REPLACE FUNCTION generate_receipt_number()
RETURNS TRIGGER AS $$
DECLARE
  receipt_seq INTEGER;
  receipt_number TEXT;
  store_prefix TEXT;
  lock_key BIGINT;
  current_date_str TEXT;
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

  -- Get current date string
  current_date_str := TO_CHAR(NOW(), 'YYYYMMDD');

  -- Create a lock key based on store prefix and date to ensure uniqueness
  -- Use MD5 hash to generate a consistent lock key for the same store/date combination
  SELECT ('x' || SUBSTRING(MD5(store_prefix || current_date_str), 1, 8))::BIT(32)::BIGINT
  INTO lock_key;

  -- Acquire an advisory lock to prevent race conditions
  -- This ensures only one transaction can generate a receipt number at a time for this store/date combination
  PERFORM pg_advisory_lock(lock_key);

  BEGIN
    -- Get today's sequence number for this specific store
    -- Format is RCP-[STORE_PREFIX]-YYYYMMDD-NNNN, so we extract the number after the third hyphen
    SELECT COALESCE(MAX(
      CASE
        WHEN s.receipt_number LIKE 'RCP-' || store_prefix || '-' || current_date_str || '-%' AND
             s.receipt_number ~ ('^RCP-' || store_prefix || '-' || current_date_str || '-[0-9]{1,4}$')
        THEN CAST(SUBSTRING(s.receipt_number FROM LENGTH('RCP-' || store_prefix || '-' || current_date_str || '-') + 1) AS INTEGER)
        ELSE 0
      END
    ), 0) + 1
    INTO receipt_seq
    FROM sales s
    WHERE s.receipt_number LIKE 'RCP-' || store_prefix || '-' || current_date_str || '-%'
    AND s.store_id = NEW.store_id; -- Ensure we only count receipts from the same store

    -- Generate receipt number in format: RCP-[STORE_PREFIX]-YYYYMMDD-NNNN
    receipt_number := 'RCP-' || store_prefix || '-' || current_date_str || '-' || LPAD(receipt_seq::TEXT, 4, '0');

    NEW.receipt_number := receipt_number;
    RETURN NEW;
  FINALLY
    -- Always release the lock, even if an error occurs
    PERFORM pg_advisory_unlock(lock_key);
  END;
END;
$$ LANGUAGE plpgsql;

-- Update the trigger to use the corrected function
DROP TRIGGER IF EXISTS receipt_number_trigger ON sales;
CREATE TRIGGER receipt_number_trigger
  BEFORE INSERT ON sales
  FOR EACH ROW
  EXECUTE FUNCTION generate_receipt_number();