import { useState } from 'react';
import type { PerfumeProduct } from '../types';

interface PerfumeVisualProps {
  product: PerfumeProduct;
  className?: string;
}

export function PerfumeVisual({ product, className = '' }: PerfumeVisualProps) {
  const [imageError, setImageError] = useState(false);

  // Bespoke architectural luxury SVG presentation for the 5x10ml Discovery Set (slot 6)
  // or fallback if an image ever fails to load.
  if (!product.imageUrl || imageError) {
    return (
      <div
        className={`relative w-full h-full bg-[#EFECE7] flex flex-col items-center justify-center p-6 select-none overflow-hidden ${className}`}
      >
        <svg
          viewBox="0 0 320 220"
          className="w-full max-w-[260px] h-auto"
          role="img"
          aria-label={`${product.name} — ${product.thaiName}`}
        >
          <rect
            x="24"
            y="168"
            width="272"
            height="14"
            fill="#DFDBD3"
          />
          {[
            { x: 46, fill: '#A4713F', label: '01' },
            { x: 96, fill: '#DFC5B0', label: '02' },
            { x: 146, fill: '#E3D58E', label: '03' },
            { x: 196, fill: '#3A3532', label: '04' },
            { x: 246, fill: '#D8DDD7', label: '05' },
          ].map((vial) => (
            <g key={vial.label}>
              <rect
                x={vial.x + 8}
                y="46"
                width="14"
                height="22"
                rx="1"
                fill="#1D1C1A"
              />
              <rect
                x={vial.x}
                y="68"
                width="30"
                height="100"
                rx="2"
                fill="#FFFFFF"
                fillOpacity="0.82"
                stroke="#C9C5BC"
                strokeWidth="1"
              />
              <rect
                x={vial.x + 3}
                y="88"
                width="24"
                height="75"
                fill={vial.fill}
                fillOpacity="0.62"
              />
              <rect
                x={vial.x + 5}
                y="108"
                width="20"
                height="30"
                fill="#FAF9F6"
                stroke="#DEDAD2"
                strokeWidth="0.7"
              />
              <text
                x={vial.x + 15}
                y="126"
                textAnchor="middle"
                fill="#2C2A27"
                fontSize="8"
                fontFamily="JetBrains Mono, monospace"
              >
                {vial.label}
              </text>
            </g>
          ))}
        </svg>
        <p className="mt-2 font-mono text-[11px] tracking-[0.18em] text-[#6A6760]">
          COFFRET DÉCOUVERTE · 5 × 10 ML
        </p>
      </div>
    );
  }

  return (
    <img
      src={product.imageUrl}
      alt={`${product.name} (${product.thaiName})`}
      referrerPolicy="no-referrer"
      onError={() => setImageError(true)}
      className={`w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03] ${className}`}
    />
  );
}
