// Image validation utilities for dual-image product management

interface ValidationResult {
  isValid: boolean;
  error?: string;
}

/**
 * Validates an image file for upload
 * @param file The image file to validate
 * @param maxSize Maximum file size in bytes (default: 5MB)
 * @param allowedTypes Allowed MIME types (default: common image types)
 * @returns Validation result with isValid flag and optional error message
 */
export function validateImageFile(
  file: File,
  maxSize: number = 5 * 1024 * 1024, // 5MB default
  allowedTypes: string[] = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
): ValidationResult {
  // Check if file is provided
  if (!file) {
    return {
      isValid: false,
      error: 'No file provided'
    };
  }

  // Check file size
  if (file.size > maxSize) {
    const maxSizeMB = maxSize / (1024 * 1024);
    return {
      isValid: false,
      error: `File size too large. Maximum size is ${maxSizeMB}MB`
    };
  }

  // Check file type
  if (!allowedTypes.includes(file.type)) {
    const allowedExtensions = allowedTypes.map(type => type.split('/')[1]).join(', ');
    return {
      isValid: false,
      error: `Invalid file type. Allowed types: ${allowedExtensions}`
    };
  }

  // Additional check for image dimensions if needed
  return {
    isValid: true
  };
}

/**
 * Validates both front and back image files
 * @param frontImage Front image file
 * @param backImage Back image file
 * @param maxSize Maximum file size in bytes
 * @param allowedTypes Allowed MIME types
 * @returns Object with validation results for both images
 */
export function validateDualImages(
  frontImage: File | null,
  backImage: File | null,
  maxSize: number = 5 * 1024 * 1024,
  allowedTypes: string[] = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
): { front: ValidationResult; back: ValidationResult; bothValid: boolean } {
  const frontResult = frontImage ? validateImageFile(frontImage, maxSize, allowedTypes) : { isValid: true };
  const backResult = backImage ? validateImageFile(backImage, maxSize, allowedTypes) : { isValid: true };

  return {
    front: frontResult,
    back: backResult,
    bothValid: frontResult.isValid && backResult.isValid
  };
}

/**
 * Resizes an image to specified dimensions
 * @param file The image file to resize
 * @param maxWidth Maximum width
 * @param maxHeight Maximum height
 * @returns Promise that resolves to the resized image blob
 */
export function resizeImage(file: File, maxWidth: number, maxHeight: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      reject(new Error('Could not get canvas context'));
      return;
    }

    const img = new Image();
    img.onload = () => {
      let { width, height } = img;

      // Calculate new dimensions while maintaining aspect ratio
      if (width > maxWidth) {
        height *= maxWidth / width;
        width = maxWidth;
      }

      if (height > maxHeight) {
        width *= maxHeight / height;
        height = maxHeight;
      }

      canvas.width = width;
      canvas.height = height;

      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob);
          } else {
            reject(new Error('Could not create image blob'));
          }
        },
        file.type,
        0.8 // Quality for JPEG compression
      );
    };

    img.onerror = () => {
      reject(new Error('Could not load image'));
    };

    img.src = URL.createObjectURL(file);
  });
}

/**
 * Gets image dimensions
 * @param file The image file
 * @returns Promise that resolves to width and height
 */
export function getImageDimensions(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      resolve({
        width: img.width,
        height: img.height
      });
    };
    img.onerror = () => {
      reject(new Error('Could not load image to get dimensions'));
    };
    img.src = URL.createObjectURL(file);
  });
}

/**
 * Generates a unique filename for an image
 * @param originalName Original filename
 * @param prefix Optional prefix for the filename
 * @returns Unique filename with timestamp
 */
export function generateUniqueImageName(originalName: string, prefix: string = ''): string {
  const timestamp = Date.now();
  const randomSuffix = Math.random().toString(36).substring(2, 8);
  const extension = originalName.split('.').pop() || 'jpg';

  return `${prefix ? prefix + '_' : ''}${timestamp}_${randomSuffix}.${extension}`;
}