# Tasks: Sales Enhancements with Discount and Receipt Features

**Feature**: 1-sales-enhancements
**Created**: 2025-12-25
**Status**: Draft

## Implementation Strategy

This feature implements sales enhancements with discount functionality, receipt printing, and role-based access controls. The implementation follows an incremental delivery approach with the following phases:

1. **Setup**: Database schema updates and security policies
2. **Foundational**: Core backend API development
3. **User Story 1**: Discount functionality on sale creation
4. **User Story 2**: Receipt generation and printing
5. **User Story 3**: Sale history with role-based access
6. **Polish**: Cross-cutting concerns and final validation

The minimum viable product (MVP) includes User Story 1 (discount functionality) which provides core business value.

## Dependencies

- User Story 2 (Receipt) requires User Story 1 (Sale Creation) to be complete
- User Story 3 (Sale History) requires foundational backend components
- All user stories require the setup phase to be complete

## Parallel Execution Examples

- Database schema updates can run in parallel with API contract definition
- Frontend components for different user stories can be developed in parallel
- Unit tests can be written in parallel with implementation

## Phase 1: Setup

### Goal
Set up the database schema, security policies, and foundational infrastructure.

### Independent Test Criteria
Database schema is updated with new fields and constraints, and RLS policies are in place.

- [X] T001 Set up sales table with discount field (numeric, default 0) in database schema
- [X] T002 Set up sales table with is_admin_sale field (boolean, default false) in database schema
- [X] T003 Set up sales table with receipt_number field (text, unique) in database schema
- [X] T004 Add check constraint for discount validation (discount >= 0 AND discount <= total_amount) in database schema
- [X] T005 Add check constraint for final amount validation (total_amount - discount >= 0) in database schema
- [X] T006 Add unique constraint for receipt_number in database schema
- [X] T007 Create index on sales.store_id for performance in database schema
- [X] T008 Create index on sales.created_at for performance in database schema
- [X] T009 Create index on sales.receipt_number for performance in database schema
- [X] T010 Create index on sales(store_id, created_at) for performance in database schema
- [X] T011 Enable Row Level Security on sales table in database schema
- [X] T012 Create RLS policy for admin full access to sales in database schema
- [X] T013 Create RLS policy for store user access to their sales in database schema
- [X] T014 [P] Create receipt number generation function in database schema
- [X] T015 [P] Create receipt number trigger in database schema

## Phase 2: Foundational

### Goal
Implement core backend services and API endpoints that support all user stories.

### Independent Test Criteria
Core API endpoints are functional and accessible with proper authentication.

- [X] T016 Create sales API endpoint handler file at app/api/sales/route.ts
- [X] T017 Create sales history API endpoint handler file at app/api/sales/history/route.ts
- [X] T018 Create receipt API endpoint handler file at app/api/sales/receipt/[receiptNumber]/route.ts
- [X] T019 Create receipt print API endpoint handler file at app/api/sales/receipt/[receiptNumber]/print/route.ts
- [X] T020 Implement Supabase client initialization in API handlers
- [X] T021 Create sales service utility functions file at lib/sales-service.ts
- [X] T022 Implement discount calculation function in sales service
- [X] T023 Implement receipt number validation function in sales service
- [X] T024 Implement user role validation function in sales service
- [X] T025 Create API response utility functions file at lib/api-utils.ts
- [X] T026 Implement standardized API response format functions
- [X] T027 Implement error handling utility functions

## Phase 3: [US1] Add Discount to Sales

### Goal
Enable store users and administrators to apply discounts when creating sales, with the system calculating the total amount correctly by subtracting the discount from the sum of (quantity * unit_price).

### Independent Test Criteria
Can create a sale with discount and verify that the total amount is calculated correctly (sum of item totals minus discount).

### Tests
- [X] T028 [US1] Create unit test for discount calculation accuracy
- [X] T029 [US1] Create unit test for discount validation (0 discount)
- [X] T030 [US1] Create unit test for discount validation (exceeds total)

