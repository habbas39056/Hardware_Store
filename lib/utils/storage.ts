/**
 * Utility functions for Supabase storage operations
 * Specifically for product image uploads
 */

import { createClient } from "@/lib/supabase/client";

/**
 * Uploads an image to the 'products' bucket in Supabase storage
 * @param imageFile - The image file to upload
 * @param storeId - The store ID to organize the file path
 * @param fileName - Optional custom file name (will generate timestamp if not provided)
 * @returns Object with success status and either public URL or error
 */
export async function uploadProductImage(
  imageFile: File,
  storeId: string,
  fileName?: string
): Promise<{ success: boolean; publicUrl?: string; error?: string }> {
  try {
    // ⚠️ FIXED: Removed 'await' because the browser client is synchronous
    const supabase = createClient();

    // Generate a unique file name if not provided
    const fileExt = imageFile.name.split(".").pop()?.toLowerCase();
    const generatedFileName = fileName || `${Date.now()}.${fileExt}`;
    const filePath = `${storeId}/${generatedFileName}`;

    // Upload the file to the 'products' bucket
    const { error: uploadError } = await supabase.storage
      .from("products") // This bucket must be created in Supabase dashboard
      .upload(filePath, imageFile, {
        cacheControl: "3600",
        upsert: false, // Don't overwrite existing files
      });

    if (uploadError) {
      console.error("Image upload error:", uploadError);
      return { success: false, error: uploadError.message };
    }

    // Get the public URL for the uploaded file
    // Note: getPublicUrl is synchronous, but we can treat it as part of the flow
    const { data: publicUrlData } = supabase.storage
      .from("products")
      .getPublicUrl(filePath);

    // Public URL generation usually doesn't throw an error object like upload does,
    // but we check if the URL exists
    if (!publicUrlData.publicUrl) {
      return { success: false, error: "Failed to generate public URL" };
    }

    return { success: true, publicUrl: publicUrlData.publicUrl };
  } catch (error) {
    console.error("Upload product image error:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Unknown error occurred during image upload",
    };
  }
}

/**
 * Deletes an image from the 'products' bucket in Supabase storage
 * @param imageUrl - The public URL of the image to delete
 * @returns Object with success status and optional error
 */
export async function deleteProductImage(
  imageUrl: string
): Promise<{ success: boolean; error?: string }> {
  try {
    // ⚠️ FIXED: Removed 'await' here as well
    const supabase = createClient();

    // Extract the file path from the public URL
    // Assuming the URL format is: https://[project-ref].supabase.co/storage/v1/object/public/products/[file-path]
    const pathStart = imageUrl.indexOf("/products/") + "/products/".length;
    const filePath = imageUrl.substring(pathStart);

    if (!filePath) {
      return { success: false, error: "Invalid image URL format" };
    }

    const { error } = await supabase.storage
      .from("products")
      .remove([filePath]);

    if (error) {
      console.error("Image deletion error:", error);
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (error) {
    console.error("Delete product image error:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Unknown error occurred during image deletion",
    };
  }
}

/**
 * Validates an image file before upload
 * @param file - The file to validate
 * @param maxSizeInMB - Maximum file size in MB (default: 5MB)
 * @returns Object with validation result and optional error
 */
export function validateImageFile(
  file: File,
  maxSizeInMB: number = 5
): { isValid: boolean; error?: string } {
  // Check if file is actually an image
  if (!file.type.startsWith("image/")) {
    return { isValid: false, error: "File is not an image" };
  }

  // Check file size (default 5MB limit)
  const maxSizeInBytes = maxSizeInMB * 1024 * 1024;
  if (file.size > maxSizeInBytes) {
    return {
      isValid: false,
      error: `File size exceeds ${maxSizeInMB}MB limit`,
    };
  }

  // Check file type
  const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
  if (!allowedTypes.includes(file.type)) {
    return {
      isValid: false,
      error: `Unsupported image type. Allowed types: ${allowedTypes.join(
        ", "
      )}`,
    };
  }

  return { isValid: true };
}
