# Sales Enhancements Feature

This document describes the new sales enhancements that have been implemented in the application.

## Features Added

### 1. Discount Functionality
- Users can now apply discounts during sales
- Discount validation ensures discount cannot exceed the total amount
- Discount is automatically calculated and applied to the final total
- Discount amount is displayed in the sales history and receipts

### 2. Receipt System
- Unique receipt numbers are automatically generated for each sale
- Receipts can be printed from both the sales terminal and sales history page
- Receipts include all relevant sale information including discount details

### 3. Credit Sales Functionality
- Users can now create credit sales
- Credit sales are marked with a "Credit" tag in the system
- Credit sales include the customer name who is taking the credit
- Credit sales are marked as "Unpaid" until payment is received
- Credit sales are displayed with special styling in the sales history

### 4. Role-Based Access Controls
- Store users can only see sales from their own store
- Admin users can see all sales across all stores
- New admin sales dashboard shows all sales with additional information

## How to Use

### Creating a Sale with Discount
1. Go to the Point of Sale page
2. Add products to the cart
3. Enter a discount amount in the discount field (up to the total amount)
4. The final total will automatically update
5. Complete the sale as usual

### Creating a Credit Sale
1. Go to the Point of Sale page
2. Add products to the cart
3. Toggle the "Credit Sale" switch to ON
4. Enter the customer name in the "Customer Name" field that appears
5. The payment type will automatically be set to "Credit"
6. Complete the sale as usual

### Viewing Sales History
- **Store Users**: Go to the Sales page to see only your store's sales
- **Admin Users**: Go to the Admin Sales page to see all sales across all stores

### Printing Receipts
- Receipts can be printed from the sales history page
- After completing a sale, you can access the receipt from the sales history

## Database Changes

### New Fields in `sales` Table:
- `discount` (NUMERIC, DEFAULT 0): Amount discounted from total
- `is_admin_sale` (BOOLEAN, DEFAULT FALSE): Flag for admin-created sales
- `receipt_number` (TEXT, UNIQUE): Unique identifier for receipt printing
- `is_credit_sale` (BOOLEAN, DEFAULT FALSE): Flag for credit sales
- `credit_customer_name` (TEXT): Name of customer taking credit
- `credit_paid` (BOOLEAN, DEFAULT FALSE): Whether credit sale has been paid
- `credit_amount_paid` (NUMERIC, DEFAULT 0): Amount paid for credit sale

### New Indexes:
- `idx_sales_is_credit` ON `sales(is_credit_sale)`
- `idx_sales_credit_customer` ON `sales(credit_customer_name)`

### New View:
- `credit_sales_view`: Easily query credit sales

## API Endpoints

- `POST /api/sales`: Create a new sale (with discount and credit functionality)
- `GET /api/sales/history`: Get sales history (with role-based filtering)
- `GET /api/sales/receipt/[receiptNumber]`: Get specific sale by receipt number
- `GET /api/sales/receipt/[receiptNumber]/print`: Get printable receipt view

## Frontend Pages

- `app/(store)/store-sales/`: Updated sales terminal with discount and credit functionality
- `app/(store)/sales/`: Sales history page for store users
- `app/(admin)/admin-sales/`: Sales dashboard for admin users (new)

## Security

- Row Level Security (RLS) policies ensure proper access controls
- Store users can only access their store's sales
- Admin users can access all sales
- All API endpoints require authentication

## Testing

To test the new functionality:

1. **Discount Test**:
   - Create a sale with a discount
   - Verify the final total is correct
   - Check the discount appears in sales history and receipts

2. **Credit Sale Test**:
   - Create a credit sale
   - Verify it's marked as "Credit" in sales history
   - Check the customer name appears correctly
   - Verify the receipt shows credit information

3. **Role-Based Access Test**:
   - Log in as a store user and verify you only see your store's sales
   - Log in as an admin and verify you see all sales
   - Check the admin sales dashboard shows all stores

4. **Receipt Test**:
   - Create a sale and print the receipt
   - Verify all information appears correctly
   - Test with both regular and credit sales