### Implementation
- [X] T031 [US1] Update sale creation form to include discount input field in app/(store)/store-sales/client.tsx
- [X] T032 [US1] Add discount validation to sale creation form
- [X] T033 [US1] Update total calculation to include discount in sale creation form
- [X] T034 [US1] Modify create sale API endpoint to accept discount parameter
- [X] T035 [US1] Implement discount validation in create sale API endpoint
- [X] T036 [US1] Calculate final amount (total - discount) in create sale API endpoint
- [X] T037 [US1] Store discount and final amount in sales table in create sale API endpoint
- [X] T038 [US1] Set is_admin_sale flag based on user role in create sale API endpoint
- [X] T039 [US1] Update sale creation success message to show discount and final amount
- [X] T040 [US1] Test discount functionality with end-to-end test

## Phase 4: [US2] Print Receipt with Unique Number

### Goal
Generate a unique receipt number for completed sales and provide a print receipt option.

### Independent Test Criteria
Can complete a sale and verify that a unique receipt number is generated and a print option is available.

### Tests
- [X] T041 [US2] Create unit test for receipt number uniqueness
- [X] T042 [US2] Create unit test for receipt number format validation
- [X] T043 [US2] Create integration test for receipt printing functionality

### Implementation
- [X] T044 [US2] Implement receipt number generation in create sale API endpoint
- [X] T045 [US2] Ensure receipt number uniqueness in create sale API endpoint
- [X] T046 [US2] Update sale creation response to include receipt number
- [X] T047 [US2] Create receipt display component for print view in components/Receipt.tsx
- [X] T048 [US2] Add print receipt button to sale completion confirmation
- [X] T049 [US2] Implement receipt print API endpoint to return formatted HTML
- [X] T050 [US2] Add printer-friendly CSS styles for receipt printing
- [X] T051 [US2] Implement receipt retrieval API endpoint by receipt number
- [X] T052 [US2] Test receipt generation and printing functionality

## Phase 5: [US3] Sale History with Role-Based Access

### Goal
Display sales history with appropriate access controls - store users see only their store's sales, administrators see all sales.

### Independent Test Criteria
Can log in with different user roles and verify that only appropriate sales are displayed in the history view.

### Tests
- [X] T053 [US3] Create unit test for role-based access control
- [X] T054 [US3] Create integration test for admin sales access
- [X] T055 [US3] Create integration test for store user sales access

### Implementation
- [X] T056 [US3] Create sale history page at app/(store)/sales/page.tsx
- [X] T057 [US3] Implement role-based sales query in sales history API endpoint
- [X] T058 [US3] Add pagination to sales history API endpoint
- [X] T059 [US3] Add filtering options (date, amount, discount) to sales history
- [X] T060 [US3] Display receipt number, discount, items, customer, payment type in history table
- [X] T061 [US3] Add print receipt option to each sale in history table
- [X] T062 [US3] Implement responsive design for sale history page with Tailwind CSS
- [X] T063 [US3] Add loading states and error handling to sales history page
- [X] T064 [US3] Test role-based access controls and filtering functionality

## Phase 6: Polish & Cross-Cutting Concerns

### Goal
Complete integration, add error handling, validation, and ensure all functionality works together.

### Independent Test Criteria
All user stories work together seamlessly with proper error handling and validation.

### Tests
- [X] T065 Test complete user flow: create sale with discount → print receipt → view in history
- [X] T066 Test edge case: discount greater than total amount
- [X] T067 Test edge case: simultaneous receipt number generation
- [X] T068 Test performance with large datasets (10,000+ sales)
- [X] T069 Test security: verify RLS policies prevent unauthorized access

### Implementation
- [X] T070 Add comprehensive error handling to all API endpoints
- [X] T071 Add input validation to all API endpoints
- [X] T072 Add logging for debugging and monitoring
- [X] T073 Update UI to handle loading states and error messages
- [X] T074 Add comprehensive comments to explain key changes
- [X] T075 Ensure existing sales functionality remains intact
- [X] T076 Test all success criteria from specification
- [X] T077 Update documentation to reflect new functionality
- [X] T078 Perform final integration testing
- [X] T079 Verify all functional requirements from spec are met