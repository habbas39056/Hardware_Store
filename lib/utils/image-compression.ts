/**
 * Compresses an image file to a specified maximum size and dimensions.
 * Handles HEIC conversion automatically.
 * 
 * @param file - The original file
 * @param maxSizeMB - Maximum file size in MB (default 2MB)
 * @param maxWidth - Maximum width in pixels (default 1920)
 * @returns Promise<File> - The processed JPEG file (or original if processing fails)
 */
export async function processImageForUpload(
    file: File,
    maxSizeMB: number = 0.05, // target ~50KB
    maxWidth: number = 800 // Reduced resolution to meet size target
): Promise<File> {
    const MAX_SIZE_BYTES = maxSizeMB * 1024 * 1024;

    try {
        let processedFile = file;

        // 1. HEIC Conversion
        if (
            file.type === "image/heic" ||
            file.type === "image/heif" ||
            file.name.toLowerCase().endsWith(".heic")
        ) {
            try {
                // Dynamic import to avoid SSR issues
                const heic2any = (await import("heic2any")).default;

                const convertedBlob = await heic2any({
                    blob: file,
                    toType: "image/jpeg",
                    quality: 0.6 // Lower starting quality for HEIC
                });

                const blob = Array.isArray(convertedBlob) ? convertedBlob[0] : convertedBlob;
                processedFile = new File([blob], file.name.replace(/\.[^/.]+$/, ".jpg"), {
                    type: "image/jpeg",
                    lastModified: Date.now()
                });
            } catch (error) {
                console.error("HEIC conversion failed:", error);
                // Continue with original file if HEIC conversion fails (it will likely fail later but worth a try or just throw)
                throw new Error("HEIC conversion failed");
            }
        }

        // 2. Compression / Resizing via Canvas (Standardize to JPEG)
        return await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(processedFile);

            reader.onload = (event) => {
                const img = new Image();
                img.src = event.target?.result as string;

                img.onload = () => {
                    let width = img.width;
                    let height = img.height;

                    // Resize if too wide
                    if (width > maxWidth) {
                        height = Math.round((height * maxWidth) / width);
                        width = maxWidth;
                    }

                    const canvas = document.createElement("canvas");
                    canvas.width = width;
                    canvas.height = height;

                    const ctx = canvas.getContext("2d");
                    if (!ctx) {
                        reject(new Error("Canvas context unavailable"));
                        return;
                    }

                    ctx.fillStyle = "#fff"; // Ensure white background for transparency (PNG->JPG)
                    ctx.fillRect(0, 0, width, height);
                    ctx.drawImage(img, 0, 0, width, height);

                    // Iterative compression to hit target size
                    let quality = 0.8;
                    const tryCompression = () => {
                        canvas.toBlob(
                            (blob) => {
                                if (!blob) {
                                    reject(new Error("Canvas to Blob failed"));
                                    return;
                                }

                                if (blob.size <= MAX_SIZE_BYTES || quality <= 0.1) {
                                    const finalFile = new File(
                                        [blob],
                                        processedFile.name.replace(/\.[^/.]+$/, ".jpg"),
                                        { type: "image/jpeg", lastModified: Date.now() }
                                    );
                                    resolve(finalFile);
                                } else {
                                    quality -= 0.1;
                                    tryCompression();
                                }
                            },
                            "image/jpeg",
                            quality
                        );
                    };

                    tryCompression();
                };

                img.onerror = (err) => reject(new Error("Image load failed"));
            };

            reader.onerror = (err) => reject(new Error("File read failed"));
        });

    } catch (error) {
        console.error("Image processing failed, falling back to original:", error);
        // Fallback: Return original file if anything goes wrong
        // This ensures the user can at least TRY to upload even if compression fails
        return file;
    }
}
