---
id: 2
title: create-hardware-management-system-plan
stage: plan
date: 2025-12-20
surface: agent
model: claude-sonnet-4-5-20250929
feature: hardware-management-system
branch: 1-hardware-management-system
user: Claude Code User
command: /sp.plan
labels: [plan, hardware, management, system]
links:
  spec: specs/1-hardware-management-system/spec.md
  plan: specs/1-hardware-management-system/plan.md
  ticket: null
  adr: null
  pr: null
files:
 - specs/1-hardware-management-system/plan.md
 - specs/1-hardware-management-system/research.md
 - specs/1-hardware-management-system/data-model.md
 - specs/1-hardware-management-system/quickstart.md
 - specs/1-hardware-management-system/contracts/api-contracts.md
 - types/supabase.ts
tests:
 - null
---

## Prompt

```text
# Project Plan: Hardware Store Management System

## Phase 1: Environment & Core Setup (Immediate)
- [ ] **Fix Environment Variables**
  - [ ] Delete hardcoded API keys from `lib/supabase/client.ts` and `server.ts`.
  - [ ] Verify `.env.local` is being read correctly.
  - [ ] Run `npm run build` to confirm no build errors remain.
- [ ] **Type Definitions**
  - [ ] Create `types/supabase.ts` or `database.types.ts`.
  - [ ] Manually define interfaces for `stores`, `profiles`, `products`, `purchase_orders`, `purchase_order_items`, `sales`, `sale_items`, `customers`, `grns`.
  - [ ] Ensure all Enums (`po_status`, `user_role`) are strictly typed.

## Phase 2: Product & Inventory Management (Admin)
- [ ] **Product Page UI**
  - [ ] Create/Update `/admin/products/page.tsx` to list all products.
  - [ ] Add "Add Product" button opening a Modal or separate page.
- [ ] **Add/Edit Product Server Actions**
  - [ ] Create `addProduct` action in `actions/inventory.ts` (Handle image upload to Supabase Storage).
  - [ ] Create `updateProduct` action (Allow changing Price/Cost).
- [ ] **Validation**
  - [ ] Ensure `cost_price` and `selling_price` allow decimals.
  - [ ] Ensure `sku` is unique (check before insert).

## Phase 3: The Purchase Order & GRN Lifecycle (Critical)
- [ ] **Admin PO Review**
  - [ ] Create `/admin/po-review/page.tsx` showing `pending` POs.
  - [ ] Create `approvePOItem` action (Update `approved_qty` in `purchase_order_items`).
  - [ ] Create `finalizePOReview` action (Update status to `admin_reviewed` or `store_accepted`).
- [ ] **Store Receiving UI (GRN)**
  - [ ] Create `/store/receive/page.tsx` listing POs with status `shipped`.
  - [ ] Create "Receive Items" form showing requested vs approved quantities.
- [ ] **GRN Server Action (The Transaction)**
  - [ ] Create `processGRN` action in `actions/grn.ts`.
  - [ ] Logic:
    1.  Insert into `grns` table.
    2.  Update `purchase_order_items.received_qty`.
    3.  **Increment** `products.current_stock` (Critical Step).
    4.  Update `purchase_orders.status` -> `completed`.

## Phase 4: Point of Sale (POS) Upgrades
- [ ] **Customer Integration**
  - [ ] Create `actions/customer.ts` (Create/Search Customers).
  - [ ] Update POS UI to allow searching/selecting a Customer.
- [ ] **Credit Sale Logic**
  - [ ] Modify `processSale` action in `actions/sales.ts`.
  - [ ] Add check: IF `payment_type === 'credit'`, skip `amount_paid` validation (or allow 0).
  - [ ] Add Logic: Update `customers.total_credit_due` by adding the bill amount.

## Phase 5: Admin User Management & Final Polish
- [ ] **User Management**
  - [ ] Create `/admin/users/page.tsx`.
  - [ ] Create action `assignStoreToUser` (Updates `profiles.store_id`).
- [ ] **Dashboard Analytics**
  - [ ] Update `/admin/page.tsx` to show real "Total Sales" (Sum of `sales.total_amount`).
  - [ ] Add "Low Stock" warning list.
- [ ] **Final Testing**
  - [ ] Test full flow: Create PO -> Admin Approve -> Store Receive -> Stock Increases -> Sell Item -> Stock Decreases.
```

## Response snapshot

Successfully created the implementation plan for the multi-store hardware management system. The following artifacts were generated:

1. **Plan** (`specs/1-hardware-management-system/plan.md`): Complete implementation plan with technical context, constitution check, and project structure

2. **Research** (`specs/1-hardware-management-system/research.md`): Resolved all "NEEDS CLARIFICATION" items from the technical context, including testing framework and performance metrics considerations

3. **Data Model** (`specs/1-hardware-management-system/data-model.md`): Detailed data model with all entities, validation rules, and state transitions

4. **Quickstart Guide** (`specs/1-hardware-management-system/quickstart.md`): Complete setup and configuration guide for the system

5. **API Contracts** (`specs/1-hardware-management-system/contracts/api-contracts.md`): Defined server action contracts with inputs, outputs, and side effects

6. **Type Definitions** (`types/supabase.ts`): TypeScript interfaces for all database entities ensuring type safety

The plan addresses all the requirements from the feature specification, including:
- Security requirements (environment variable handling)
- Type safety (TypeScript interfaces)
- Data isolation (RLS policies)
- Standardized server action responses
- Complete data model with validation rules

## Outcome

- ✅ Impact: Created comprehensive implementation plan with all required documentation artifacts
- 🧪 Tests: Defined API contracts with proper input/output specifications
- 📁 Files: Generated plan, research, data model, quickstart, contracts, and type definitions
- 🔁 Next prompts: Ready for task generation phase (/sp.tasks)
- 🧠 Reflection: Plan addresses all core requirements with proper architecture and type safety

## Evaluation notes (flywheel)

- Failure modes observed: None
- Graders run and results (PASS/FAIL): N/A
- Prompt variant (if applicable): N/A
- Next experiment (smallest change to try): Proceed with task generation phase