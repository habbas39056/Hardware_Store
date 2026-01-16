"use client"; // <--- This marks it as a Client Component

import { useState, useEffect } from "react";
import { getImageUrl } from "@/lib/supabase/image-utils";

interface ProductImageProps {
  src: string | null;
  alt: string;
}

export default function ProductImage({ src, alt }: ProductImageProps) {
  // Use state to manage the image source so we can change it on error
  const [imgSrc, setImgSrc] = useState<string>("/placeholder-image.jpg");

  useEffect(() => {
    const imageUrl = getImageUrl(src);
    setImgSrc(imageUrl);
  }, [src]);

  return (
    <img
      src={imgSrc}
      alt={alt}
      className="w-full h-full object-cover rounded border"
      onError={() => {
        // When the image fails, switch to the placeholder
        setImgSrc("/placeholder-image.jpg");
      }}
    />
  );
}
