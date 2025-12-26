# Quickstart Guide: Sales Enhancements Development

**Feature**: 1-sales-enhancements
**Created**: 2025-12-25

## Prerequisites

Before starting development on the sales enhancements feature, ensure you have:

1. **Development Environment**:
   - Node.js (v16 or higher)
   - npm or yarn package manager
   - Supabase CLI installed
   - PostgreSQL client (for direct database access if needed)

2. **Project Setup**:
   - Clone the repository
   - Install dependencies: `npm install` or `yarn install`
   - Set up Supabase project and configure environment variables
   - Run existing database migrations

3. **Environment Variables**:
   - `NEXT_PUBLIC_SUPABASE_URL`: Your Supabase project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Your Supabase anonymous key
   - `SUPABASE_SERVICE_ROLE_KEY`: Service role key for server-side operations

## Database Setup

### 1. Apply Schema Changes

First, apply the required database schema changes to add the new fields to the sales table:

```sql
-- Add new columns to sales table
ALTER TABLE sales ADD COLUMN discount NUMERIC DEFAULT 0;
ALTER TABLE sales ADD COLUMN is_admin_sale BOOLEAN DEFAULT FALSE;
ALTER TABLE sales ADD COLUMN receipt_number TEXT;

-- Add unique constraint to receipt_number
ALTER TABLE sales ADD CONSTRAINT receipt_number_unique UNIQUE (receipt_number);

-- Add check constraint for discount validation
ALTER TABLE sales ADD CONSTRAINT valid_discount CHECK (discount >= 0 AND discount <= total_amount);

-- Add index for performance
CREATE INDEX idx_sales_receipt_number ON sales(receipt_number);
CREATE INDEX idx_sales_store_created_at ON sales(store_id, created_at);
```

### 2. Set Up Row Level Security (RLS)

Enable RLS and create policies for role-based access:

```sql
-- Enable RLS on sales table
ALTER TABLE sales ENABLE ROW LEVEL SECURITY;

-- Create policy for admin access
CREATE POLICY "Allow admin full access to sales" ON sales
FOR ALL TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
);

-- Create policy for store user access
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

### 3. Optional: Receipt Number Generation Trigger

To automatically generate receipt numbers, you can create a trigger:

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

## Development Workflow

### 1. Backend Development

#### Create Sale Endpoint (`pages/api/sales/index.js` or `app/api/sales/route.js`)

```javascript
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { storeId, customerId, items, discount = 0, paymentType } = req.body;
  const user = await getCurrentUser(req); // Implement user authentication check

  // Calculate total amount
  const totalAmount = items.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0);

  // Validate discount
  if (discount < 0 || discount > totalAmount) {
    return res.status(400).json({ error: 'Invalid discount amount' });
  }

  const finalAmount = totalAmount - discount;

  // Check user permissions for store
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role, store_id')
    .eq('id', user.id)
    .single();

  if (profileError || (!profile.role === 'admin' && profile.store_id !== storeId)) {
    return res.status(403).json({ error: 'Unauthorized to create sale for this store' });
  }

  // Insert sale
  const { data: sale, error: saleError } = await supabase
    .from('sales')
    .insert([{
      store_id: storeId,
      user_id: user.id,
      customer_id: customerId,
      total_amount: totalAmount,
      discount: discount,
      final_amount: finalAmount,
      payment_type: paymentType,
      is_admin_sale: profile.role === 'admin'
    }])
    .select()
    .single();

  if (saleError) {
    return res.status(500).json({ error: saleError.message });
  }

  // Insert sale items
  const saleItems = items.map(item => ({
    sale_id: sale.id,
    product_id: item.productId,
    quantity: item.quantity,
    unit_price: item.unitPrice,
    total_price: item.quantity * item.unitPrice
  }));

  const { error: itemsError } = await supabase
    .from('sale_items')
    .insert(saleItems);

  if (itemsError) {
    return res.status(500).json({ error: itemsError.message });
  }

  // Fetch complete sale data to return
  const { data: completeSale, error: fetchError } = await supabase
    .from('sales')
    .select(`
      *,
      customer:customers(name, email),
      items:sale_items(*, product:products(name))
    `)
    .eq('id', sale.id)
    .single();

  if (fetchError) {
    return res.status(500).json({ error: fetchError.message });
  }

  res.status(201).json({ success: true, data: completeSale });
}
```

#### Sale History Endpoint (`pages/api/sales/history.js` or `app/api/sales/history/route.js`)

```javascript
export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const user = await getCurrentUser(req); // Implement user authentication check
  const { storeId, startDate, endDate, page = 1, limit = 20 } = req.query;

  // Build query based on user role
  let query = supabase
    .from('sales')
    .select(`
      *,
      customer:customers(name),
      items:sale_items(quantity, unit_price, product:products(name))
    `)
    .order('created_at', { ascending: false });

  // Apply filters based on user role
  if (user.role !== 'admin') {
    // Store users can only see their store's sales
    const { data: profile } = await supabase
      .from('profiles')
      .select('store_id')
      .eq('id', user.id)
      .single();

    query = query.eq('store_id', profile.store_id);
  } else if (storeId) {
    // Admin can filter by specific store
    query = query.eq('store_id', storeId);
  }

  // Apply date filters
  if (startDate) {
    query = query.gte('created_at', startDate);
  }
  if (endDate) {
    query = query.lte('created_at', endDate);
  }

  // Apply pagination
  const offset = (page - 1) * limit;
  query = query.range(offset, offset + limit - 1);

  const { data, error, count } = await query;

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  res.status(200).json({
    success: true,
    data: {
      sales: data,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count,
        pages: Math.ceil(count / limit)
      }
    }
  });
}
```

### 2. Frontend Development

#### Enhanced Sale Creation Form

Create or update the sale creation page to include a discount field:

```jsx
// pages/sales/create.js or app/sales/create/page.js
import { useState } from 'react';
import { createSale } from '../../lib/sales-api';

