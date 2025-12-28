# Feature Specification: Product Categorization: Hardware Items and Wooden Sheets

**Feature Branch**: `3-product-categorization`
**Created**: 2025-12-27
**Status**: Draft
**Input**: User description: "You have an existing products table. You need to update the \"Add Product\" flow, Inventory List, and Edit pages to separate items into two categories: Hardware Items and Wooden Sheets.\n\nRequirements (SPECIFY Format):\n\n1️⃣ Database Schema Updates\n\nKeep: id, store_id, name, sku, cost_price, selling_price, current_stock, image_url\n\nAdd Columns:\n\nproduct_type (ENUM: 'hardware', 'wooden_sheet')\n\ncompany (Text)\n\ncategory (Text)\n\nwarehouse (Text)\n\nspecifications (JSONB) — Store dynamic fields like grading, dimensions, side configurations, and extra image URLs\n\n2️⃣ Add Product Form Logic\n\nScenario A: Hardware Item\n\nFields: Product Name, Company, Category, Warehouse\n\nUnits: Primary Unit (pcs), Bulk Unit, Ratio\n\nMedia: Single Main Image upload\n\nScenario B: Wooden Sheet\n\nFields: Product Name, Company, Category, Warehouse\n\nDimensions: Thickness (mm), Size (Feet & Inches)\n\nGrading: Dropdown (Grade A, B, C)\n\nSide Configurations:\n\nFront Side: Image upload, Lamination/Veneering toggle, Color, Finish\n\nBack Side: Image upload, Lamination/Veneering toggle, Color, Finish\n\nStorage: Save Front/Back image URLs inside specifications JSONB, keep main image_url separate\n\n3️⃣ Inventory Dashboard & Edit Page\n\nDashboard: Tabbed view [Wooden Sheets] | [Hardware Items], cards filtered by product_type, wooden sheets show grade and dimensions\n\nEdit Page: Fetch and parse specifications JSONB into form fields, allow editing Front/Back images and other details\n\n4️⃣ Deliverables\n\nSQL migration script\n\nAddProductForm component (conditional rendering + multi-image upload to Supabase Storage)\n\nInventoryList component (tab filtering + card display)\n\nEditProductForm component (repopulate form from JSONB)\n\nUpdate existing Inventory page to use the new components and tabs"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Add Hardware Items (Priority: P1)

A store manager needs to add hardware items to the inventory system with basic product information and unit configuration. The user accesses the "Add Product" form, selects "Hardware Item" as the product type, and fills in the required fields including product name, company, category, warehouse, and unit configuration (primary unit as pieces, bulk unit, and ratio). The user uploads a single main image and saves the product.

**Why this priority**: Hardware items represent a core inventory category that must be supported from the start for the system to be functional.

**Independent Test**: Can be fully tested by accessing the Add Product form, selecting Hardware Item type, filling in the required fields, uploading an image, and verifying the product is saved correctly and appears in the inventory list.

**Acceptance Scenarios**:

1. **Given** user is on the Add Product form, **When** user selects Hardware Item type and fills in all required fields, **Then** the product is saved with the correct product_type and basic information
2. **Given** user has filled hardware item form, **When** user uploads a main image, **Then** the image is stored and associated with the product record

---

### User Story 2 - Add Wooden Sheet Items (Priority: P1)

A store manager needs to add wooden sheet products with detailed specifications including dimensions, grading, and side configurations. The user accesses the "Add Product" form, selects "Wooden Sheet" as the product type, and fills in required fields plus additional specifications like thickness, size, grading, and front/back side configurations with images and material properties.

**Why this priority**: Wooden sheets are the second core inventory category with complex specifications that need to be captured accurately.

**Independent Test**: Can be fully tested by accessing the Add Product form, selecting Wooden Sheet type, filling in all required fields including dimensions, grading, and side configurations, uploading images, and verifying the product is saved correctly with specifications in JSONB format.

**Acceptance Scenarios**:

1. **Given** user is on the Add Product form, **When** user selects Wooden Sheet type and fills in dimensions and grading, **Then** the product is saved with specifications containing dimensional data and grade
2. **Given** user is configuring front/back sides of wooden sheet, **When** user uploads images and sets lamination/veneering options, **Then** these details are stored in the specifications JSONB field

---

### User Story 3 - View Categorized Inventory (Priority: P2)

A store manager needs to view inventory items organized by product type to efficiently manage different categories of products. The user navigates to the inventory dashboard and sees tabbed views that separate Hardware Items from Wooden Sheets, with each category displaying relevant information for quick identification.

