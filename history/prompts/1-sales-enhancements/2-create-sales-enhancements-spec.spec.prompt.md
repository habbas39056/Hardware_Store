---
id: 2
title: "create-sales-enhancements-spec"
stage: "spec"
date_iso: "2025-12-25"
surface: "agent"
model: "claude-sonnet-4-5-20250929"
feature: "sales-enhancements"
branch: "1-sales-enhancements"
user: "Me"
command: "/sp.specify"
labels:
  - "spec"
  - "sales"
  - "enhancements"
  - "discount"
  - "receipt"
links:
  spec: "specs/1-sales-enhancements/spec.md"
  ticket: null
  adr: null
  pr: null
files_yaml:
  - "specs/1-sales-enhancements/spec.md"
  - "specs/1-sales-enhancements/checklists/requirements.md"
  - "history/prompts/1-sales-enhancements/2-create-sales-enhancements-spec.spec.prompt.md"
tests_yaml:
  - "spec validation checklist completed"
prompt_text: "You are a full-stack project assistant. I have a project with the following structure:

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
response_text: "Created specification for sales enhancements feature including discount functionality, receipt printing with unique numbers, and role-based access controls for sale history. The spec includes user scenarios, functional requirements, and success criteria for the enhancement of the sales system with discount and receipt features."
outcome: "Specification created successfully with user scenarios, functional requirements, and success criteria. The spec addresses all requested enhancements including discount functionality, receipt printing, and role-based access controls."
evaluation: "The specification comprehensively covers the requested enhancements and is ready for the planning phase."
---

# Prompt History Record: create-sales-enhancements-spec

## Summary

Created specification for sales enhancements feature including discount functionality, receipt printing with unique numbers, and role-based access controls for sale history.

## Context

**Surface**: agent
**Model**: claude-sonnet-4-5-20250929
**Branch**: 1-sales-enhancements
**User**: Me
**Date**: 2025-12-25

## Command

`/sp.specify`

## Labels

- spec
- sales
- enhancements
- discount
- receipt

## Links

- Spec: specs/1-sales-enhancements/spec.md
- Ticket: null
- ADR: null
- PR: null

## Files Modified

- specs/1-sales-enhancements/spec.md
- specs/1-sales-enhancements/checklists/requirements.md
- history/prompts/1-sales-enhancements/2-create-sales-enhancements-spec.spec.prompt.md

## Tests

- spec validation checklist completed

## Prompt

```
You are a full-stack project assistant. I have a project with the following structure:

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
   - Keep existing features functional.
```

## Response

Created specification for sales enhancements feature including discount functionality, receipt printing with unique numbers, and role-based access controls for sale history. The spec includes user scenarios, functional requirements, and success criteria for the enhancement of the sales system with discount and receipt features.

## Outcome

Specification created successfully with user scenarios, functional requirements, and success criteria. The spec addresses all requested enhancements including discount functionality, receipt printing, and role-based access controls.

## Evaluation

The specification comprehensively covers the requested enhancements and is ready for the planning phase.