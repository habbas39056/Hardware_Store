# Supabase Storage Configuration for Product Images

## Bucket Configuration

Create a storage bucket for product images with the following settings:

### Bucket Name: `product-images`

- Public: `false` (or `true` if you want direct public access)
- File size limit: `5MB` per file
- Allowed mimetypes: `image/png, image/jpeg, image/jpg, image/webp`

## Storage Policies

### For Store Users:
```sql
-- Allow store users to insert images into the product-images bucket
CREATE POLICY "Allow store users to upload product images"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'product-images'
    AND (SELECT role FROM profiles WHERE id = auth.uid()) = 'store'
  );

-- Allow store users to update their own product images
CREATE POLICY "Allow store users to update product images"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'product-images'
    AND (SELECT role FROM profiles WHERE id = auth.uid()) = 'store'
  );

-- Allow store users to delete their own product images
CREATE POLICY "Allow store users to delete product images"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'product-images'
    AND (SELECT role FROM profiles WHERE id = auth.uid()) = 'store'
  );

-- Allow all authenticated users to select/read images
CREATE POLICY "Allow authenticated users to read product images"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'product-images');
```

### For Admin Users:
```sql
-- Allow admin users full access to product images
CREATE POLICY "Allow admin users full access to product images"
  ON storage.objects FOR ALL
  TO authenticated
  USING (
    bucket_id = 'product-images'
    AND (SELECT role FROM profiles WHERE id = auth.uid()) = 'admin'
  );
```

## Required Environment Variables

Make sure the following environment variables are set in your Supabase project:

- `SUPABASE_SERVICE_ROLE_KEY` - Service role key for server-side operations
- `NEXT_PUBLIC_SUPABASE_URL` - Public Supabase URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` - Public anon key

## Image Upload Process

When uploading images from the application:

1. Generate a unique filename using the format: `products/{product_id}/{image_type}/{unique_filename}.{ext}`
   - Example: `products/123/front/abc123def456.jpg`
2. Use the Supabase storage client to upload the file
3. Store the returned URL in the appropriate column (front_image_url or back_image_url) in the products table

## Security Considerations

- Validate file types and sizes on both client and server
- Use unique filenames to prevent conflicts
- Implement proper authentication checks
- Consider using signed URLs for temporary access if needed