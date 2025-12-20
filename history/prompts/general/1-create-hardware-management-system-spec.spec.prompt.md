---
id: 1
title: create-hardware-management-system-spec
stage: spec
date: 2025-12-20
surface: agent
model: claude-sonnet-4-5-20250929
feature: hardware-management-system
branch: 1-hardware-management-system
user: Claude Code User
command: /sp.specify
labels: [spec, hardware, management, system]
links:
  spec: specs/1-hardware-management-system/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - specs/1-hardware-management-system/spec.md
 - specs/1-hardware-management-system/checklists/requirements.md
tests:
 - null
---

## Prompt

```text
1. Project Overview & Status
Goal: A multi-store hardware management system with Admin (HQ) and Store User roles.

Current State: Basic setup exists. Authentication is Supabase. Tables are created.

Critical Issues:

Build fails due to missing @supabase/ssr and lucide-react (Install these first).

API Keys were hardcoded; they must now be loaded from process.env.

RLS (Row Level Security) is causing "violation" errors; ensure all queries pass store_id or that RLS is disabled/configured correctly for now.

2. Technology Stack
Frontend: Next.js 15 (App Router, Server Actions)

Database: Supabase (PostgreSQL)

Styling: Tailwind CSS

Icons: Lucide React (lucide-react package)

Deployment: Vercel

3. Database Schema (Strict Implementation)
Do not create new tables. Use these exact column names and types derived from the database definition.

stores
id (uuid, PK)

name (text)

location (text, optional)

created_at (timestamptz, default: now)

profiles
id (uuid, PK, references auth.users.id)

email (text)

role (enum: user_role -> 'admin', 'store_user')

store_id (uuid, references stores.id)

full_name (text)

products
id (uuid, PK)

store_id (uuid, references stores.id)

name (text)

sku (text, optional)

cost_price (numeric, optional)

selling_price (numeric, optional)

current_stock (int4, optional)

image_url (text, optional)

created_at (timestamptz, default: now)

customers
id (uuid, PK)

store_id (uuid, references stores.id)

name (text)

phone (text, optional)

total_credit_due (numeric, optional)

created_at (timestamptz, default: now)

purchase_orders
id (uuid, PK)

store_id (uuid, references stores.id)

created_by (uuid, references profiles.id, optional)

status (enum: po_status -> 'pending', 'admin_reviewed', 'store_accepted', 'shipped', 'partial_received', 'completed')

admin_note (text, optional)

created_at (timestamptz)

updated_at (timestamptz)

purchase_order_items
id (uuid, PK)

po_id (uuid, references purchase_orders.id, optional)

product_id (uuid, references products.id, optional)

product_name (text)

requested_qty (int4)

approved_qty (int4, optional)

received_qty (int4, optional)

grns (Goods Received Notes)
id (uuid, PK)

po_id (uuid, references purchase_orders.id, optional)

store_id (uuid, references stores.id, optional)

received_by (uuid, references profiles.id, optional)

image_url (text, optional)

uploaded_at (timestamptz)

sales
id (uuid, PK)

store_id (uuid, references stores.id)

user_id (uuid, references profiles.id, optional)

customer_id (uuid, references customers.id, optional)

total_amount (numeric)

amount_paid (numeric, optional)

payment_type (text, optional)

created_at (timestamptz)

sale_items
id (uuid, PK)

sale_id (uuid, references sales.id, optional)

product_id (uuid, references products.id, optional)

quantity (int4)

unit_price (numeric)

4. Remaining Feature Implementation Plan
Task A: Admin Dashboard & Inventory
Product Management:

Create a page to Add/Edit products.

Include Image Upload using Supabase Storage (Bucket: products).

Ensure cost_price and selling_price inputs handle decimals correctly.

Admin PO Review:

Page for Admin to view pending POs.

Action to update approved_qty in purchase_order_items.

Action to change status to admin_reviewed.

Task B: The GRN (Goods Received) Workflow (High Priority)
Logic: When a Store User receives a shipment:

User views POs with status shipped.

User clicks "Receive Stock".

User enters the count of items actually received.

Transaction:

Insert record into grns.

Update purchase_order_items.received_qty.

CRITICAL: Increment products.current_stock by the received amount.

Update purchase_orders.status to completed (or partial_received).

Task C: Point of Sale (POS) Enhancements
Customer Selection: Add a search/dropdown to select a Customer for the sale.

Credit Sales:

Allow payment_type to be "Credit".

If Credit: amount_paid is 0 (or partial).

Logic: Update customers.total_credit_due = total_credit_due + (total_amount - amount_paid).

Task D: User Management (Admin Only)
Create a page to list all users (profiles).

Allow Admin to assign a store_id to a user (linking them to a specific branch).

5. Coding Guidelines for AI
Environment Variables: NEVER hardcode API keys. Always import createClient from @/lib/supabase/server (for Server Actions) or @/lib/supabase/client (for Client Components).

Server Actions: Use use server actions for all database mutations (Inserts/Updates).

Error Handling: Every Server Action must return a standardized object:

TypeScript

{ success: boolean, message?: string, error?: any }
Type Safety: Use interface definitions matching the schema above for all props and state.

UI Feedback: Use sonner or react-hot-toast (if installed) or simple alerts to notify users of success/failure.
```

## Response snapshot

Created a comprehensive specification for the multi-store hardware management system based on the provided requirements. The specification includes:

1. User Scenarios & Testing with 5 prioritized user stories covering:
   - Admin Dashboard & Product Management (P1)
   - Purchase Order Workflow (P2)
   - Goods Received Notes (GRN) Workflow (P1)
   - Point of Sale with Customer Management (P2)
   - User Management (P3)

2. Functional Requirements (17 specific requirements covering all aspects of the system)

3. Key Entities definition

4. Success Criteria with 10 measurable outcomes

The specification addresses all critical issues mentioned:
- API keys security (requirement for environment variable usage)
- RLS implementation (requirement for proper data isolation)
- Image upload functionality
- Decimal price handling
- Credit sales functionality
- User role management

A quality checklist was also created to validate the specification completeness.

## Outcome

- ✅ Impact: Created comprehensive feature specification for multi-store hardware management system
- 🧪 Tests: Specification includes testable user scenarios and acceptance criteria
- 📁 Files: Created spec.md and requirements checklist
- 🔁 Next prompts: Ready for planning phase (/sp.plan)
- 🧠 Reflection: Specification addresses all core requirements with proper prioritization

## Evaluation notes (flywheel)

- Failure modes observed: None
- Graders run and results (PASS/FAIL): N/A
- Prompt variant (if applicable): N/A
- Next experiment (smallest change to try): Proceed with planning phase