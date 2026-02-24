# Documentation: Wood Item Image Removal and Expense Type Dropdown Addition

## Summary of Changes

This document outlines the changes made to address two user requirements:
1. Remove image options for wood items in inventory forms
2. Add a direct/indirect expense dropdown in the expense section

## Changes Made

### 1. Removed Image Options for Wood Items

#### Files Modified:
- `src/components/products/AddProductForm.tsx`
- `src/components/products/EditProductForm.tsx`

#### Details:
- Updated `renderSideSpecs` function in both files to return `null` for wood items
- Wood items no longer show front/back image upload options
- Wood items still retain essential specifications (grading, size, thickness, color, etc.)

### 2. Added Direct/Indirect Expense Dropdown

#### Files Modified:
- `app/(store)/expense-cashbook/page.tsx`
- Created migration: `migrations/066_add_expense_type_to_expense_cashbook.sql`

#### Details:
- Added `expense_type` column to `ExpenseCashbook` interface
- Added `expenseType` to the form state
- Added a new dropdown with options: Direct, Indirect, Other
- Updated form submission to include the expense type
- Updated table display to show expense type with colored badges
- Updated search functionality to include expense type in search
- Created database migration to add the column to the table

## Database Migration

A new migration file was created:
`migrations/066_add_expense_type_to_expense_cashbook.sql`

This adds an `expense_type` column to the `expense_cashbook` table with a default value of 'other'.

## Visual Changes

- Wood items in inventory forms no longer show image upload sections
- Expense form now has a third column for expense type selection
- Expense table now displays expense type with color-coded badges:
  - Green badge for "Direct" expenses
  - Blue badge for "Indirect" expenses
  - Gray badge for "Other" expenses

## User Stories Fulfilled

1. "As a user, I want wood items to not have image options for both sides"
2. "As a user, I want to add a dropdown for direct and indirect in expense"

Both user stories have been implemented successfully.