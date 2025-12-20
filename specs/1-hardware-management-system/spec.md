# Feature Specification: Multi-Store Hardware Management System

**Feature Branch**: `1-hardware-management-system`
**Created**: 2025-12-20
**Status**: Draft
**Input**: User description: "1. Project Overview & Status
Goal: A multi-store hardware management system with Admin (HQ) and Store User roles.

Current State: Basic setup exists. Authentication is Supabase. Tables are created.

Critical Issues:

Build fails due to missing @supabase/ssr and lucide-react (Install these first).

API Keys were hardcoded; they must now be loaded from process.env.

RLS (Row Level Security) is causing "violation" errors; ensure all queries pass store_id or that RLS is disabled/configured correctly for now.

2. Technology Stack
Frontend: Next.js 15 (App Router, Server Actions)

Database: Supabase (PostgreSQL)

Styling: Tailwind CSS

Icons: Lucide React (lucide-react package)

Deployment: Vercel

3. Database Schema (Strict Implementation)
Do not create new tables. Use these exact column names and types derived from the database definition.

stores
id (uuid, PK)

name (text)

location (text, optional)

created_at (timestamptz, default: now)

profiles
id (uuid, PK, references auth.users.id)

email (text)

role (enum: user_role -> 'admin', 'store_user')

store_id (uuid, references stores.id)

full_name (text)

products
id (uuid, PK)

store_id (uuid, references stores.id)

name (text)

sku (text, optional)

cost_price (numeric, optional)

selling_price (numeric, optional)

current_stock (int4, optional)

image_url (text, optional)

created_at (timestamptz, default: now)

customers
id (uuid, PK)

store_id (uuid, references stores.id)

name (text)

phone (text, optional)

total_credit_due (numeric, optional)

created_at (timestamptz, default: now)

purchase_orders
id (uuid, PK)

store_id (uuid, references stores.id)

created_by (uuid, references profiles.id, optional)

status (enum: po_status -> 'pending', 'admin_reviewed', 'store_accepted', 'shipped', 'partial_received', 'completed')

admin_note (text, optional)

created_at (timestamptz)

updated_at (timestamptz)

purchase_order_items
id (uuid, PK)

po_id (uuid, references purchase_orders.id, optional)

product_id (uuid, references products.id, optional)

product_name (text)

requested_qty (int4)

approved_qty (int4, optional)

received_qty (int4, optional)

grns (Goods Received Notes)
id (uuid, PK)

po_id (uuid, references purchase_orders.id, optional)

store_id (uuid, references stores.id, optional)

received_by (uuid, references profiles.id, optional)

image_url (text, optional)

uploaded_at (timestamptz)

sales
id (uuid, PK)

store_id (uuid, references stores.id)

user_id (uuid, references profiles.id, optional)

customer_id (uuid, references customers.id, optional)

total_amount (numeric)

amount_paid (numeric, optional)

payment_type (text, optional)

created_at (timestamptz)

sale_items
id (uuid, PK)

sale_id (uuid, references sales.id, optional)

product_id (uuid, references products.id, optional)

quantity (int4)

unit_price (numeric)

4. Remaining Feature Implementation Plan
Task A: Admin Dashboard & Inventory
Product Management:

Create a page to Add/Edit products.

Include Image Upload using Supabase Storage (Bucket: products).

Ensure cost_price and selling_price inputs handle decimals correctly.

Admin PO Review:

Page for Admin to view pending POs.

Action to update approved_qty in purchase_order_items.

Action to change status to admin_reviewed.

Task B: The GRN (Goods Received) Workflow (High Priority)
Logic: When a Store User receives a shipment:

User views POs with status shipped.

User clicks "Receive Stock".

User enters the count of items actually received.

Transaction:

Insert record into grns.

Update purchase_order_items.received_qty.

CRITICAL: Increment products.current_stock by the received amount.

Update purchase_orders.status to completed (or partial_received).

Task C: Point of Sale (POS) Enhancements
Customer Selection: Add a search/dropdown to select a Customer for the sale.

Credit Sales:

Allow payment_type to be "Credit".

If Credit: amount_paid is 0 (or partial).

Logic: Update customers.total_credit_due = total_credit_due + (total_amount - amount_paid).

