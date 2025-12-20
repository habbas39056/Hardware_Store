"use client"; // <--- This marks it as a Client Component

import { useState } from "react";

interface ProductImageProps {
  src: string | null;
  alt: string;
}

export default function ProductImage({ src, alt }: ProductImageProps) {
  // Use state to manage the image source so we can change it on error
  const [imgSrc, setImgSrc] = useState(src || "/placeholder-image.jpg");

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