**Why this priority**: Essential for daily operations to quickly find and manage different product types.

**Independent Test**: Can be fully tested by navigating to the inventory page and verifying that the tabbed interface correctly separates and displays hardware items and wooden sheets with appropriate information.

**Acceptance Scenarios**:

1. **Given** inventory contains both hardware and wooden sheet items, **When** user views the inventory page, **Then** items are separated into distinct tabs by product type
2. **Given** user is viewing wooden sheets tab, **When** user looks at product cards, **Then** cards display grade and dimensions information

---

### User Story 4 - Edit Product Details (Priority: P2)

A store manager needs to update product information for both hardware items and wooden sheets, including the ability to modify specifications and images. The user selects an existing product to edit, and the form dynamically displays the appropriate fields based on the product type, allowing modification of all stored attributes.

**Why this priority**: Critical for maintaining accurate inventory data as product information changes over time.

**Independent Test**: Can be fully tested by selecting an existing product for editing, verifying the form loads with correct data, making changes, and confirming the updates are saved properly.

**Acceptance Scenarios**:

1. **Given** user opens an existing hardware item for editing, **When** form loads, **Then** appropriate hardware-specific fields are displayed with existing values
2. **Given** user opens an existing wooden sheet for editing, **When** form loads, **Then** wooden sheet-specific fields including specifications are displayed with existing values

---

### Edge Cases

- What happens when a user tries to add a product without selecting a product type?
- How does the system handle invalid dimensional inputs for wooden sheets (e.g., negative thickness)?
- What occurs when image uploads fail during product creation?
- How does the system handle products with missing required specifications based on product type?
- What happens when the specifications JSONB field contains malformed data?

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST allow users to select a product type (hardware or wooden_sheet) when adding new products
- **FR-002**: System MUST store product_type as an ENUM value of either 'hardware' or 'wooden_sheet' in the products table
- **FR-003**: System MUST store company, category, and warehouse information for all product types
- **FR-004**: System MUST store specifications as JSONB data for products requiring complex attributes (wooden sheets)
- **FR-005**: System MUST provide conditional form rendering based on selected product type
- **FR-006**: System MUST allow single image upload for hardware items
- **FR-007**: System MUST allow multiple image uploads for wooden sheet items (front/back side images stored in specifications)
- **FR-008**: System MUST store dimensional data (thickness, size) for wooden sheet products
- **FR-009**: System MUST store grading information (Grade A, B, C) for wooden sheet products
- **FR-010**: System MUST store side configuration details (lamination/veneering, color, finish) for wooden sheet products
- **FR-011**: System MUST provide tabbed interface on inventory page to separate hardware and wooden sheet products
- **FR-012**: System MUST display relevant information on product cards based on product type (grade/dimensions for wooden sheets)
- **FR-013**: System MUST allow editing of all product attributes with appropriate form fields based on product type
- **FR-014**: System MUST preserve existing product data (id, store_id, name, sku, cost_price, selling_price, current_stock, image_url) during schema update
- **FR-015**: System MUST validate required fields based on selected product type
- **FR-016**: System MUST handle image uploads to storage system and store URLs appropriately
- **FR-017**: System MUST parse and repopulate specifications JSONB data in edit forms for wooden sheet products

### Key Entities

- **Product**: Core inventory item that can be either hardware or wooden_sheet type, containing basic information (name, SKU, pricing, stock) and type-specific attributes stored in specifications JSONB
- **Hardware Item**: Product with basic attributes plus unit configuration (primary/bulk units and ratio), single main image
- **Wooden Sheet**: Product with basic attributes plus dimensional specifications (thickness, size), grading (A/B/C), and side configurations (front/back with images, lamination/veneering, color, finish) stored in specifications JSONB
- **Specification**: Flexible JSONB structure that stores type-specific attributes for products requiring complex data beyond basic inventory fields

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Store managers can successfully add both hardware items and wooden sheet products with appropriate type-specific information in under 3 minutes per product
- **SC-002**: Inventory dashboard displays products in correctly separated tabs with 99% accuracy based on product type
- **SC-003**: Product editing functionality correctly loads and saves all type-specific attributes with 99% data integrity
- **SC-004**: System supports both product types without performance degradation compared to the original single-type implementation
- **SC-005**: Users report 90% satisfaction with the new categorized inventory system compared to the previous unified view
- **SC-006**: Image upload functionality succeeds for 95% of attempts for both single images (hardware) and multiple images (wooden sheets)