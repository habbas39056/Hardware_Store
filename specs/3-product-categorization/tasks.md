# Tasks: Product Categorization: Hardware Items and Wooden Sheets

**Feature**: Product Categorization: Hardware Items and Wooden Sheets
**Feature Branch**: `3-product-categorization`
**Input**: specs/3-product-categorization/spec.md

## Phase 1: Setup

- [x] T001 Create database migration script for products table schema updates
- [x] T002 Update TypeScript types to include new product fields in types/supabase.ts
- [x] T003 Update Supabase types with new schema in types/supabase.ts

## Phase 2: Foundational

- [x] T010 Create product validation schemas in lib/validations/products.ts
- [x] T011 Create product service functions for CRUD operations in lib/services/product-service.ts
- [x] T012 Create utility functions for handling specifications JSONB in lib/utils/specifications.ts
- [ ] T013 [P] Create unit tests for product validation schemas
- [ ] T014 [P] Create unit tests for product service functions

## Phase 3: User Story 1 - Add Hardware Items (P1)

**Goal**: Enable store managers to add hardware items with basic product information and unit configuration

**Independent Test**: Can be fully tested by accessing the Add Product form, selecting Hardware Item type, filling in the required fields, uploading an image, and verifying the product is saved correctly and appears in the inventory list.

**Acceptance Scenarios**:
1. Given user is on the Add Product form, When user selects Hardware Item type and fills in all required fields, Then the product is saved with the correct product_type and basic information
2. Given user has filled hardware item form, When user uploads a main image, Then the image is stored and associated with the product record

- [x] T020 [US1] Create AddProductForm component with conditional rendering src/components/products/AddProductForm.tsx
- [x] T021 [US1] Implement hardware item form fields in AddProductForm component
- [x] T022 [US1] Add product type selection dropdown in AddProductForm component
- [x] T023 [US1] Implement single image upload for hardware items in AddProductForm component
- [x] T024 [US1] Add unit configuration fields (primary, bulk, ratio) for hardware items
- [x] T025 [US1] Create product creation API endpoint POST /api/products
- [x] T026 [US1] Implement product creation logic with validation for hardware items
- [x] T027 [US1] Create Add Product page in app/(store)/store-inventory/add/page.tsx
- [ ] T028 [US1] [P] Create unit tests for hardware item form validation
- [ ] T029 [US1] [P] Create integration tests for product creation API

## Phase 4: User Story 2 - Add Wooden Sheet Items (P1)

**Goal**: Enable store managers to add wooden sheet products with detailed specifications including dimensions, grading, and side configurations

**Independent Test**: Can be fully tested by accessing the Add Product form, selecting Wooden Sheet type, filling in all required fields including dimensions, grading, and side configurations, uploading images, and verifying the product is saved correctly with specifications in JSONB format.

**Acceptance Scenarios**:
1. Given user is on the Add Product form, When user selects Wooden Sheet type and fills in dimensions and grading, Then the product is saved with specifications containing dimensional data and grade
2. Given user is configuring front/back sides of wooden sheet, When user uploads images and sets lamination/veneering options, Then these details are stored in the specifications JSONB field

- [x] T040 [US2] Enhance AddProductForm component for wooden sheet form fields
- [x] T041 [US2] Implement dimensional inputs (thickness, size) for wooden sheets
- [x] T042 [US2] Add grading selection (A, B, C) for wooden sheets
- [x] T043 [US2] Create front side configuration form fields
- [x] T044 [US2] Create back side configuration form fields
- [ ] T045 [US2] Implement multiple image upload for wooden sheet sides
- [ ] T046 [US2] Update product creation API to handle wooden sheet specifications
- [ ] T047 [US2] [P] Create unit tests for wooden sheet form validation
- [ ] T048 [US2] [P] Create integration tests for wooden sheet creation

## Phase 5: User Story 3 - View Categorized Inventory (P2)

**Goal**: Enable store managers to view inventory items organized by product type to efficiently manage different categories of products

