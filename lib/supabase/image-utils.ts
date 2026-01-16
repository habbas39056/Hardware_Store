import { createClient } from './client';

export function getImageUrl(imagePath: string | null): string {
  if (!imagePath) {
    return '/placeholder-image.jpg';
  }

  // If it's already a full URL, return as is
  if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
    return imagePath;
  }

  // For Supabase storage, we need to generate a public URL
  // The format is typically: SUPABASE_URL/storage/v1/object/public/bucket-name/filename
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!supabaseUrl) {
      console.error('NEXT_PUBLIC_SUPABASE_URL is not defined');
      return '/placeholder-image.jpg';
    }

    // Check if the path already includes the storage path
    if (imagePath.includes('storage/v1/object')) {
      // If it already has the full storage path, just prepend the base URL
      if (imagePath.startsWith('/')) {
        return `${supabaseUrl}${imagePath}`;
      }
      return imagePath;
    }

    // If it's just a filename, assume it's in the default bucket
    // This might need adjustment based on your actual bucket structure
    if (!imagePath.startsWith('/')) {
      // Prepend with the storage path assuming default bucket
      return `${supabaseUrl}/storage/v1/object/public/products/${imagePath}`;
    }

    return `${supabaseUrl}${imagePath}`;
  } catch (error) {
    console.error('Error generating image URL:', error);
    return '/placeholder-image.jpg';
  }
}

// Alternative function using Supabase client for signed URLs (if needed for protected images)
export async function getSignedImageUrl(imagePath: string, expiresIn: number = 3600): Promise<string> {
  const supabase = createClient();

  if (!imagePath) {
    return '/placeholder-image.jpg';
  }

  try {
    const bucketName = 'products'; // Adjust based on your bucket name
    const { data, error } = await supabase.storage
      .from(bucketName)
      .createSignedUrl(imagePath, expiresIn);

    if (error) {
      console.error('Error creating signed URL:', error);
      return getImageUrl(imagePath); // Fallback to public URL
    }

    return data.signedUrl;
  } catch (error) {
    console.error('Error in getSignedImageUrl:', error);
    return getImageUrl(imagePath); // Fallback to public URL
  }
}