export default function CreateSalePage() {
  const [discount, setDiscount] = useState(0);
  const [cartItems, setCartItems] = useState([]);
  const [customer, setCustomer] = useState('');
  const [paymentType, setPaymentType] = useState('cash');

  const calculateTotal = () => {
    const subtotal = cartItems.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0);
    return subtotal - discount;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const saleData = {
      storeId: getCurrentStoreId(), // Implement this function
      customerId: customer,
      items: cartItems,
      discount: parseFloat(discount),
      paymentType
    };

    try {
      const result = await createSale(saleData);
      // Handle successful sale creation
      alert(`Sale completed! Receipt: ${result.data.receiptNumber}`);

      // Option to print receipt
      if (confirm('Print receipt?')) {
        window.open(`/api/sales/receipt/${result.data.receiptNumber}/print`, '_blank');
      }
    } catch (error) {
      console.error('Error creating sale:', error);
      alert('Error creating sale: ' + error.message);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      {/* Existing form fields */}

      <div>
        <label>Discount:</label>
        <input
          type="number"
          value={discount}
          onChange={(e) => setDiscount(e.target.value)}
          min="0"
          max={cartItems.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0)}
        />
      </div>

      <div>
        <strong>Total:</strong> ${calculateTotal().toFixed(2)}
      </div>

      <button type="submit">Complete Sale</button>
    </form>
  );
}
```

#### Sale History Page

Create a sale history page with role-based filtering:

```jsx
// pages/sales/history.js or app/sales/history/page.js
import { useState, useEffect } from 'react';
import { getSaleHistory } from '../../lib/sales-api';

