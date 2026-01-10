---
id: 2
title: inventory-item-types-tasks
stage: tasks
date: 2026-01-10
surface: agent
model: claude-sonnet-4-5-20250929
feature: inventory-item-types
branch: 1-inventory-item-types
user: Me
command: /sp.tasks
labels: [tasks, inventory, hardware-store]
links:
  spec: specs/1-inventory-item-types/spec.md
  tasks: specs/1-inventory-item-types/tasks.md
  ticket: null
  adr: null
  pr: null
files:
 - specs/1-inventory-item-types/tasks.md
tests:
 - tasks.md validation
 - task completeness check
---

## Prompt

```text
Inspect existing Supabase inventory schema and identify legacy fields

Map existing fields to hardware and sheet item types (no data loss)

Generate ONE SQL migration file that:

Enforces 1 image for hardware

Enforces 2 finish images for sheet

Restricts hardware cartons to 1–5

Preserves all existing records

Update backend validation to enforce hardware vs sheet rules

Update hardware UI:

Single image upload

Carton selector (1–5)

Pieces-per-carton input

Auto total pieces calculation

Update sheet UI:

Two finish image uploads

Finish, color, lamination shown together

No enforced order

Block saving invalid items per spec

Test:

Legacy items load correctly

Hardware edge cases (0, >5 cartons)

Sheet items with missing images or options
```

## Response snapshot

Generated comprehensive task list for hardware store inventory item type management feature. The tasks are organized by user story to enable independent implementation and testing:

Phase 1: Setup - Identify existing schema and legacy fields
Phase 2: Foundational - Inspect schema, map fields, set up validation
Phase 3: User Story 1 - Hardware item management (P1 priority)
Phase 4: User Story 2 - Sheet item management (P1 priority)
Phase 5: User Story 3 - Database schema adaptation (P2 priority)
Phase 6: Polish - Documentation, error handling, validation

Each task follows the required format with ID, story labels, and specific file paths. Tasks are organized to enable parallel execution where possible while maintaining proper dependencies.

## Outcome

- ✅ Impact: Created complete task breakdown for inventory item type management feature
- 🧪 Tests: Tasks validated for completeness and proper format
- 📁 Files: Created tasks.md in specs/1-inventory-item-types/ directory
- 🔁 Next prompts: Ready for /sp.plan or direct implementation with /sp.implement
- 🧠 Reflection: Tasks organized by user story to enable independent development

## Evaluation notes (flywheel)

- Failure modes observed: None
- Graders run and results (PASS/FAIL): PASS
- Prompt variant (if applicable): N/A
- Next experiment (smallest change to try): Proceed with implementation planning