---
description: "Task list for Hardware Store Inventory - Item Type Management feature"
---

# Tasks: Hardware Store Inventory - Item Type Management

**Input**: Design documents from `/specs/1-inventory-item-types/`
**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: The examples below include test tasks. Tests are OPTIONAL - only include them if explicitly requested in the feature specification.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

- **Web app**: `backend/src/`, `frontend/src/`

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and basic structure

- [X] T001 Create project structure for inventory item type management
- [X] T002 [P] Identify existing Supabase inventory schema and legacy fields
- [X] T003 [P] Locate existing inventory management files and structure

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story can be implemented

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T004 Inspect existing Supabase inventory schema and identify legacy fields
- [X] T005 Map existing fields to hardware and sheet item types (no data loss)
- [X] T006 [P] Create database migration framework for schema updates
- [X] T007 [P] Set up validation utilities for item type enforcement
- [X] T008 Configure environment for database migration testing

**Checkpoint**: Foundation ready - user story implementation can now begin

---

## Phase 3: User Story 1 - Hardware Item Management (Priority: P1) 🎯 MVP

**Goal**: Store managers can add, edit, and manage hardware inventory items that are sold in cartons and pieces with exactly one image, carton quantities between 1-5, and pieces per carton defined.

**Independent Test**: Can be fully tested by creating a hardware item with single image, selecting cartons (1–5), entering pieces per carton, and verifying the total pieces calculation displays correctly.

### Implementation for User Story 1

- [X] T009 [P] Update hardware item model extensions in types/supabase.ts
- [X] T010 [P] Create hardware-specific validation functions in app/actions/product-actions.ts
- [X] T011 Update hardware item service in app/actions/product-actions.ts
- [X] T012 [P] Update hardware item form UI in src/components/products/AddProductForm.tsx and src/components/products/EditProductForm.tsx
- [X] T013 [P] Implement single image upload for hardware items in src/components/products/AddProductForm.tsx and src/components/products/EditProductForm.tsx
- [X] T014 [P] Create carton selector (1–5) component in src/components/products/AddProductForm.tsx and src/components/products/EditProductForm.tsx
- [X] T015 [P] Create pieces-per-carton input component in src/components/products/AddProductForm.tsx and src/components/products/EditProductForm.tsx
- [X] T016 [P] Implement auto total pieces calculation in src/components/products/AddProductForm.tsx and src/components/products/EditProductForm.tsx
- [X] T017 Update backend API endpoint to enforce hardware item validation rules in app/actions/product-actions.ts
- [X] T018 Update frontend form validation to restrict hardware cartons to 1–5 range in src/components/products/AddProductForm.tsx and src/components/products/EditProductForm.tsx
- [X] T019 Test legacy hardware items load correctly after schema changes in src/components/products/EditProductForm.tsx
- [X] T020 Test hardware edge cases (0, >5 cartons) are properly blocked in app/actions/product-actions.ts

**Checkpoint**: At this point, User Story 1 should be fully functional and testable independently

---

## Phase 4: User Story 2 - Sheet Item Management (Priority: P1)

**Goal**: Store managers can add, edit, and manage sheet inventory items that require two finish images (shiny and textured) and offer independent selection of finish, color, and lamination options.

**Independent Test**: Can be fully tested by creating a sheet item with both finish images, selecting any one or more options (finish, color, or lamination), and verifying the item saves successfully.

### Implementation for User Story 2

- [X] T021 [P] Update sheet item model extensions in types/supabase.ts
- [X] T022 [P] Create sheet-specific validation functions in app/actions/product-actions.ts
- [X] T023 Update sheet item service in app/actions/product-actions.ts
- [X] T024 [P] Update sheet item form UI in src/components/products/AddProductForm.tsx and src/components/products/EditProductForm.tsx
- [X] T025 [P] Implement dual finish image upload for sheet items in src/components/products/AddProductForm.tsx and src/components/products/EditProductForm.tsx
- [X] T026 [P] Create finish selection component in src/components/products/AddProductForm.tsx and src/components/products/EditProductForm.tsx
- [X] T027 [P] Create conditional color dropdown in src/components/products/AddProductForm.tsx and src/components/products/EditProductForm.tsx
- [X] T028 [P] Create conditional lamination dropdown in src/components/products/AddProductForm.tsx and src/components/products/EditProductForm.tsx
- [X] T029 Update backend API endpoint to enforce sheet item validation rules in app/actions/product-actions.ts
- [X] T030 Update frontend form validation to require 2 finish images for sheet items in src/components/products/AddProductForm.tsx and src/components/products/EditProductForm.tsx
- [X] T031 Test sheet items with missing images or options are properly blocked in app/actions/product-actions.ts
- [X] T032 Test sheet items with independent option selection (no enforced order) in src/components/products/AddProductForm.tsx and src/components/products/EditProductForm.tsx

