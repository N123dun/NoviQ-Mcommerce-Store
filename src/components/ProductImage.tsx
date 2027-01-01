import { Package } from 'lucide-react';
import { useState } from 'react';

interface ProductImageProps {
  src?: string;
  alt: string;
  className?: string;
  title?: string;
}

export function ProductImage({ src, alt, className = '', title }: ProductImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#EFEFED] text-[#64686E] p-4 text-center ${className}`}
        aria-label={alt}
      >
        <Package className="w-8 h-8 mb-2 stroke-[1.5]" />
        {title ? (
          <span className="text-xs font-medium text-[#111214]/70 line-clamp-2 max-w-[160px]">
            {title}
          </span>
        ) : null}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
}
