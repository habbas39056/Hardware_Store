# Implementation Plan: Sales Enhancements with Discount and Receipt Features

**Feature**: 1-sales-enhancements
**Created**: 2025-12-25
**Status**: Draft
**Author**: Claude Code

## Technical Context

The project is a full-stack application with:
- **Backend**: Supabase (PostgreSQL) with existing tables: stores, profiles, products, customers, sales, sale_items, purchase_orders, purchase_order_items, grns, grn_images
- **Frontend**: Next.js + Tailwind CSS
- **Auth**: Supabase Auth
- **Existing features**: adding sales, cart functionality, user login, store views, basic sale history

**Current state**: Basic sales functionality exists but needs enhancements for discounts, receipt printing, and role-based access controls.

**Technology stack**:
- Database: PostgreSQL (via Supabase)
- Backend: Supabase functions/APIs
- Frontend: Next.js with React
- Styling: Tailwind CSS
- Authentication: Supabase Auth

**Known dependencies**:
- Supabase client libraries
- Next.js framework
- Tailwind CSS
- Existing sales/cart functionality

## Constitution Check

Based on the project constitution (placeholder values in the template), this implementation should:
- Follow test-first principles (TDD) where applicable
- Maintain observability with structured logging
- Follow simplicity principles (YAGNI)
- Ensure all changes are properly tested
- Maintain backward compatibility with existing functionality

## Gates

### Gate 1: Architecture Compatibility
✅ **PASSED** - The enhancements build upon existing architecture without major structural changes

### Gate 2: Security & Access Control
✅ **PASSED** - Role-based access controls will be implemented using Supabase Auth

### Gate 3: Database Schema Compatibility
✅ **PASSED** - New fields will be added to existing tables without breaking existing functionality

### Gate 4: User Experience Consistency
✅ **PASSED** - New features will follow existing UI patterns with Tailwind CSS

## Phase 0: Research & Resolution of Unknowns

### Research Tasks Completed

#### Research Task 1: Receipt Number Generation Strategy
- **Decision**: Implement receipt number generation using a combination of timestamp and auto-incrementing sequence
- **Rationale**: Provides uniqueness while being readable and traceable
- **Alternatives considered**: UUIDs (less readable), simple auto-increment (less traceable), timestamp-only (potential conflicts)

#### Research Task 2: Discount Validation Rules
- **Decision**: Allow discounts up to the total amount but prevent negative final totals
- **Rationale**: Business flexibility while preventing invalid transactions
- **Alternatives considered**: Hard limit at 50% (too restrictive), no validation (risky)

#### Research Task 3: Role-Based Access Implementation
- **Decision**: Use Supabase Row Level Security (RLS) policies for database-level access control
- **Rationale**: Secure, efficient, and leverages existing Supabase infrastructure
- **Alternatives considered**: Application-level filtering (less secure), custom middleware (more complex)

## Phase 1: Design & Contracts

### Data Model Design

#### Updated Sales Table
```sql
-- Add to existing sales table:
- discount (numeric, default 0) -- Amount discounted from total
- is_admin_sale (boolean, default false) -- Flag for admin-created sales
- receipt_number (text, unique) -- Unique identifier for receipt printing
```

#### Entity Relationships
- `sales.store_id → stores.id` (preserved)
- `sales.user_id → profiles.id` (preserved)
- `sales.customer_id → customers.id` (preserved)
- `sales.id → sale_items.sale_id` (preserved)

### API Contract Design

#### Create Sale Endpoint
- **Method**: POST `/api/sales`
- **Request Body**:
```json
{
  "storeId": "uuid",
  "customerId": "uuid",
  "items": [
    {
      "productId": "uuid",
      "quantity": "number",
      "unitPrice": "number"
    }
  ],
  "discount": "number", // optional, default 0
  "paymentType": "string"
}
```
- **Response**:
```json
{
  "id": "uuid",
  "receiptNumber": "string",
  "totalAmount": "number",
  "discount": "number",
  "finalAmount": "number",
  "items": [...],
  "customer": {...}
}
```

#### Sale History Endpoint
- **Method**: GET `/api/sales/history`
- **Query Params**:
  - `storeId` (optional, for filtering)
  - `startDate` (optional)
  - `endDate` (optional)
- **Response**:
```json
{
  "sales": [
    {
      "id": "uuid",
      "receiptNumber": "string",
      "totalAmount": "number",
      "discount": "number",
      "finalAmount": "number",
      "customer": {
        "id": "uuid",
        "name": "string"
      },
      "items": [...],
      "paymentType": "string",
      "createdAt": "timestamp",
      "isAdminSale": "boolean"
    }
  ]
}
```

### Frontend Component Design

#### Sale Creation Page Enhancement
- Add discount input field with validation
- Update total calculation to include discount
- Connect to create sale API endpoint

#### Sale History Page
- Role-based filtering (admin vs store user)
- Display receipt number, discount, items, customer, payment type
- Responsive design with Tailwind CSS

#### Receipt Print Component
- Printer-friendly layout
- Include all relevant sale information
- Print button functionality

## Phase 2: Implementation Tasks

### Task 1: Database Schema Updates
1. Add columns to sales table
2. Create unique constraint for receipt_number
3. Implement receipt number generation trigger (optional)
4. Update RLS policies for role-based access

### Task 2: Backend API Development
1. Update create sale endpoint to handle discount
2. Implement receipt number generation
3. Create sale history endpoint with role-based filtering
4. Add proper error handling and validation

### Task 3: Frontend Development
1. Enhance sale creation form with discount input
2. Create sale history page with role-based filtering
3. Implement receipt printing functionality
4. Ensure responsive design with Tailwind CSS

### Task 4: Testing & Validation
1. Test discount calculation accuracy
2. Verify receipt number uniqueness
3. Validate role-based access controls
4. Test receipt printing functionality
5. Ensure existing functionality remains intact

## Implementation Timeline

### Week 1
- Database schema updates and RLS policies
- Backend API development

### Week 2
- Frontend development
- Integration testing
- Bug fixes and refinements

## Success Criteria Verification

Each success criterion from the spec will be verified:
- SC-001: Discount calculation accuracy testing
- SC-002: Receipt number uniqueness validation
- SC-003: Receipt printing functionality test
- SC-004: Role-based access control verification
- SC-005: Performance testing for large datasets
- SC-006: Discount calculation error elimination
- SC-007: End-to-end user flow testing

## Risk Mitigation

- **Data migration**: Backup existing data before schema changes
- **Performance**: Test with large datasets to ensure 3-second load times
- **Security**: Validate RLS policies thoroughly
- **Compatibility**: Ensure all changes maintain backward compatibility