Task D: User Management (Admin Only)
Create a page to list all users (profiles).

Allow Admin to assign a store_id to a user (linking them to a specific branch).

5. Coding Guidelines for AI
Environment Variables: NEVER hardcode API keys. Always import createClient from @/lib/supabase/server (for Server Actions) or @/lib/supabase/client (for Client Components).

Server Actions: Use use server actions for all database mutations (Inserts/Updates).

Error Handling: Every Server Action must return a standardized object:

TypeScript

{ success: boolean, message?: string, error?: any }
Type Safety: Use interface definitions matching the schema above for all props and state.

UI Feedback: Use sonner or react-hot-toast (if installed) or simple alerts to notify users of success/failure."

## User Scenarios & Testing *(mandatory)*

<!--
  IMPORTANT: User stories should be PRIORITIZED as user journeys ordered by importance.
  Each user story/journey must be INDEPENDENTLY TESTABLE - meaning if you implement just ONE of them,
  you should still have a viable MVP (Minimum Viable Product) that delivers value.

  Assign priorities (P1, P2, P3, etc.) to each story, where P1 is the most critical.
  Think of each story as a standalone slice of functionality that can be:
  - Developed independently
  - Tested independently
  - Deployed independently
  - Demonstrated to users independently
-->

### User Story 1 - Admin Dashboard & Product Management (Priority: P1)

An admin user needs to manage products across all stores. The admin can add new products with name, SKU, cost price, selling price, and image. The system should validate that cost and selling prices are entered correctly as decimals and handle image uploads to Supabase storage.

**Why this priority**: This is the foundation of the inventory system. Without products, no other functionality can work effectively.

**Independent Test**: An admin can add a new product with all required fields, including an image, and see it in the product list. The product can then be used in purchase orders or sales.

**Acceptance Scenarios**:

1. **Given** an authenticated admin user, **When** they navigate to the product management page and submit a new product form with all required fields, **Then** the product is created and visible in the product list
2. **Given** an admin user entering product prices, **When** they enter decimal values for cost and selling prices, **Then** the system correctly stores and displays these values

---

### User Story 2 - Purchase Order Workflow (Priority: P2)

A store user needs to request items from the admin. The user can create a purchase order with items and quantities, which gets submitted for admin review. The admin can then approve/reject the order and update approved quantities.

**Why this priority**: This is the core business process that enables stores to request inventory from headquarters.

**Independent Test**: A store user can create a purchase order, submit it, and an admin can review and approve/reject it with updated quantities.

**Acceptance Scenarios**:

1. **Given** an authenticated store user, **When** they create and submit a purchase order with requested items and quantities, **Then** the order appears in pending status for admin review
2. **Given** an admin user reviewing a pending purchase order, **When** they approve quantities, **Then** the order status updates to admin_reviewed and approved quantities are recorded

---

### User Story 3 - Goods Received Notes (GRN) Workflow (Priority: P1)

When a shipment arrives at a store, the store user needs to record what was actually received. They can select a shipped purchase order and enter the actual quantities received, which updates inventory and creates a GRN record.

**Why this priority**: This completes the inventory flow from request to receipt, which is critical for accurate stock management.

**Independent Test**: A store user can select a shipped purchase order, enter received quantities, and see the inventory updated accordingly.

**Acceptance Scenarios**:

1. **Given** a purchase order with status 'shipped', **When** a store user receives the shipment and enters actual quantities received, **Then** a GRN record is created and product stock is incremented by the received amount
2. **Given** a partially received shipment, **When** user enters received quantities, **Then** purchase order status updates to 'partial_received' and inventory reflects the received items

---

### User Story 4 - Point of Sale with Customer Management (Priority: P2)

Store users need to process sales transactions with customers, including handling credit sales where customers can pay later. The system should track customer credit balances.

**Why this priority**: This is the primary revenue-generating function for stores.

**Independent Test**: A store user can select a customer, process a sale (including credit sales), and see the transaction recorded with updated customer credit balance.

**Acceptance Scenarios**:

1. **Given** a store user at the POS, **When** they select a customer and process a credit sale, **Then** the sale is recorded and the customer's credit balance is updated
2. **Given** a customer with existing credit, **When** they make another credit sale, **Then** their credit balance increases by the new amount