export default function SaleHistoryPage() {
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    storeId: ''
  });

  useEffect(() => {
    fetchSales();
  }, [filters]);

  const fetchSales = async () => {
    setLoading(true);
    try {
      const result = await getSaleHistory(filters);
      setSales(result.data.sales);
    } catch (error) {
      console.error('Error fetching sales:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h1>Sale History</h1>

      <div className="filters">
        <input
          type="date"
          value={filters.startDate}
          onChange={(e) => setFilters({...filters, startDate: e.target.value})}
          placeholder="Start Date"
        />
        <input
          type="date"
          value={filters.endDate}
          onChange={(e) => setFilters({...filters, endDate: e.target.value})}
          placeholder="End Date"
        />
        {/* Show store filter only for admins */}
      </div>

      {loading ? (
        <p>Loading...</p>
      ) : (
        <table className="sales-table">
          <thead>
            <tr>
              <th>Receipt #</th>
              <th>Date</th>
              <th>Customer</th>
              <th>Total</th>
              <th>Discount</th>
              <th>Final Amount</th>
              <th>Payment Type</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {sales.map(sale => (
              <tr key={sale.id}>
                <td>{sale.receipt_number}</td>
                <td>{new Date(sale.created_at).toLocaleDateString()}</td>
                <td>{sale.customer?.name}</td>
                <td>${sale.total_amount}</td>
                <td>${sale.discount}</td>
                <td>${sale.final_amount}</td>
                <td>{sale.payment_type}</td>
                <td>
                  <button onClick={() => window.open(`/api/sales/receipt/${sale.receipt_number}/print`, '_blank')}>
                    Print Receipt
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
```

### 3. Testing

#### Unit Tests

Create tests for the new functionality:

```javascript
// __tests__/sales.test.js
import { calculateFinalAmount, validateDiscount } from '../lib/sales-utils';

describe('Sales Utilities', () => {
  test('calculate final amount with discount', () => {
    expect(calculateFinalAmount(100, 10)).toBe(90);
    expect(calculateFinalAmount(50, 0)).toBe(50);
    expect(calculateFinalAmount(30, 30)).toBe(0);
  });

  test('validate discount', () => {
    expect(validateDiscount(100, 10)).toBe(true);
    expect(validateDiscount(50, 60)).toBe(false); // discount > total
    expect(validateDiscount(100, -5)).toBe(false); // negative discount
  });
});
```

#### Integration Tests

Test the API endpoints:

```javascript
// __tests__/api/sales.test.js
import { createTestSale, getSaleHistory } from '../test-utils';

describe('Sales API', () => {
  test('create sale with discount', async () => {
    const saleData = {
      storeId: 'test-store-id',
      customerId: 'test-customer-id',
      items: [{ productId: 'test-product-id', quantity: 2, unitPrice: 10 }],
      discount: 5,
      paymentType: 'cash'
    };

    const response = await createTestSale(saleData);
    expect(response.status).toBe(201);
    expect(response.body.data.discount).toBe(5);
    expect(response.body.data.final_amount).toBe(15); // (2*10) - 5
  });

  test('get sale history with role-based access', async () => {
    // Test with admin user - should see all sales
    // Test with store user - should see only their store's sales
  });
});
```

## Running the Application

1. **Start the development server**:
   ```bash
   npm run dev
   # or
   yarn dev
   ```

2. **Access the application**:
   - Frontend: http://localhost:3000
   - API endpoints: http://localhost:3000/api/*

3. **Database management**:
   - Use Supabase Studio: Access through your Supabase dashboard
   - Or use direct PostgreSQL connection for advanced operations

## Common Issues and Solutions

### 1. Permission Issues
- **Problem**: Getting 403 errors when accessing sales data
- **Solution**: Ensure RLS policies are correctly set up and user roles are properly configured in the profiles table

### 2. Receipt Number Conflicts
- **Problem**: Duplicate receipt number errors
- **Solution**: Ensure the unique constraint is in place and the trigger (if used) is working correctly

### 3. Discount Calculation Errors
- **Problem**: Incorrect final amounts
- **Solution**: Verify that discount validation and calculation logic is consistent between frontend and backend

## Next Steps

1. Implement the database schema changes
2. Develop the backend API endpoints
3. Create the frontend components
4. Add comprehensive tests
5. Perform integration testing
6. Deploy to staging environment for validation