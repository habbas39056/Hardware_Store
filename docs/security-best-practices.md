# Environment Variables and API Key Security Best Practices

## Current Environment Variables

The application currently uses these environment variables:

### Client-Side Variables (in `.env.local`):
- `NEXT_PUBLIC_SUPABASE_URL` - Public Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` - Public Supabase anon key

## Security Analysis

### Issues Identified:
1. **Hardcoded API Keys**: The Supabase anon key is exposed in the client-side code
2. **No Service Role Key**: Missing service role key for server-side operations
3. **Missing Private Keys**: No private Supabase URL or service role key in environment

## Recommended Environment Variables

### Client-Side (`.env.local`):
```
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
```

### Server-Side (for server actions and API routes):
```
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here
SUPABASE_URL=your-private-supabase-url-here  # Different from public URL if available
```

## Security Best Practices

### 1. API Key Protection
- Never expose service role keys in client-side code
- Use service role keys only on the server for administrative operations
- Keep anon keys for client-side operations that are protected by Row Level Security (RLS)

### 2. Row Level Security (RLS) Policies
- Ensure RLS is enabled on all sensitive tables
- Create proper policies to restrict access based on user roles
- For the products table, ensure store users can only access their own products

### 3. Storage Security
- Configure storage policies to restrict file access based on user roles
- Validate file types and sizes both client and server-side
- Use unique filenames to prevent conflicts and potential security issues

### 4. Server Actions Security
- Always validate user permissions in server actions
- Check that users can only modify their own data
- Implement proper authentication checks in all server actions

### 5. Image Upload Security
- Validate image files before upload
- Check file types, sizes, and dimensions
- Implement server-side validation in addition to client-side
- Use unique filenames to prevent overwrites

## Required Configuration for Dual Images Feature

### Additional Environment Variables Needed:
```
# For server-side operations
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Optional: Custom image validation settings
MAX_IMAGE_SIZE=5242880  # 5MB in bytes
ALLOWED_IMAGE_TYPES=image/jpeg,image/png,image/webp,image/gif
IMAGE_STORAGE_BUCKET=product-images
```

## Implementation Recommendations

1. **Add Service Role Key**: Add the service role key to your server environment for server actions
2. **Update Server Actions**: Ensure server actions use the service role key for database operations
3. **Verify RLS Policies**: Confirm that RLS policies properly restrict access to products based on store ownership
4. **Storage Policies**: Implement the storage policies as outlined in the storage configuration document
5. **Environment Validation**: Add validation to check that required environment variables are present

## Security Checklist for Production

- [ ] Service role key is set in production environment
- [ ] Anon key is properly restricted by RLS policies
- [ ] Storage bucket policies are configured
- [ ] Image validation is implemented on both client and server
- [ ] User permissions are properly enforced
- [ ] No sensitive keys are exposed in client-side code
- [ ] Database RLS policies are active and correct