---
id: 1
title: "Product Categorization Specification"
stage: "spec"
date: "2025-12-27"
surface: "agent"
model: "Claude Sonnet 4.5"
feature: "product-categorization"
branch: "main"
user: "Me"
command: "/sp.specify"
labels: ["specification", "inventory", "product-categorization", "database-schema"]
links:
  spec: "specs/3-product-categorization/spec.md"
  ticket: null
  adr: null
  pr: null
files:
  - "specs/3-product-categorization/spec.md"
  - "specs/3-product-categorization/checklists/requirements.md"
tests: []
---

# Product Categorization Specification

## Prompt Text

```
You have an existing products table. You need to update the "Add Product" flow, Inventory List, and Edit pages to separate items into two categories: Hardware Items and Wooden Sheets.

Requirements (SPECIFY Format):

1️⃣ Database Schema Updates

Keep: id, store_id, name, sku, cost_price, selling_price, current_stock, image_url

Add Columns:

product_type (ENUM: 'hardware', 'wooden_sheet')

company (Text)

category (Text)

warehouse (Text)

specifications (JSONB) — Store dynamic fields like grading, dimensions, side configurations, and extra image URLs

2️⃣ Add Product Form Logic

Scenario A: Hardware Item

Fields: Product Name, Company, Category, Warehouse

Units: Primary Unit (pcs), Bulk Unit, Ratio

Media: Single Main Image upload

Scenario B: Wooden Sheet

Fields: Product Name, Company, Category, Warehouse

Dimensions: Thickness (mm), Size (Feet & Inches)

Grading: Dropdown (Grade A, B, C)

Side Configurations:

Front Side: Image upload, Lamination/Veneering toggle, Color, Finish

Back Side: Image upload, Lamination/Veneering toggle, Color, Finish

Storage: Save Front/Back image URLs inside specifications JSONB, keep main image_url separate

3️⃣ Inventory Dashboard & Edit Page

Dashboard: Tabbed view [Wooden Sheets] | [Hardware Items], cards filtered by product_type, wooden sheets show grade and dimensions

Edit Page: Fetch and parse specifications JSONB into form fields, allow editing Front/Back images and other details

4️⃣ Deliverables

SQL migration script

AddProductForm component (conditional rendering + multi-image upload to Supabase Storage)

InventoryList component (tab filtering + card display)

EditProductForm component (repopulate form from JSONB)

Update existing Inventory page to use the new components and tabs
```

## Response Text

Created a comprehensive specification for product categorization into Hardware Items and Wooden Sheets. The specification includes:

- User scenarios for adding both product types with appropriate priority levels
- Functional requirements for database schema updates, form logic, and UI components
- Key entities definitions for Product, Hardware Item, Wooden Sheet, and Specification
- Success criteria with measurable outcomes
- Edge cases handling

The specification is technology-agnostic and focuses on user value and business needs. It includes conditional form rendering based on product type, tabbed inventory interface, and proper storage of complex specifications in JSONB format for wooden sheets.

## Outcome

Specification successfully created and validated at specs/3-product-categorization/spec.md with quality checklist at specs/3-product-categorization/checklists/requirements.md.