# Supabase Storage Configuration for GRN Images

## Bucket Configuration

Create a storage bucket for GRN (Goods Received Note) images with the following settings:

### Bucket Name: `grn-receipt-images`

- Public: `false` (to maintain security and control access)
- File size limit: `10MB` per file (allowing higher resolution images for receipts)
- Allowed mimetypes: `image/png, image/jpeg, image/jpg, image/webp`

## Storage Policies

### For Store Users:
```sql
-- Allow store users to insert images into the grn-receipt-images bucket
CREATE POLICY "Allow store users to upload GRN receipt images"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'grn-receipt-images'
    AND (
      -- Check if user is a store user associated with the store making the GRN
      EXISTS (
        SELECT 1 FROM profiles
        WHERE profiles.id = auth.uid()
        AND profiles.role = 'store_user'
        AND profiles.store_id IN (
          -- Check if this image is for a GRN from their store
          SELECT grns.store_id FROM grns
          WHERE grns.id::text = (storage.filename(name))::uuid
          -- This assumes the filename pattern includes the GRN ID
        )
      )
    )
  );

-- Allow store users to select/read GRN receipt images from their store
CREATE POLICY "Allow store users to read GRN receipt images"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'grn-receipt-images'
    AND (
      EXISTS (
        SELECT 1 FROM profiles
        WHERE profiles.id = auth.uid()
        AND profiles.role = 'store_user'
        AND profiles.store_id IN (
          -- Match images to GRNs from their store
          SELECT g.store_id
          FROM grns g
          JOIN grn_images gi ON g.id = gi.grn_id
          WHERE gi.image_url LIKE '%' || storage.filename(name) || '%'
        )
      )
    )
  );
```

### For Admin Users:
```sql
-- Allow admin users full access to GRN receipt images
CREATE POLICY "Allow admin users full access to GRN receipt images"
  ON storage.objects FOR ALL
  TO authenticated
  USING (
    bucket_id = 'grn-receipt-images'
    AND EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  );
```

## Required Environment Variables

Make sure the following environment variables are set in your Supabase project:

- `SUPABASE_SERVICE_ROLE_KEY` - Service role key for server-side operations
- `NEXT_PUBLIC_SUPABASE_URL` - Public Supabase URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` - Public anon key

## Image Upload Process

When uploading GRN images from the application:

1. Generate a unique filename using the format: `grn/{grn_id}/{image_type}/{unique_filename}.{ext}`
   - Example: `grn/abc123-def456/driver/photo_20231201.jpg`
   - `{image_type}` should be either `driver` or `vehicle`
2. Use the Supabase storage client to upload the file
3. Store the returned URL in the `grn_images` table with the appropriate `image_type` ('driver' or 'vehicle')

## Security Considerations

- Validate file types and sizes on both client and server
- Use unique filenames to prevent conflicts
- Implement proper authentication checks
- Only authenticated users can access images based on their role and store association
- Consider using signed URLs for temporary access if needed