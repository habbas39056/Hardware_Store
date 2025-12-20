# Quickstart Guide: Enhanced Inventory Management System with Front/Back Product Images

## Prerequisites
- Node.js 18+ installed
- Git installed
- Supabase account and project set up
- Access to the existing hardware management system

## Setup Instructions

### 1. Environment Setup
```bash
# Navigate to the existing repository
cd <existing-repo-directory>

# Install dependencies if not already installed
npm install

# Ensure .env.local file has your Supabase credentials
# SUPABASE_URL and SUPABASE_ANON_KEY should be properly configured
```

### 2. Database Schema Update
1. In your Supabase dashboard:
   - Update the products table to add the new columns:
     - `front_image_url` (text, optional)
     - `back_image_url` (text, optional)
   - Ensure RLS policies are properly configured for store-level data isolation

### 3. Run the Application
```bash
# Start the development server
npm run dev

# Application will be available at http://localhost:3000
```

## Key Feature Implementation

### 1. Enhanced Product Management
- **For Store Users**: Navigate to the inventory management page to add products with both front and back images
- **Image Upload**: The product form now includes separate upload fields for front and back images
- **Image Validation**: The system accepts common image formats (JPG, PNG, WEBP) with appropriate size limits

### 2. Inventory Sheet with Dual Images
- **Product Display**: Each product in the inventory sheet now shows both front and back images
- **Visual Verification**: Store users can use both images for accurate product identification and inventory counts

### 3. Purchase Order Enhancement
- **Image References**: Purchase orders now include references to product images for verification during receiving
- **Verification Process**: When receiving shipments, store users can reference both front and back images to verify received items

## Database Schema Changes

### Products Table Updates
The products table has been enhanced with two new optional fields:
- `front_image_url`: URL to the front image of the product
- `back_image_url`: URL to the back image of the product

Both fields are optional but recommended for comprehensive product documentation.

## API Changes

### Product Management API
- Updated `addProduct` action to handle both front and back image uploads
- Updated `updateProduct` action to allow independent updates of either image
- Enhanced validation to ensure proper image handling

## User Workflow

### Adding Products with Dual Images
1. As a store user, navigate to the product management page
2. Click "Add Product"
3. Fill in product details (name, SKU, prices, etc.)
4. Upload the front image using the "Front Image" field
5. Upload the back image using the "Back Image" field
6. Submit the form to create the product with both images

### Managing Existing Products
1. In the inventory list, select a product to edit
2. You can update either the front image, back image, or both independently
3. Changes are saved without affecting the other image

### Using Images for Verification
1. When creating purchase orders, product images are referenced for verification
2. When receiving shipments, use both front and back images to verify received items
3. During inventory counts, use both images for accurate product identification

## Migration Considerations

### Existing Products
- Products created before this enhancement will have null values for the new image fields
- These products will continue to function normally
- Store users can add images to existing products using the update functionality

### Image Storage
- New images are stored in the existing 'products' storage bucket
- Images are organized with product ID prefixes to maintain the front/back relationship
- Example: product-uuid_front.jpg and product-uuid_back.jpg

## Troubleshooting

### Image Upload Issues
- Verify the 'products' storage bucket exists in Supabase
- Check that the user has permission to upload to the bucket
- Ensure image file size is within limits
- Confirm image format is supported (JPG, PNG, WEBP)

### Database Schema Issues
- Ensure the new columns (front_image_url, back_image_url) were added to the products table
- Verify RLS policies allow proper access to the new fields
- Check that existing functionality remains intact after schema changes

### Frontend Display Issues
- Confirm that the product management form includes both image upload fields
- Verify that the inventory sheet displays both front and back images properly
- Check that image URLs are properly formatted and accessible