---

### User Story 5 - User Management (Priority: P3)

Admin users need to manage store users by assigning them to specific stores. This allows proper role-based access and data isolation.

**Why this priority**: This is important for system security and proper data access control, but other features can function without it initially.

**Independent Test**: An admin can view all users and assign them to specific stores, enabling those users to access only their assigned store data.

**Acceptance Scenarios**:

1. **Given** an admin user, **When** they view the user management page, **Then** they can see all registered users
2. **Given** an admin viewing a user, **When** they assign a store to that user, **Then** the user can only access data for that assigned store

---

### Edge Cases

- What happens when a store user tries to access another store's data? (System should prevent unauthorized access based on store_id)
- How does the system handle negative stock values when processing sales? (System should prevent sales that would result in negative stock)
- What if multiple users try to update the same inventory simultaneously? (System should handle concurrent updates safely)
- How does the system handle failed image uploads? (System should provide appropriate error messages and not create incomplete product records)

## Requirements *(mandatory)*

<!--
  ACTION REQUIRED: The content in this section represents placeholders.
  Fill them out with the right functional requirements.
-->

### Functional Requirements

- **FR-001**: System MUST allow admin users to add/edit products with name, SKU, cost price, selling price, current stock, and image
- **FR-002**: System MUST store product images in Supabase storage bucket named 'products'
- **FR-003**: System MUST handle decimal values correctly for cost_price and selling_price fields
- **FR-004**: System MUST allow store users to create purchase orders requesting specific products and quantities
- **FR-005**: System MUST allow admin users to review and approve purchase orders, updating approved quantities
- **FR-006**: System MUST update purchase order status to 'admin_reviewed' after admin approval
- **FR-007**: System MUST allow store users to process Goods Received Notes for shipped orders
- **FR-008**: System MUST increment product stock by the received quantities when GRN is processed
- **FR-009**: System MUST update purchase order status to 'completed' or 'partial_received' based on received quantities
- **FR-010**: System MUST allow store users to process sales transactions with customer selection
- **FR-011**: System MUST support credit sales where payment_type is 'Credit' and amount_paid is 0 or partial
- **FR-012**: System MUST update customer total_credit_due when credit sales are processed
- **FR-013**: System MUST allow admin users to view and assign store_id to user profiles
- **FR-014**: System MUST enforce Row Level Security (RLS) to ensure users only access their assigned store data
- **FR-015**: System MUST prevent sales that would result in negative inventory levels
- **FR-016**: System MUST validate that API keys are loaded from environment variables, not hardcoded
- **FR-017**: System MUST return standardized error objects from server actions in the format { success: boolean, message?: string, error?: any }

### Key Entities *(include if feature involves data)*

- **Product**: Represents inventory items with name, SKU, cost/selling prices, and current stock levels; belongs to a specific store
- **Purchase Order**: Represents requests from stores to headquarters for inventory; has status tracking and item lists
- **Goods Received Note (GRN)**: Records actual inventory received against purchase orders; links to both PO and store
- **Sale**: Represents completed transactions with customers; includes payment information and customer references
- **Customer**: Represents individuals or businesses purchasing from stores; tracks credit balances
- **User Profile**: Links authentication users to specific stores and roles (admin/store_user)

## Success Criteria *(mandatory)*

<!--
  ACTION REQUIRED: Define measurable success criteria.
  These must be technology-agnostic and measurable.
-->

### Measurable Outcomes

- **SC-001**: Admin users can add a new product with image upload in under 2 minutes
- **SC-002**: Store users can create a purchase order and submit it for review in under 1 minute
- **SC-003**: Admin users can review and approve a purchase order in under 30 seconds
- **SC-004**: Store users can process a Goods Received Note and update inventory in under 1 minute
- **SC-005**: Store users can process a complete POS transaction with customer selection in under 2 minutes
- **SC-006**: 95% of purchase orders successfully transition from request to receipt without system errors
- **SC-007**: Customer credit balances are accurately calculated and updated for all credit sales
- **SC-008**: System maintains data isolation ensuring users only access their assigned store data
- **SC-009**: No hardcoded API keys exist in the final implementation - all keys loaded from environment variables
- **SC-010**: All server actions return properly formatted response objects with success/error status