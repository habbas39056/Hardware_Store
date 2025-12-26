# Feature Specification: Sales Enhancements with Discount and Receipt Features

**Feature Branch**: `1-sales-enhancements`
**Created**: 2025-12-25
**Status**: Draft
**Input**: User description: "You are a full-stack project assistant. I have a project with the following structure:

- Backend: Supabase (PostgreSQL) with tables:
  - stores
  - profiles
  - products
  - customers
  - sales
  - sale_items
  - purchase_orders
  - purchase_order_items
  - grns
  - grn_images
- Frontend: Next.js + Tailwind CSS
- Auth: Supabase Auth
- Features already implemented: adding sales, cart functionality, user login, store views, basic sale history.

I want to implement the following **enhancements across the project**:

1. **Sales Table / Backend Changes**
   - Add `discount` (numeric, default 0) to store the discount applied.
   - Add `is_admin_sale` (boolean, default false) to indicate if sale is made by admin.
   - Add `receipt_number` (text, unique) for receipt printing.
   - Ensure `sales.store_id → stores.id`, `sales.user_id → profiles.id`, `sales.customer_id → customers.id` remain intact.
   - Optionally, add a trigger to auto-generate `receipt_number`.

2. **Business Logic**
   - Admin can create sales for their own store and view all stores' sales.
   - Regular store users can only see sales from their own store.
   - Apply discount when adding a sale (`total_amount = sum(quantity * unit_price) - discount`).
   - Each sale should have a unique receipt number for printing.

3. **Frontend / UI Changes**
   - On sale creation page, add a field to enter discount.
   - After a sale is completed, show a 'Print Receipt' option.
   - Create a **Sale History Page**:
     - For stores: show all sales of that store.
     - For admin: show all sales across all stores.
     - Include: total amount, discount, customer, items sold, payment type, receipt number, and date.
   - Ensure responsive design and consistent styling with existing Tailwind UI.

4. **Backend / API Updates**
   - Ensure Supabase queries respect user role:
     - Admin can query all stores' sales.
     - Store users query only their own store's sales.
   - Include discount in calculation and in response objects.
   - Ensure UUIDs and foreign key relations are handled properly.

5. **Output Requirements**
   - Generate SQL for the database changes.
   - Generate backend code / API updates for creating sales with discount, filtering sales by store/admin, and retrieving sale history.
   - Generate frontend code for adding discount, printing receipts, and displaying sale history pages.
   - Include comments explaining key changes.
   - Keep existing features functional."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Add Discount to Sales (Priority: P1)

Store users and administrators need to apply discounts when creating sales. When a user enters a discount amount during the sales process, the system should calculate the total amount correctly by subtracting the discount from the sum of (quantity * unit_price) for each item in the sale.

**Why this priority**: This is the core functionality that enables the main business requirement of offering discounts on sales, which is essential for the sales process.

**Independent Test**: Can be fully tested by creating a sale with discount and verifying that the total amount is calculated correctly (sum of item totals minus discount).

**Acceptance Scenarios**:

1. **Given** user is on the sale creation page, **When** user enters a discount amount and completes the sale, **Then** the total amount should reflect the discount (sum of item totals minus discount)
2. **Given** user enters a discount of 0, **When** sale is processed, **Then** the total amount should remain unchanged (no discount applied)
3. **Given** user enters a discount greater than the total amount, **When** sale is processed, **Then** the system should handle appropriately (either reject or allow negative total as business rule permits)

---

### User Story 2 - Print Receipt with Unique Number (Priority: P1)

After completing a sale, users need to print a receipt with a unique receipt number. When a sale is completed, the system should generate a unique receipt number and provide a print receipt option.

**Why this priority**: Receipt printing is a critical business requirement for sales transactions, providing proof of purchase for customers and record-keeping for the business.

**Independent Test**: Can be fully tested by completing a sale and verifying that a unique receipt number is generated and a print option is available.

**Acceptance Scenarios**:

1. **Given** a sale is completed successfully, **When** user clicks print receipt, **Then** a receipt with unique receipt number should be generated and printable
2. **Given** multiple sales are completed, **When** receipt numbers are checked, **Then** each receipt number should be unique across all sales
3. **Given** user attempts to print receipt, **When** print action is initiated, **Then** receipt should contain all relevant sale information (items, total, discount, customer, date)

---

### User Story 3 - Sale History with Role-Based Access (Priority: P1)

Store users and administrators need to view sales history with appropriate access controls. Store users should only see sales from their own store, while administrators should see all sales across all stores.

**Why this priority**: This is essential for business operations, allowing users to track their sales and administrators to monitor all stores effectively.

**Independent Test**: Can be fully tested by logging in with different user roles and verifying that only appropriate sales are displayed in the history view.

**Acceptance Scenarios**:

1. **Given** store user logs in, **When** viewing sales history, **Then** only sales from their assigned store should be visible
2. **Given** admin user logs in, **When** viewing sales history, **Then** all sales from all stores should be visible
3. **Given** user views sale history, **When** filtering by date/amount/discount, **Then** results should respect role-based access controls

---

### Edge Cases

- What happens when discount amount exceeds total sale amount?
- How does the system handle duplicate receipt number generation attempts?
- What if a user loses access to a store after creating sales (role change)?
- How does the system handle receipt printing when offline or printer unavailable?
- What happens when multiple users try to create sales simultaneously?

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST add `discount` field (numeric, default 0) to the sales table to store discount applied to each sale
- **FR-002**: System MUST add `is_admin_sale` field (boolean, default false) to the sales table to indicate if sale was made by admin
- **FR-003**: System MUST add `receipt_number` field (text, unique) to the sales table for receipt printing
- **FR-004**: System MUST calculate total amount as `sum(quantity * unit_price) - discount` when creating a sale
- **FR-005**: System MUST provide a discount input field on the sale creation page
- **FR-006**: System MUST generate unique receipt numbers for each completed sale
- **FR-007**: System MUST provide a print receipt option after a sale is completed
- **FR-008**: System MUST show sale history page with role-based access (admin sees all stores, regular users see only their store)
- **FR-009**: System MUST display discount, customer, items sold, payment type, receipt number, and date in sale history
- **FR-010**: System MUST ensure sales queries respect user role (admin can query all stores' sales, store users query only their own)
- **FR-011**: System MUST maintain existing foreign key relationships (sales.store_id → stores.id, sales.user_id → profiles.id, sales.customer_id → customers.id)

### Key Entities

- **Sale**: Represents a sales transaction that now includes discount amount, admin sale indicator, and unique receipt number
- **User**: Has roles (admin or regular store user) that determine access to sales data
- **Receipt**: A printable document with unique identifier containing sale details

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Store users and administrators can successfully apply discounts during the sales process with 100% accuracy in total calculation
- **SC-002**: Each completed sale generates a unique receipt number with 100% uniqueness across all sales
- **SC-003**: 95% of users can successfully print receipts after completing a sale without technical issues
- **SC-004**: Role-based access controls work correctly: administrators see all sales, regular users see only their store's sales (100% accuracy)
- **SC-005**: Sale history page loads within 3 seconds for datasets containing up to 10,000 sales records
- **SC-006**: Discount calculation errors are reduced to 0% after implementation (correct totals displayed)
- **SC-007**: Users can complete the entire sales process (with discount) and print receipt in under 5 minutes