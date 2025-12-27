# Quickstart Guide: Product Categorization Feature

## Development Setup

1. **Environment Requirements**
   - Node.js 18+
   - PostgreSQL 12+ with JSONB support
   - Supabase project configured

2. **Database Migration**
   ```bash
   # Run the migration to add new columns to products table
   # Migration script will be generated as part of the implementation
   ```

3. **Install Dependencies**
   ```bash
   npm install
   ```

4. **Environment Variables**
   ```bash
   # Update your .env file with Supabase configuration
   NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
   ```

## Key Components

### 1. AddProductForm Component
- Supports conditional rendering based on product type
- Handles both hardware and wooden sheet forms
- Manages image uploads for main image and side-specific images

### 2. InventoryList Component
- Tabbed interface for hardware items and wooden sheets
- Filtering and search functionality
- Displays relevant information based on product type

### 3. EditProductForm Component
- Loads existing product data
- Renders appropriate fields based on product type
- Handles updates to specifications JSONB

## API Endpoints

### Product Management
- `POST /api/products` - Create new product
- `GET /api/products` - List products with filtering
- `GET /api/products/:id` - Get specific product
- `PUT /api/products/:id` - Update product
- `DELETE /api/products/:id` - Delete product

### Image Upload
- `POST /api/products/upload` - Upload product images

## Running Tests

```bash
# Run unit tests
npm test

# Run integration tests
npm run test:integration

# Run E2E tests
npm run test:e2e
```

## Development Workflow

1. Create branch from main: `git checkout -b 3-product-categorization`
2. Make changes to components and API routes
3. Update type definitions to match new schema
4. Add tests for new functionality
5. Run all tests to ensure no regressions
6. Commit changes with descriptive messages
7. Create pull request for review