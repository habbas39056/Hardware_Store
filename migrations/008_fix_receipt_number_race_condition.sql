-- Fix the receipt number race condition by using PostgreSQL advisory locks
-- Format: RCP-[STORE_PREFIX]-YYYYMMDD-NNNN

CREATE OR REPLACE FUNCTION generate_receipt_number()
RETURNS TRIGGER AS $$
DECLARE
  receipt_seq INTEGER;
  receipt_number TEXT;
  store_prefix TEXT;
  lock_key BIGINT;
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

  -- Create a lock key based on store prefix and date to ensure uniqueness
  -- Use MD5 hash to generate a consistent lock key for the same store/date combination
  SELECT ('x' || SUBSTRING(MD5(store_prefix || TO_CHAR(NOW(), 'YYYYMMDD')), 1, 8))::BIT(32)::BIGINT
  INTO lock_key;

  -- Acquire an advisory lock to prevent race conditions
  -- This ensures only one transaction can generate a receipt number at a time for this store/date combination
  PERFORM pg_advisory_lock(lock_key);

  BEGIN
    -- Get today's sequence number for this specific store
    -- Filter by LIKE to get records for today for this store, then extract the number
    -- The LIKE clause already ensures the format we want, so we don't need additional regex
    SELECT COALESCE(MAX(
      CAST(SUBSTRING(s.receipt_number FROM LENGTH('RCP-' || store_prefix || '-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-') + 1) AS INTEGER)
    ), 0) + 1
    INTO receipt_seq
    FROM sales s
    WHERE s.receipt_number LIKE 'RCP-' || store_prefix || '-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-%'
    AND s.store_id = NEW.store_id; -- Ensure we only count receipts from the same store

    -- Generate receipt number in format: RCP-[STORE_PREFIX]-YYYYMMDD-NNNN
    receipt_number := 'RCP-' || store_prefix || '-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || LPAD(receipt_seq::TEXT, 4, '0');

    NEW.receipt_number := receipt_number;
    RETURN NEW;
  FINALLY
    -- Always release the lock, even if an error occurs
    PERFORM pg_advisory_unlock(lock_key);
  END;
END;
$$ LANGUAGE plpgsql;

-- Update the trigger to use the race-condition-safe function
DROP TRIGGER IF EXISTS receipt_number_trigger ON sales;
CREATE TRIGGER receipt_number_trigger
  BEFORE INSERT ON sales
  FOR EACH ROW
  EXECUTE FUNCTION generate_receipt_number();