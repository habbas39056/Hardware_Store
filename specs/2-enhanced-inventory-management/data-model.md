# Data Model: Enhanced Inventory Management System with Front/Back Product Images

## Entity: stores (unchanged)
- **id**: uuid (Primary Key)
- **name**: text (Store name)
- **location**: text (Optional store location)
- **created_at**: timestamptz (Default: now)

## Entity: profiles (unchanged)
- **id**: uuid (Primary Key, references auth.users.id)
- **email**: text (User email)
- **role**: enum user_role ('admin', 'store_user') (User role)
- **store_id**: uuid (Foreign Key, references stores.id)
- **full_name**: text (User's full name)

## Entity: products (enhanced)
- **id**: uuid (Primary Key)
- **store_id**: uuid (Foreign Key, references stores.id)
- **name**: text (Product name)
- **sku**: text (Optional product SKU)
- **cost_price**: numeric (Optional cost price)
- **selling_price**: numeric (Optional selling price)
- **current_stock**: int4 (Optional current stock level)
- **front_image_url**: text (Optional front image URL) - NEW FIELD
- **back_image_url**: text (Optional back image URL) - NEW FIELD
- **created_at**: timestamptz (Default: now)

## Entity: customers (unchanged)
- **id**: uuid (Primary Key)
- **store_id**: uuid (Foreign Key, references stores.id)
- **name**: text (Customer name)
- **phone**: text (Optional customer phone)
- **total_credit_due**: numeric (Optional total credit due amount)
- **created_at**: timestamptz (Default: now)

## Entity: purchase_orders (unchanged)
- **id**: uuid (Primary Key)
- **store_id**: uuid (Foreign Key, references stores.id)
- **created_by**: uuid (Optional Foreign Key, references profiles.id)
- **status**: enum po_status ('pending', 'admin_reviewed', 'store_accepted', 'shipped', 'partial_received', 'completed')
- **admin_note**: text (Optional admin note)
- **created_at**: timestamptz
- **updated_at**: timestamptz

## Entity: purchase_order_items (unchanged)
- **id**: uuid (Primary Key)
- **po_id**: uuid (Optional Foreign Key, references purchase_orders.id)
- **product_id**: uuid (Optional Foreign Key, references products.id)
- **product_name**: text (Product name)
- **requested_qty**: int4 (Requested quantity)
- **approved_qty**: int4 (Optional approved quantity)
- **received_qty**: int4 (Optional received quantity)

## Entity: grns (Goods Received Notes) (unchanged)
- **id**: uuid (Primary Key)
- **po_id**: uuid (Optional Foreign Key, references purchase_orders.id)
- **store_id**: uuid (Optional Foreign Key, references stores.id)
- **received_by**: uuid (Optional Foreign Key, references profiles.id)
- **image_url**: text (Optional image URL)
- **uploaded_at**: timestamptz

## Entity: sales (unchanged)
- **id**: uuid (Primary Key)
- **store_id**: uuid (Foreign Key, references stores.id)
- **user_id**: uuid (Optional Foreign Key, references profiles.id)
- **customer_id**: uuid (Optional Foreign Key, references customers.id)
- **total_amount**: numeric (Total sale amount)
- **amount_paid**: numeric (Optional amount paid)
- **payment_type**: text (Optional payment type)
- **created_at**: timestamptz

## Entity: sale_items (unchanged)
- **id**: uuid (Primary Key)
- **sale_id**: uuid (Optional Foreign Key, references sales.id)
- **product_id**: uuid (Optional Foreign Key, references products.id)
- **quantity**: int4 (Quantity sold)
- **unit_price**: numeric (Unit price)

## Validation Rules

### Enhanced Products
- Both front_image_url and back_image_url are optional but at least one should be present for complete product documentation
- cost_price and selling_price must handle decimals correctly
- current_stock should not go negative during sales
- SKU should be unique within a store (optional requirement)

### Purchase Orders
- Status transitions must follow the sequence: pending → admin_reviewed → shipped → completed/partial_received
- Approved quantities cannot exceed requested quantities
- PO items should reference product images for verification

### Sales
- Payment type can be 'Credit' for credit sales
- For credit sales, amount_paid can be 0 or partial
- Total amount must equal sum of (quantity * unit_price) for all sale items

### Customers
- total_credit_due must be updated when credit sales are processed
- total_credit_due should be calculated as total_amount - amount_paid

## State Transitions

### Purchase Order Status
- Initial: pending (when created by store user)
- Next: admin_reviewed (when admin approves quantities)
- Next: shipped (when admin marks as shipped)
- Next: completed or partial_received (when store user processes GRN)

### Product Stock
- Increases when GRN is processed
- Decreases when sales are processed
- Should never go negative without explicit override permission

## New Fields Impact
- **front_image_url**: Enables storing the front image of a product for visual identification
- **back_image_url**: Enables storing the back image of a product for visual identification
- Both fields support the dual-image requirement for comprehensive product documentation