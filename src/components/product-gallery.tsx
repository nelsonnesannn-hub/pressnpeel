"use client";

// Product photo gallery: main image with a thumbnail strip underneath.
// Used by products with a `gallery` list (NFC keychains); other products
// keep the single-image layout.
import { useState } from "react";

export default function ProductGallery({
  images,
  alt,
}: {
  images: string[];
  alt: string;
}) {
  const [selected, setSelected] = useState(0);
  const current = images[selected] ?? images[0];

  return (
    <div>
      <div className="overflow-hidden rounded-2xl border-[3px] border-black bg-slate-900/40 shadow-[6px_6px_0_#FFD60A]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={current}
          alt={alt}
          className="h-full w-full object-cover"
        />
      </div>
      {images.length > 1 ? (
        <div className="mt-3 grid grid-cols-5 gap-2">
          {images.map((src, i) => (
            <button
              key={src}
              type="button"
              onClick={() => setSelected(i)}
              aria-label={`Show photo ${i + 1}`}
              aria-current={i === selected ? "true" : undefined}
              className={
                i === selected
                  ? "overflow-hidden rounded-lg border-2 border-[#FFD60A]"
                  : "overflow-hidden rounded-lg border-2 border-transparent opacity-70 transition-opacity hover:opacity-100"
              }
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src}
                alt=""
                loading="lazy"
                className="aspect-square w-full object-cover"
              />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
