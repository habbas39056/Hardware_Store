/**
 * Utility functions for Supabase storage operations
 * Specifically for GRN (Goods Received Note) image uploads
 */

import { createClient } from "@/lib/supabase/client";

/**
 * Uploads a GRN image to the 'grn-receipt-images' bucket in Supabase storage
 * @param imageFile - The image file to upload
 * @param grnId - The GRN ID to organize the file path
 * @param imageType - The type of image ('driver' or 'vehicle')
 * @param fileName - Optional custom file name (will generate timestamp if not provided)
 * @returns Object with success status and either public URL or error
 */
export async function uploadGRNImage(
  imageFile: File,
  grnId: string,
  imageType: 'driver' | 'vehicle',
  fileName?: string
): Promise<{ success: boolean; publicUrl?: string; error?: string }> {
  try {
    const supabase = createClient();

    // Generate a unique file name if not provided
    const fileExt = imageFile.name.split(".").pop()?.toLowerCase();
    const generatedFileName = fileName || `${Date.now()}_${Math.random().toString(36).substring(2, 8)}.${fileExt}`;
    const filePath = `grn/${grnId}/${imageType}/${generatedFileName}`;

    // Upload the file to the 'grn-receipt-images' bucket
    const { error: uploadError } = await supabase.storage
      .from("grn-receipt-images") // This bucket must be created in Supabase dashboard
      .upload(filePath, imageFile, {
        cacheControl: "3600",
        upsert: false, // Don't overwrite existing files
      });

    if (uploadError) {
      console.error("GRN image upload error:", uploadError);
      return { success: false, error: uploadError.message };
    }

    // Get the public URL for the uploaded file
    const { data: publicUrlData } = supabase.storage
      .from("grn-receipt-images")
      .getPublicUrl(filePath);

    if (!publicUrlData.publicUrl) {
      return { success: false, error: "Failed to generate public URL" };
    }

    return { success: true, publicUrl: publicUrlData.publicUrl };
  } catch (error) {
    console.error("Upload GRN image error:", error);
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
 * Deletes a GRN image from the 'grn-receipt-images' bucket in Supabase storage
 * @param imageUrl - The public URL of the image to delete
 * @returns Object with success status and optional error
 */
export async function deleteGRNImage(
  imageUrl: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = createClient();

    // Extract the file path from the public URL
    // Assuming the URL format is: https://[project-ref].supabase.co/storage/v1/object/public/grn-receipt-images/[file-path]
    const pathStart = imageUrl.indexOf("/grn-receipt-images/") + "/grn-receipt-images/".length;
    const filePath = imageUrl.substring(pathStart);

    if (!filePath) {
      return { success: false, error: "Invalid image URL format" };
    }

    const { error } = await supabase.storage
      .from("grn-receipt-images")
      .remove([filePath]);

    if (error) {
      console.error("GRN image deletion error:", error);
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (error) {
    console.error("Delete GRN image error:", error);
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
 * Validates a GRN image file before upload
 * @param file - The file to validate
 * @param maxSizeInMB - Maximum file size in MB (default: 10MB for GRN images)
 * @returns Object with validation result and optional error
 */
export function validateGRNImageFile(
  file: File,
  maxSizeInMB: number = 10
): { isValid: boolean; error?: string } {
  // Check if file is actually an image
  if (!file.type.startsWith("image/")) {
    return { isValid: false, error: "File is not an image" };
  }

  // Check file size (default 10MB limit for GRN images)
  const maxSizeInBytes = maxSizeInMB * 1024 * 1024;
  if (file.size > maxSizeInBytes) {
    return {
      isValid: false,
      error: `File size exceeds ${maxSizeInMB}MB limit`,
    };
  }

  // Check file type
  const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/heic", "image/heif"];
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