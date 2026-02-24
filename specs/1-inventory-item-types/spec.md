Feature Specification: Hardware Store Inventory - Item Type Management

Feature Branch: 1-inventory-item-types
Created: 2026-01-10
Status: Draft
Input: User description:

“This SOP defines final, required functionality for an existing Hardware Store Inventory built with Next.js + Supabase. The database already contains extra/legacy fields. Claude Code (Qwen) must adapt, not rebuild. Inventory has two item types: hardware and sheet. Behavior, UI, and validation depend on item type.”

User Scenarios & Testing (mandatory)
User Story 1 - Hardware Item Management (Priority: P1)

Store managers can add, edit, and manage hardware inventory items that are sold in cartons and pieces. The system enforces that exactly one image is uploaded, carton quantities are between 1–5, and pieces per carton are defined.

Why this priority: Hardware items represent a core inventory category that must function properly for the system to be viable.

Independent Test: Can be fully tested by creating a hardware item with single image, selecting cartons (1–5), entering pieces per carton, and verifying the total pieces calculation displays correctly.

Acceptance Scenarios:

Given manager accesses hardware item form, When uploading exactly 1 image, selecting cartons (1–5), and entering pieces per carton, Then item saves successfully with calculated total pieces

Given manager attempts to save hardware item, When multiple images are uploaded, Then validation error prevents saving

Given manager attempts to save hardware item, When carton quantity is outside 1–5 range (including 0), Then validation error prevents saving

User Story 2 - Sheet Item Management (Priority: P1)

Store managers can add, edit, and manage sheet inventory items that require two finish images (shiny and textured) and offer independent selection of finish, color, and lamination options.

Why this priority: Sheet items represent the second core inventory category that must function properly for the system to be viable.

Independent Test: Can be fully tested by creating a sheet item with both finish images, selecting any one or more options (finish, color, or lamination), and verifying the item saves successfully.

Acceptance Scenarios:

Given manager accesses sheet item form, When uploading both shiny and textured finish images and selecting at least one option, Then item saves successfully

Given manager attempts to save sheet item, When fewer than 2 finish images are uploaded, Then validation error prevents saving

Given manager attempts to save sheet item, When no options (finish, color, lamination) are selected, Then validation error prevents saving

User Story 3 - Database Schema Adaptation (Priority: P2)

The system adapts the existing Supabase database schema to properly support the two item types with appropriate validation rules while preserving existing data.

Why this priority: Database integrity is essential for reliable operation of both hardware and sheet item management.

Independent Test: Can be fully tested by running the migration script and verifying existing data remains intact while new validation constraints are applied.

Acceptance Scenarios:

Given existing inventory data exists, When migration is applied, Then all existing data is preserved and accessible

Given migrated database with new constraints, When attempting to insert invalid hardware item data, Then database constraints prevent insertion

Edge Cases

What happens when a user tries to save a hardware item with zero cartons?

How does the system handle legacy items that don't conform to new type rules? (Allowed until edited)

What occurs when a sheet item has both finish images but no options selected? (Blocked)

How does the system handle carton selections outside the 1–5 range? (Blocked)

Requirements (mandatory)
Functional Requirements

FR-001: System MUST support two distinct item types: hardware and sheet

FR-002: System MUST enforce exactly 1 image for hardware items

FR-003: System MUST enforce exactly 2 images (shiny and textured finish) for sheet items

FR-004: System MUST restrict hardware carton selection to values 1–5 only

FR-005: System MUST calculate total pieces as: cartons × pieces_per_carton for hardware items

FR-006: System MUST display calculated total pieces in the UI for hardware items

FR-007: System MUST allow independent (no enforced order) selection of finish, color, and lamination options for sheet items

FR-008: System MUST validate that at least one option (finish, color, or lamination) is selected for sheet items

FR-009: System MUST preserve existing data during database migrations

FR-010: System MUST inspect existing Supabase schema and identify reusable vs invalid fields

FR-011: System MUST remove or restrict incorrect image logic from legacy implementation without deleting existing data

FR-012: System MUST generate ONE SQL migration file with comments

FR-013: System MUST enforce hardware vs sheet rules in both frontend and backend validation

FR-014: System MUST provide separate UI forms tailored to each item type's requirements

❌ FR-015 REMOVED: Conditional dropdown order for sheet items is not allowed

Key Entities (include if feature involves data)

InventoryItem: Represents either a hardware or sheet item with type-specific properties

Properties: id, name, description, type (hardware/sheet), images, created_at, updated_at

Hardware subtype: cartons (1–5), pieces_per_carton, total_pieces

Sheet subtype: finish_images (shiny, textured), finish_option (optional), color_option (optional), lamination_option (optional)

ItemImage: Represents uploaded images associated with inventory items

Relationships: belongs to InventoryItem

ItemType: Enum representing the item classification (hardware, sheet)

Success Criteria (mandatory)
Measurable Outcomes

SC-001: Store managers can successfully create and save both hardware and sheet items with 100% validation compliance

SC-002: System preserves 100% of existing inventory data during schema migration

SC-003: Hardware items display calculated total pieces accurately 100% of the time

SC-004: Sheet items enforce the requirement of 2 finish images and at least 1 option selection with 100% reliability

SC-005: User completion rate for item creation is 95% or higher after the new validation rules are implemented

SC-006: Database migration completes successfully without data loss in 100% of test environments
