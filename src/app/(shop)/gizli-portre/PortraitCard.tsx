"use client";

import Image from "next/image";
import { useState } from "react";

const SIZES = "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw";
const SIZES_COMPACT = "(min-width: 1024px) 17vw, (min-width: 768px) 33vw, 50vw";

/** Çiçek tablosu ↔ orijinal fotoğraf (tablonun kadrajına hizalı, yüzler üst üste düşer). Masaüstünde üzerine gelince, mobilde dokununca değişir. */
export default function PortraitCard({
  slug,
  caption,
  priority = false,
  compact = false,
}: {
  slug: string;
  caption: string;
  priority?: boolean;
  /** Küçük katalog ızgarası: etiket gizli, daha küçük görsel boyutu */
  compact?: boolean;
}) {
  const sizes = compact ? SIZES_COMPACT : SIZES;
  const [showPhoto, setShowPhoto] = useState(false);

  return (
    <figure>
      <button
        type="button"
        onClick={() => setShowPhoto((v) => !v)}
        onMouseEnter={() => setShowPhoto(true)}
        onMouseLeave={() => setShowPhoto(false)}
        aria-pressed={showPhoto}
        aria-label={`${caption} — orijinal fotoğrafı ${showPhoto ? "gizle" : "göster"}`}
        className="relative block w-full aspect-square overflow-hidden rounded-2xl border border-border bg-text cursor-pointer"
      >
        <Image
          src={`/gizli-portre/${slug}__normal.jpg`}
          alt={`${caption}: gizli portreli çiçek tablosu`}
          fill
          sizes={sizes}
          priority={priority}
          className="object-cover"
        />
        <Image
          src={`/gizli-portre/${slug}__foto.jpg`}
          alt={`${caption}: tablonun yapıldığı orijinal fotoğraf`}
          fill
          sizes={sizes}
          className={`object-cover transition-opacity duration-500 ${showPhoto ? "opacity-100" : "opacity-0"}`}
        />
        {!compact && (
          <span className="absolute bottom-3 left-3 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-text">
            {showPhoto ? "Orijinal fotoğraf" : "Fotoğrafı görmek için dokun"}
          </span>
        )}
      </button>
      <figcaption
        className={`mt-2 text-text-light ${compact ? "text-xs" : "text-sm"}`}
      >
        {caption}
      </figcaption>
    </figure>
  );
}
