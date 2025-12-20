# Implementation Tasks: Multi-Store Hardware Management System

**Feature**: Multi-Store Hardware Management System
**Branch**: `1-hardware-management-system`
**Generated**: 2025-12-20
**Input**: Feature specification from `/specs/1-hardware-management-system/spec.md`

## Implementation Strategy

This feature implements a complete multi-store hardware management system with role-based access (Admin/Store User). The implementation follows an incremental delivery approach:
- **MVP Scope**: User Story 1 (Admin Dashboard & Product Management) and User Story 3 (GRN Workflow)
- **Incremental Delivery**: Each user story builds upon the previous, adding functionality
- **Parallel Execution**: UI and API tasks can be developed in parallel where they affect different files

## Dependencies

- **User Story 2** depends on **User Story 1** (PO workflow needs products to request)
- **User Story 3** depends on **User Story 2** (GRN needs POs to process)
- **User Story 4** depends on **User Story 1** (POS needs products to sell)
- **User Story 5** is independent but required for proper user management

## Parallel Execution Examples

- **User Story 1**: Frontend form development can run in parallel with server action implementation
- **User Story 2**: PO UI can be developed in parallel with PO API contract implementation
- **User Story 3**: GRN UI can be developed in parallel with GRN server action implementation

## Phase 1: Setup Tasks

- [X] T001 Install missing dependencies @supabase/ssr and lucide-react
- [X] T002 Remove hardcoded API keys from lib/supabase/client.ts and server.ts
- [X] T003 Configure environment variables for Supabase credentials
- [ ] T004 Verify RLS policies are properly configured for store-level data isolation
- [ ] T005 Run build to confirm no build errors remain

## Phase 2: Foundational Tasks

- [X] T006 [P] Create TypeScript interfaces for all database entities in types/supabase.ts
- [X] T007 [P] Update existing server actions to return standardized response objects { success: boolean, message?: string, error?: any }
- [X] T008 [P] Create utility functions for decimal handling and validation
- [X] T009 [P] Set up Supabase storage bucket named 'products' for image uploads
- [X] T010 [P] Create middleware for role-based access control

## Phase 3: User Story 1 - Admin Dashboard & Product Management (Priority: P1)

**Goal**: Admin users can manage products across all stores with name, SKU, cost price, selling price, and image.

**Independent Test**: An admin can add a new product with all required fields, including an image, and see it in the product list. The product can then be used in purchase orders or sales.

**Tasks**:

- [X] T011 [US1] Create admin product management page in app/(admin)/admin-products/page.tsx
- [X] T012 [P] [US1] Implement addProduct server action in app/actions/product-actions.ts
- [X] T013 [P] [US1] Implement updateProduct server action in app/actions/product-actions.ts
- [X] T014 [P] [US1] Add image upload functionality to product form
- [X] T015 [US1] Create product form component with fields for name, SKU, cost_price, selling_price, current_stock, image
- [X] T016 [US1] Implement decimal validation for cost_price and selling_price inputs
- [X] T017 [US1] Create product listing component showing all products across stores
- [X] T018 [US1] Add search and filter functionality for products
- [X] T019 [US1] Implement proper error handling for product operations
- [X] T020 [US1] Add loading states and user feedback for product operations

## Phase 4: User Story 2 - Purchase Order Workflow (Priority: P2)

**Goal**: Store users can request items from admin with purchase orders that get submitted for review and admin can approve/reject with updated quantities.

**Independent Test**: A store user can create a purchase order, submit it, and an admin can review and approve/reject it with updated quantities.

**Tasks**:

- [ ] T021 [US2] Create store PO creation page in app/(store)/pos/create/page.tsx
- [ ] T022 [P] [US2] Implement createPO server action in app/actions/po-actions.ts
- [ ] T023 [P] [US2] Implement updatePOStatus server action in app/actions/po-actions.ts
- [ ] T024 [P] [US2] Create approvePOItem server action for updating approved quantities
- [ ] T025 [P] [US2] Create finalizePOReview server action for updating status to admin_reviewed
- [ ] T026 [US2] Create PO listing component for store users to view their requests
- [ ] T027 [US2] Create admin PO review page in app/(admin)/admin-pos/page.tsx
- [ ] T028 [US2] Implement PO status tracking with pending, admin_reviewed, store_accepted, shipped states
- [ ] T029 [US2] Add functionality to show requested vs approved quantities
- [ ] T030 [US2] Implement proper authorization to ensure store users only see their own POs

