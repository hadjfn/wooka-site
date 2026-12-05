import Image from "next/image";
import localFont from "next/font/local";
import { COLLECTOR_JERSEY_ASSET_PATH } from "@/lib/collector-jersey";
const flockFont = localFont({
  src: "../../fonts/BarcaByRoca.ttf",
  display: "swap",
  weight: "400",
});
export function JerseyBack({
  name = "",
  number = "",
  alt,
  priority = false,
}: {
  name?: string;
  number?: string;
  alt: string;
  priority?: boolean;
}) {
  // Match the Shopify WOOKA 29 reference; fit long names inside the back print area.
  // SVG units keep the print proportional in the product, cart and order views.
  const nameSize = Math.min(105, 460 / Math.max(name.length * 0.72, 1));
  return (
    <div className="relative aspect-square overflow-hidden bg-[#200d0d]">
      <Image
        src={`${COLLECTOR_JERSEY_ASSET_PATH}/custom-back.png`}
        alt={alt}
        fill
        sizes={priority ? "(min-width:1024px) 50vw, 100vw" : "280px"}
        className="object-contain"
        priority={priority}
      />
      <svg
        className={`pointer-events-none absolute inset-0 h-full w-full ${flockFont.className}`}
        viewBox="0 0 1080 1080"
        aria-hidden="true"
        fill="#fff"
        style={{ fontFamily: flockFont.style.fontFamily, fontWeight: 400 }}
      >
        <text x="560" y="285" textAnchor="middle" fontSize={nameSize}>
          {name}
        </text>
        <text x="560" y="600" textAnchor="middle" fontSize="330">
          {number}
        </text>
      </svg>
    </div>
  );
}
