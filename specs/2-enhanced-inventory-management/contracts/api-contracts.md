# API Contracts: Enhanced Inventory Management System with Front/Back Product Images

## Server Actions

### Enhanced Product Management

#### addProductWithDualImages(formData: FormData)
- **Purpose**: Add a new product with both front and back images to the store inventory
- **Input**: FormData with name, cost_price, selling_price, current_stock, front image file, back image file
- **Output**: { success: boolean, message?: string, error?: any }
- **Authorization**: Store user role required (for their assigned store)
- **Side Effects**: Creates product record, uploads both front and back images to storage

#### updateProductWithDualImages(formData: FormData)
- **Purpose**: Update an existing product with new front and/or back images
- **Input**: FormData with product ID and optionally updated front/back images
- **Output**: { success: boolean, message?: string, error?: any }
- **Authorization**: Store user role required (for their assigned store)
- **Side Effects**: Updates product record, uploads new images to storage, removes old images if replaced

#### updateProductFrontImage(productId: string, frontImageFile: File)
- **Purpose**: Update only the front image of an existing product
- **Input**: Product ID and front image file
- **Output**: { success: boolean, message?: string, error?: any }
- **Authorization**: Store user role required (for their assigned store)
- **Side Effects**: Updates front_image_url field, uploads new front image to storage

#### updateProductBackImage(productId: string, backImageFile: File)
- **Purpose**: Update only the back image of an existing product
- **Input**: Product ID and back image file
- **Output**: { success: boolean, message?: string, error?: any }
- **Authorization**: Store user role required (for their assigned store)
- **Side Effects**: Updates back_image_url field, uploads new back image to storage

### Enhanced Inventory Display

#### getProductsWithImages(storeId: string)
- **Purpose**: Get all products for a store with both front and back image URLs
- **Input**: Store ID
- **Output**: { success: boolean, products?: Array<{id, name, front_image_url, back_image_url, current_stock, ...}>, error?: any }
- **Authorization**: Store user role required (for their assigned store) or Admin role
- **Side Effects**: None

### Purchase Order Enhancement

#### createPOWithImageReferences(formData: FormData)
- **Purpose**: Create a purchase order with references to product images for verification
- **Input**: FormData with item details and product image references
- **Output**: { success: boolean, message?: string, error?: any }
- **Authorization**: Store user role required
- **Side Effects**: Creates purchase order and items, includes image references for verification

#### getPOsWithImageRefs(storeId: string)
- **Purpose**: Get purchase orders with product image references for verification
- **Input**: Store ID
- **Output**: { success: boolean, purchaseOrders?: Array<{id, status, items: Array<{product_name, front_image_url, back_image_url}>}>, error?: any }
- **Authorization**: Store user role required (for their assigned store) or Admin role
- **Side Effects**: None

### Image Management

#### deleteProductImage(productId: string, imageType: 'front' | 'back')
- **Purpose**: Delete either the front or back image of a product
- **Input**: Product ID and image type to delete
- **Output**: { success: boolean, message?: string, error?: any }
- **Authorization**: Store user role required (for their assigned store)
- **Side Effects**: Removes specified image from storage, updates product record

### Inventory Verification

#### verifyReceivedItemsWithImages(poId: string, verificationData: Array<{itemId: string, receivedQty: number, images: {front?: boolean, back?: boolean}}>)
- **Purpose**: Verify received items using front/back images during GRN process
- **Input**: Purchase order ID and verification data with image confirmation
- **Output**: { success: boolean, message?: string, error?: any }
- **Authorization**: Store user role required
- **Side Effects**: Updates received quantities, creates GRN record, updates product stock

## Response Format Standards

All server actions must return the standardized response format:
```typescript
{
  success: boolean;
  message?: string; // Optional success or informational message
  error?: any; // Error details if success is false
  data?: any; // Optional additional data depending on the action
}
```

## Validation Requirements

### Image Upload Validation
- File type must be one of: 'image/jpeg', 'image/png', 'image/webp'
- File size must be less than 5MB per image
- Both front and back images are optional but at least one is recommended
- Product-specific image naming to maintain relationship: {productId}_{type}.extension

### Product Data Validation
- All existing product validation rules continue to apply
- Cost and selling prices must be valid decimal numbers
- Current stock must be a non-negative integer
- SKU validation (if implemented) remains unchanged