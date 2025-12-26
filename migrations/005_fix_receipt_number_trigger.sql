-- Fix the receipt number generation trigger to avoid ambiguous column references

-- Update the receipt number generation function to be more specific
CREATE OR REPLACE FUNCTION generate_receipt_number()
RETURNS TRIGGER AS $$
DECLARE
  receipt_seq INTEGER;
  receipt_number TEXT;
BEGIN
  -- Get today's sequence number - use regex to extract the number after the date part
  -- Format is RCP-YYYYMMDD-NNNN, so we extract the number after the second hyphen
  SELECT COALESCE(MAX(
    CASE
      WHEN s.receipt_number ~ '^RCP-[0-9]{8}-([0-9]+)$'
      THEN CAST(REGEXP_REPLACE(s.receipt_number, '^RCP-[0-9]{8}-([0-9]+)$', '\1') AS INTEGER)
      ELSE 0
    END
  ), 0) + 1
  INTO receipt_seq
  FROM sales s
  WHERE s.receipt_number LIKE 'RCP-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-%';

  -- Generate receipt number in format: RCP-YYYYMMDD-NNNN
  receipt_number := 'RCP-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || LPAD(receipt_seq::TEXT, 4, '0');

  NEW.receipt_number := receipt_number;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Update the trigger to use the fixed function
DROP TRIGGER IF EXISTS receipt_number_trigger ON sales;
CREATE TRIGGER receipt_number_trigger
  BEFORE INSERT ON sales
  FOR EACH ROW
  EXECUTE FUNCTION generate_receipt_number();