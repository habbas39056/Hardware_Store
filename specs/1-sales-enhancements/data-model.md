# Data Model: Sales Enhancements

**Feature**: 1-sales-enhancements
**Created**: 2025-12-25
**Status**: Draft

## Updated Sales Entity

### Sales Table Schema
```sql
sales (
  id: UUID (primary key, default: gen_random_uuid())
  store_id: UUID (foreign key → stores.id)
  user_id: UUID (foreign key → profiles.id)
  customer_id: UUID (foreign key → customers.id)
  total_amount: NUMERIC
  discount: NUMERIC (default 0) -- NEW FIELD
  final_amount: NUMERIC -- calculated as total_amount - discount
  is_admin_sale: BOOLEAN (default false) -- NEW FIELD
  receipt_number: TEXT (unique) -- NEW FIELD
  payment_type: TEXT
  created_at: TIMESTAMP (default: now())
  updated_at: TIMESTAMP
)
```

### Validation Rules
1. **Discount**: Must be >= 0 and <= total_amount
2. **Receipt Number**: Must be unique across all sales
3. **Final Amount**: Must be >= 0 (total_amount - discount >= 0)
4. **Foreign Keys**: All existing foreign key constraints remain intact

### State Transitions
- **Sale Creation**: New sale record created with provided details
- **Receipt Generation**: receipt_number assigned upon successful sale completion
- **Discount Application**: discount value applied, final_amount calculated

## Sale Items Entity (Unchanged)
```sql
sale_items (
  id: UUID (primary key, default: gen_random_uuid())
  sale_id: UUID (foreign key → sales.id)
  product_id: UUID (foreign key → products.id)
  quantity: INTEGER
  unit_price: NUMERIC
  total_price: NUMERIC -- calculated as quantity * unit_price
)
```

## User/Profile Entity (Referenced for Role)
```sql
profiles (
  id: UUID (primary key, references auth.users)
  store_id: UUID (foreign key → stores.id)
  role: TEXT (e.g., 'admin', 'store_user')
  created_at: TIMESTAMP
  updated_at: TIMESTAMP
)
```

## Stores Entity (Referenced)
```sql
stores (
  id: UUID (primary key)
  name: TEXT
  created_at: TIMESTAMP
  updated_at: TIMESTAMP
)
```

## Customers Entity (Referenced)
```sql
customers (
  id: UUID (primary key)
  name: TEXT
  email: TEXT
  created_at: TIMESTAMP
  updated_at: TIMESTAMP
)
```

## Database Constraints

### New Constraints for Sales Table
1. **Discount Constraint**: CHECK (discount >= 0 AND discount <= total_amount)
2. **Final Amount Constraint**: CHECK (total_amount - discount >= 0)
3. **Receipt Number Unique Constraint**: UNIQUE (receipt_number)

### Existing Foreign Key Constraints (Preserved)
1. **Store Reference**: FOREIGN KEY (store_id) REFERENCES stores(id)
2. **User Reference**: FOREIGN KEY (user_id) REFERENCES profiles(id)
3. **Customer Reference**: FOREIGN KEY (customer_id) REFERENCES customers(id)
4. **Sale Items Reference**: FOREIGN KEY (sale_id) REFERENCES sales(id) in sale_items table

## Indexes for Performance

### Recommended Indexes
1. **Sales by Store**: CREATE INDEX idx_sales_store_id ON sales(store_id)
2. **Sales by Date**: CREATE INDEX idx_sales_created_at ON sales(created_at)
3. **Receipt Number**: CREATE INDEX idx_sales_receipt_number ON sales(receipt_number) -- for unique lookups
4. **Sales by Store and Date**: CREATE INDEX idx_sales_store_date ON sales(store_id, created_at) -- for history queries

## Row Level Security Policies

### Sales RLS Policy
```sql
-- Policy for sales table
-- Admin users can access all sales
-- Store users can only access sales from their assigned store

CREATE POLICY "Allow admin full access to sales" ON sales
FOR ALL TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
);

CREATE POLICY "Allow store users access to their store sales" ON sales
FOR ALL TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.store_id = sales.store_id
    AND profiles.role != 'admin'
  )
);
```

## Receipt Number Generation

### Approach 1: Database Trigger
```sql
-- Function to generate receipt number
CREATE OR REPLACE FUNCTION generate_receipt_number()
RETURNS TRIGGER AS $$
DECLARE
  receipt_seq INTEGER;
  receipt_number TEXT;
BEGIN
  -- Get today's sequence number
  SELECT COALESCE(MAX(CAST(SUBSTRING(receipt_number FROM 12) AS INTEGER)), 0) + 1
  INTO receipt_seq
  FROM sales
  WHERE receipt_number LIKE 'RCP-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-%';

  -- Generate receipt number in format: RCP-YYYYMMDD-NNNN
  receipt_number := 'RCP-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || LPAD(receipt_seq::TEXT, 4, '0');

  NEW.receipt_number := receipt_number;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-generate receipt number before insert
CREATE TRIGGER receipt_number_trigger
  BEFORE INSERT ON sales
  FOR EACH ROW
  EXECUTE FUNCTION generate_receipt_number();
```

### Approach 2: Application Level (Alternative)
If the trigger approach is too complex, receipt numbers can be generated at the application level before inserting the record into the database.