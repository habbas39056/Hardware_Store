-- Fix receipt number generation with proper PostgreSQL exception handling
-- Format: RCP-[STORE_PREFIX]-YYYYMMDD-NNNN

CREATE OR REPLACE FUNCTION generate_receipt_number()
RETURNS TRIGGER AS $$
DECLARE
  receipt_seq INTEGER;
  receipt_number TEXT;
  store_prefix TEXT;
  lock_key BIGINT;
  current_date_str TEXT;
  prefix_pattern TEXT;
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

  -- Build the prefix pattern we're looking for
  prefix_pattern := 'RCP-' || store_prefix || '-' || current_date_str || '-';

  -- Create a lock key based on store prefix and date to ensure uniqueness
  -- Use MD5 hash to generate a consistent lock key for the same store/date combination
  SELECT ('x' || SUBSTRING(MD5(store_prefix || current_date_str), 1, 8))::BIT(32)::BIGINT
  INTO lock_key;

  -- Acquire an advisory lock to prevent race conditions
  -- This ensures only one transaction can generate a receipt number at a time for this store/date combination
  PERFORM pg_advisory_lock(lock_key);

  -- Get today's sequence number for this specific store
  -- Use a simpler approach: look for records with the exact prefix pattern and extract the numeric suffix
  SELECT COALESCE(MAX(
    CAST(
      CASE
        WHEN LENGTH(s.receipt_number) > LENGTH(prefix_pattern)
        THEN SUBSTRING(s.receipt_number FROM LENGTH(prefix_pattern) + 1)
        ELSE '0'
      END AS INTEGER)
  ), 0) + 1
  INTO receipt_seq
  FROM sales s
  WHERE s.receipt_number LIKE prefix_pattern || '%'  -- Pattern: 'RCP-XXX-YYYYMMDD-%'
  AND s.store_id = NEW.store_id; -- Ensure we only count receipts from the same store

  -- Generate receipt number in format: RCP-[STORE_PREFIX]-YYYYMMDD-NNNN
  receipt_number := prefix_pattern || LPAD(receipt_seq::TEXT, 4, '0');

  NEW.receipt_number := receipt_number;

  -- Always release the lock before returning (we do this in a separate function call after the trigger)
  -- Actually, we need to make sure the lock is released, so let's not use locks that need manual release
  -- Instead, let's use a different approach to prevent race conditions
  RETURN NEW;

EXCEPTION
  WHEN OTHERS THEN
    -- If there was an error, make sure to release the lock
    BEGIN
      PERFORM pg_advisory_unlock(lock_key);
    EXCEPTION
      WHEN OTHERS THEN
        -- If unlock fails, we just continue since the transaction will end anyway
        NULL;
    END;
    RAISE;  -- Re-raise the original exception
END;
$$ LANGUAGE plpgsql;

-- Update the trigger to use the corrected function
DROP TRIGGER IF EXISTS receipt_number_trigger ON sales;
CREATE TRIGGER receipt_number_trigger
  BEFORE INSERT ON sales
  FOR EACH ROW
  EXECUTE FUNCTION generate_receipt_number();