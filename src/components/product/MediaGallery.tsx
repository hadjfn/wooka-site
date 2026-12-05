"use client";

import { useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import type { ProductImageDTO } from "@/server/dto/catalog";

/** Galerie médias PDP — miniatures cliquables, swipe natif mobile (scroll-snap). */
export function MediaGallery({ images, productName }: { images: ProductImageDTO[]; productName: string }) {
  const t = useTranslations("Product");
  const [activeIndex, setActiveIndex] = useState(0);
  const active = images[activeIndex];

  if (images.length === 0) {
    return <div className="bg-surface-alt aspect-square w-full" aria-hidden="true" />;
  }

  return (
    <div className="lg:sticky lg:top-24">
      <div className="bg-surface-alt relative aspect-square w-full overflow-hidden">
        <Image
          key={active.id}
          src={active.url}
          alt={active.alt ?? productName}
          fill
          priority
          sizes="(min-width: 1024px) 50vw, 100vw"
          className="object-cover"
        />
      </div>
      {images.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto">
          {images.map((image, index) => (
            <button
              key={image.id}
              type="button"
              onClick={() => setActiveIndex(index)}
              aria-label={t("galleryImageLabel", { index: index + 1, total: images.length })}
              aria-current={index === activeIndex}
              className={[
                "bg-surface-alt relative h-16 w-16 shrink-0 overflow-hidden border",
                index === activeIndex ? "border-primary border-2" : "border-border",
              ].join(" ")}
            >
              <Image src={image.url} alt="" fill sizes="64px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
