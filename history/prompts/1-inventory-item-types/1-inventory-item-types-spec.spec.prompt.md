---
id: 1
title: inventory-item-types-spec
stage: spec
date: 2026-01-10
surface: agent
model: claude-sonnet-4-5-20250929
feature: inventory-item-types
branch: 1-inventory-item-types
user: Me
command: /sp.specify
labels: [specification, inventory, hardware-store]
links:
  spec: specs/1-inventory-item-types/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - specs/1-inventory-item-types/spec.md
 - specs/1-inventory-item-types/checklists/requirements.md
tests:
 - specs/1-inventory-item-types/spec.md validation
 - requirements checklist completion
---

## Prompt

```text
This SOP defines final, required functionality for an existing Hardware Store Inventory built with Next.js + Supabase. The database already contains extra/legacy fields.

Claude Code (Qwen) must adapt, not rebuild.

2. Item Types

Inventory has two item types:

hardware

sheet

Behavior, UI, and validation depend on item type.

3. Hardware Items
Images

Exactly 1 image only

Any extra image logic must be removed or ignored

Units & Cartons

Hardware is sold in cartons and pieces

User selects cartons (1–5 only)

Each item defines:

pieces_per_carton

Calculations

When cartons are selected:

total_pieces = cartons × pieces_per_carton

Sub-units (pieces) must be shown in UI

Required to Save

1 image

cartons

pieces_per_carton

4. Sheet Items
Images (Finish-Based)

2 images required:

Shiny finish image

Textured finish image

Options (NO ORDER)

Sheet items must expose all options independently. There is NO enforced selection order.

Available options:

Finish (Shiny / Textured)

Color

Lamination

User may select these in any order.

Required to Save

Both finish images

At least one of: Finish, Color, or Lamination selected

5. Database & SQL (IMPORTANT)

⚠️ Do NOT hardcode SQL in this document

Claude Code Responsibilities

Claude Code must:

Inspect existing Supabase schema

Identify reusable vs invalid fields

Remove or restrict incorrect image logic

Enforce hardware vs sheet rules

Generate ONE SQL migration file with comments

Preserve existing data

6. Frontend Rules (Next.js)
Hardware UI

Single image upload

Carton selector (1–5)

Pieces-per-carton input

Auto-calculated pieces display

Sheet UI

Two finish image uploads

Finish selection via images

Conditional color dropdown

Conditional lamination dropdown

7. Validation Rules

Hardware cannot save with multiple images

Sheet cannot save with fewer than 2 finish images

Carton values outside 1–5 are invalid

Finish → Color → Lamination order is mandatory
```

## Response snapshot

Created comprehensive specification for hardware store inventory item type management. The specification covers:

1. Two distinct item types: hardware and sheet
2. Hardware items with single image requirement, carton selection (1-5), pieces-per-carton calculation
3. Sheet items with dual finish image requirement and independent option selection
4. Database schema adaptation requirements
5. User scenarios, functional requirements, and success criteria

Created new feature branch '1-inventory-item-types' and corresponding spec file with validation checklist.

## Outcome

- ✅ Impact: Created complete specification for inventory item type management feature
- 🧪 Tests: Spec validation and requirements checklist completed successfully
- 📁 Files: Created spec.md and requirements checklist in specs/1-inventory-item-types/
- 🔁 Next prompts: Ready for /sp.clarify or /sp.plan to proceed with implementation
- 🧠 Reflection: Specification addresses all requirements from user input with clear acceptance criteria

## Evaluation notes (flywheel)

- Failure modes observed: None
- Graders run and results (PASS/FAIL): PASS
- Prompt variant (if applicable): N/A
- Next experiment (smallest change to try): Proceed with planning phase