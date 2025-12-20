'use client';

import { useState } from 'react';
import { X, RotateCcw } from 'lucide-react';

interface ImageGalleryProps {
  imageUrl?: string | null;
  productName: string;
  onClose: () => void;
}

export default function ImageGallery({ imageUrl, productName, onClose }: ImageGalleryProps) {
  const [rotation, setRotation] = useState(0);

  const hasImage = !!imageUrl;

  const rotateImage = () => {
    setRotation((prev) => (prev + 90) % 360);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex justify-between items-center p-4 border-b">
          <h2 className="text-xl font-semibold">{productName} Image</h2>
          <div className="flex items-center space-x-2">
            <button
              onClick={rotateImage}
              className="p-2 rounded-full hover:bg-gray-100"
              title="Rotate image"
            >
              <RotateCcw size={18} />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-full hover:bg-gray-100"
              title="Close gallery"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Image Display */}
        <div className="flex-1 flex items-center justify-center p-4 overflow-auto">
          <div className="w-full flex flex-col items-center">
            {hasImage ? (
              <div className="w-full max-w-4xl">
                <div className="relative w-full h-64 md:h-96 bg-gray-100 rounded-lg overflow-hidden flex items-center justify-center">
                  <img
                    src={imageUrl!}
                    alt={`${productName} - Product Image`}
                    className="max-h-full max-w-full object-contain"
                    style={{ transform: `rotate(${rotation}deg)` }}
                    onError={(e) => {
                      const target = e.target as HTMLImageElement;
                      target.src = '/placeholder-image.jpg';
                    }}
                  />
                </div>
              </div>
            ) : (
              <div className="w-full text-center py-20 text-gray-500">
                No image available for this product
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}