## Phase 5: User Story 3 - Goods Received Notes (GRN) Workflow (Priority: P1)

**Goal**: Store users can record received shipments by selecting shipped POs and entering actual quantities, which updates inventory and creates GRN records.

**Independent Test**: A store user can select a shipped purchase order, enter received quantities, and see the inventory updated accordingly.

**Tasks**:

- [ ] T031 [US3] Create store receiving page in app/(store)/store-receive/page.tsx
- [ ] T032 [P] [US3] Implement processGRN server action in app/actions/grn.ts
- [ ] T033 [P] [US3] Add logic to insert into grns table
- [ ] T034 [P] [US3] Add logic to update purchase_order_items.received_qty
- [ ] T035 [P] [US3] Add logic to increment products.current_stock by received amount
- [ ] T036 [P] [US3] Add logic to update purchase_orders.status to completed or partial_received
- [ ] T037 [US3] Create form for entering received quantities for shipped POs
- [ ] T038 [US3] Display shipped POs for store users to select from
- [ ] T039 [US3] Show requested vs approved vs received quantities for verification
- [ ] T040 [US3] Add success feedback and redirect after GRN processing

## Phase 6: User Story 4 - Point of Sale with Customer Management (Priority: P2)

**Goal**: Store users can process sales with customer selection and handle credit sales where customer credit balances are tracked.

**Independent Test**: A store user can select a customer, process a sale (including credit sales), and see the transaction recorded with updated customer credit balance.

**Tasks**:

- [ ] T041 [US4] Create customer management page in app/(store)/customers/page.tsx
- [ ] T042 [P] [US4] Implement createCustomer server action in app/actions/customer.ts
- [ ] T043 [P] [US4] Implement searchCustomers server action in app/actions/customer.ts
- [ ] T044 [P] [US4] Update processSale server action in app/actions/sales-actions.ts to support customer selection
- [ ] T045 [P] [US4] Add credit sale logic to processSale action to update total_credit_due
- [ ] T046 [US4] Create customer selection dropdown in POS interface
- [ ] T047 [US4] Add payment type selection including 'Credit' option
- [ ] T048 [US4] Implement customer credit balance display
- [ ] T049 [US4] Add validation to prevent sales that would result in negative inventory
- [ ] T050 [US4] Create sales history page showing customer transactions

## Phase 7: User Story 5 - User Management (Priority: P3)

**Goal**: Admin users can manage store users by assigning them to specific stores for proper access control.

**Independent Test**: An admin can view all users and assign them to specific stores, enabling those users to access only their assigned store data.

**Tasks**:

- [ ] T051 [US5] Create admin user management page in app/(admin)/admin-users/page.tsx
- [ ] T052 [P] [US5] Implement assignStoreToUser server action in app/actions/user-actions.ts
- [ ] T053 [P] [US5] Create listAllUsers server action in app/actions/user-actions.ts
- [ ] T054 [US5] Create user listing component showing all registered users
- [ ] T055 [US5] Add store assignment functionality with dropdown selection
- [ ] T056 [US5] Implement proper authorization to ensure only admins can manage users
- [ ] T057 [US5] Add user role management functionality
- [ ] T058 [US5] Create user profile management interface
- [ ] T059 [US5] Add search and filter functionality for users
- [ ] T060 [US5] Implement user access validation based on store assignments

## Phase 8: Polish & Cross-Cutting Concerns

**Tasks**:

- [ ] T061 Add comprehensive error handling and user feedback throughout the application
- [ ] T062 Implement proper loading states and progress indicators
- [ ] T063 Add input validation and sanitization for all forms
- [ ] T064 Create dashboard analytics for admin users (total sales, inventory levels)
- [ ] T065 Add low stock warning system
- [ ] T066 Implement proper session management and authentication flows
- [ ] T067 Add comprehensive logging for audit trails
- [ ] T068 Perform end-to-end testing of all workflows
- [ ] T069 Optimize database queries and add proper indexing
- [ ] T070 Add accessibility features and improve UI/UX
- [ ] T071 Create user documentation and help guides
- [ ] T072 Perform security audit and penetration testing