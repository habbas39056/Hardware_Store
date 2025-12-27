# Data Model: Product Categorization Feature

## Entity: Product

### Fields
- **id** (Primary Key): Unique identifier for the product
- **store_id**: Foreign key linking to store
- **name**: Product name (string, required)
- **sku**: Stock Keeping Unit (string, required, unique)
- **cost_price**: Cost price of the product (decimal, required)
- **selling_price**: Selling price of the product (decimal, required)
- **current_stock**: Current stock quantity (integer, required)
- **image_url**: URL of the main product image (string, optional)
- **product_type**: Type of product (ENUM: 'hardware', 'wooden_sheet', required)
- **company**: Company/brand of the product (string, optional)
- **category**: Category of the product (string, optional)
- **warehouse**: Warehouse location (string, optional)
- **specifications**: JSONB field for type-specific attributes (JSONB, optional)

### Validation Rules
- All existing required fields remain required
- product_type must be either 'hardware' or 'wooden_sheet'
- For 'wooden_sheet' products, specifications must contain:
  - dimensions (with thickness and size)
  - grading (A, B, or C)
- For 'hardware' products, specifications may contain:
  - unit configuration (primary, bulk units and ratio)

### State Transitions
- Products can be created with either hardware or wooden_sheet type
- Products can be updated to change any attribute except id and store_id
- Products can be soft-deleted (with deleted_at timestamp)

## Entity: Hardware Item (Product specialization)

### Additional Attributes (in specifications JSONB)
- **units**:
  - primary_unit: Default 'pcs'
  - bulk_unit: Unit for bulk quantities
  - ratio: Conversion ratio between primary and bulk units

### Validation Rules
- Only single main image_url should be present
- specifications should not contain wooden sheet-specific fields

## Entity: Wooden Sheet (Product specialization)

### Additional Attributes (in specifications JSONB)
- **dimensions**:
  - thickness: Thickness in mm
  - size: Size in feet and inches
- **grading**: Grade of the wooden sheet ('A', 'B', or 'C')
- **front_side**:
  - image_url: URL for front side image
  - lamination: Boolean for lamination
  - veneering: Boolean for veneering
  - color: Color description
  - finish: Finish type
- **back_side**:
  - image_url: URL for back side image
  - lamination: Boolean for lamination
  - veneering: Boolean for veneering
  - color: Color description
  - finish: Finish type

### Validation Rules
- front_side and back_side must each have an image_url if specified
- grading must be one of 'A', 'B', or 'C'
- thickness must be a positive number

## Relationships
- Product belongs to Store (store_id → stores.id)
- Products may have related Inventory Transactions
- Products may have related Sales Records

## Indexes
- Index on product_type for efficient filtering
- Index on (store_id, product_type) for common queries
- Index on sku for fast lookups