**Independent Test**: Can be fully tested by navigating to the inventory page and verifying that the tabbed interface correctly separates and displays hardware items and wooden sheets with appropriate information.

**Acceptance Scenarios**:
1. Given inventory contains both hardware and wooden sheet items, When user views the inventory page, Then items are separated into distinct tabs by product type
2. Given user is viewing wooden sheets tab, When user looks at product cards, Then cards display grade and dimensions information

- [ ] T060 [US3] Create InventoryList component with tabbed interface src/components/products/InventoryList.tsx
- [ ] T061 [US3] Implement hardware items tab in InventoryList component
- [ ] T062 [US3] Implement wooden sheets tab in InventoryList component
- [ ] T063 [US3] Create product card component with type-specific display
- [ ] T064 [US3] Add grade and dimensions display for wooden sheet cards
- [ ] T065 [US3] Create API endpoint GET /api/products with product_type filter
- [ ] T066 [US3] Update inventory page with tabbed interface in app/inventory/page.tsx
- [ ] T067 [US3] [P] Create unit tests for inventory filtering logic
- [ ] T068 [US3] [P] Create integration tests for inventory API endpoints

## Phase 6: User Story 4 - Edit Product Details (P2)

**Goal**: Enable store managers to update product information for both hardware items and wooden sheets, including the ability to modify specifications and images

**Independent Test**: Can be fully tested by selecting an existing product for editing, verifying the form loads with correct data, making changes, and confirming the updates are saved properly.

**Acceptance Scenarios**:
1. Given user opens an existing hardware item for editing, When form loads, Then appropriate hardware-specific fields are displayed with existing values
2. Given user opens an existing wooden sheet for editing, When form loads, Then wooden sheet-specific fields including specifications are displayed with existing values

- [ ] T080 [US4] Create EditProductForm component src/components/products/EditProductForm.tsx
- [ ] T081 [US4] Implement form loading logic to detect product type and show appropriate fields
- [ ] T082 [US4] Add form initialization with existing product data
- [ ] T083 [US4] Implement specifications JSONB parsing for wooden sheets
- [ ] T084 [US4] Create product update API endpoint PUT /api/products/[id]
- [ ] T085 [US4] Implement product update logic with validation
- [ ] T086 [US4] Add edit product page in app/products/[id]/edit/page.tsx
- [ ] T087 [US4] [P] Create unit tests for edit form initialization
- [ ] T088 [US4] [P] Create integration tests for product update API

## Phase 7: Polish & Cross-Cutting Concerns

- [ ] T100 Add error handling and validation feedback to all forms
- [ ] T101 Implement image upload error handling and fallbacks
- [ ] T102 Add loading states and user feedback during form submissions
- [ ] T103 Create comprehensive integration tests for end-to-end workflows
- [ ] T104 Add proper TypeScript types for specifications structure
- [ ] T105 Update documentation with new product type workflows
- [ ] T106 Perform final testing of all user stories together
- [ ] T107 [P] Add edge case handling for malformed specifications JSONB
- [ ] T108 [P] Add validation for dimensional inputs (positive values only)

## Dependencies

- User Story 1 (Add Hardware Items) - No dependencies, can be implemented independently
- User Story 2 (Add Wooden Sheet Items) - Depends on foundational components (T010-T012)
- User Story 3 (View Categorized Inventory) - Depends on product creation (T020-T029, T040-T048)
- User Story 4 (Edit Product Details) - Depends on product creation and form components (T020-T029, T040-T048)

## Parallel Execution Examples

**User Story 1 Tasks** (can be developed in parallel):
- T020-T024 (form components) can be developed in parallel with T025-T026 (API endpoints)

**User Story 2 Tasks** (can be developed in parallel after foundational tasks):
- T043-T044 (side configuration) can be developed in parallel with T041-T042 (dimensional inputs)

## Implementation Strategy

1. **MVP Scope**: Complete User Story 1 (Add Hardware Items) for minimal viable product
2. **Incremental Delivery**: Add User Story 2 (Add Wooden Sheet Items) as second increment
3. **Complete Feature**: Add User Stories 3 and 4 for full functionality