**Checkpoint**: At this point, User Stories 1 AND 2 should both work independently

---

## Phase 5: User Story 3 - Database Schema Adaptation (Priority: P2)

**Goal**: The system adapts the existing Supabase database schema to properly support the two item types with appropriate validation rules while preserving existing data.

**Independent Test**: Can be fully tested by running the migration script and verifying existing data remains intact while new validation constraints are applied.

### Implementation for User Story 3

- [X] T033 Generate ONE SQL migration file with comments in migrations/017_add_item_type_enhancements.sql
- [X] T034 Update inventory table schema to support item type differentiation
- [X] T035 Add database constraints to enforce 1 image for hardware items
- [X] T036 Add database constraints to enforce 2 finish images for sheet items
- [X] T037 Add database constraints to restrict hardware cartons to 1–5 range
- [X] T038 Preserve all existing inventory records during migration
- [X] T039 Update backend validation to enforce hardware vs sheet rules
- [X] T040 Test database migration preserves 100% of existing inventory data
- [X] T041 Test migrated database prevents invalid hardware item data insertion

**Checkpoint**: All user stories should now be independently functional

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories

- [X] T042 [P] Update documentation for new item type features in docs/inventory-management.md
- [X] T043 Code cleanup and refactoring of inventory components
- [X] T044 [P] Add error handling and validation messages for item type restrictions
- [X] T045 [P] Add logging for item type management operations
- [X] T046 Run validation tests to ensure 100% compliance with new rules
- [X] T047 Test legacy items that don't conform to new type rules are handled properly until edited

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion - BLOCKS all user stories
- **User Stories (Phase 3+)**: All depend on Foundational phase completion
  - User stories can then proceed in parallel (if staffed)
  - Or sequentially in priority order (P1 → P2 → P3)
- **Polish (Final Phase)**: Depends on all desired user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Foundational (Phase 2) - No dependencies on other stories
- **User Story 2 (P1)**: Can start after Foundational (Phase 2) - No dependencies on other stories
- **User Story 3 (P2)**: Can start after Foundational (Phase 2) - May integrate with US1/US2 but should be independently testable

### Within Each User Story

- Core implementation before integration
- Story complete before moving to next priority

### Parallel Opportunities

- All Setup tasks marked [P] can run in parallel
- All Foundational tasks marked [P] can run in parallel (within Phase 2)
- Once Foundational phase completes, all user stories can start in parallel (if team capacity allows)
- Models within a story marked [P] can run in parallel
- Different user stories can be worked on in parallel by different team members

---

## Parallel Example: User Story 1

```bash
# Launch all parallel tasks for User Story 1 together:
Task: "Create hardware item model extensions in backend/src/models/inventory-item.ts"
Task: "Create hardware-specific validation functions in backend/src/validations/hardware-validation.ts"
Task: "Update hardware item form UI in frontend/src/components/inventory/HardwareItemForm.tsx"
Task: "Implement single image upload for hardware items in frontend/src/components/inventory/ImageUpload.tsx"
Task: "Create carton selector (1–5) component in frontend/src/components/inventory/CartonSelector.tsx"
Task: "Create pieces-per-carton input component in frontend/src/components/inventory/PiecesPerCartonInput.tsx"
Task: "Implement auto total pieces calculation in frontend/src/components/inventory/PiecesCalculator.tsx"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL - blocks all stories)
3. Complete Phase 3: User Story 1
4. **STOP and VALIDATE**: Test User Story 1 independently
5. Deploy/demo if ready

### Incremental Delivery

1. Complete Setup + Foundational → Foundation ready
2. Add User Story 1 → Test independently → Deploy/Demo (MVP!)
3. Add User Story 2 → Test independently → Deploy/Demo
4. Add User Story 3 → Test independently → Deploy/Demo
5. Each story adds value without breaking previous stories

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together
2. Once Foundational is done:
   - Developer A: User Story 1
   - Developer B: User Story 2
   - Developer C: User Story 3
3. Stories complete and integrate independently

---

## Notes

- [P] tasks = different files, no dependencies
- [US1], [US2], [US3] labels map task to specific user story for traceability
- Each user story should be independently completable and testable
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
- Avoid: vague tasks, same file conflicts, cross-story dependencies that break independence