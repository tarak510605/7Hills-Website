import Image from "next/image";
import type { CatalogProduct } from "@/types/catalog";
import { ProductArt } from "./cup-art";

/**
 * Consistent image slot for photos of mixed quality: fixed square ratio,
 * shared cream backdrop, contained (never cropped awkwardly), and
 * multiply-blended so white studio backgrounds melt into the paper tone.
 * Falls back to the parametric illustration when there's no photo.
 */
export function ProductImage({
  product,
  index = 0,
  sizes = "(min-width: 1024px) 25vw, (min-width: 640px) 45vw, 90vw",
  priority = false,
  className = "",
}: {
  product: Pick<CatalogProduct, "name" | "images" | "wall_type" | "color" | "print_type" | "top_diameter_mm" | "bottom_diameter_mm" | "height_mm"> & {
    category: Pick<CatalogProduct["category"], "kind">;
  };
  index?: number;
  sizes?: string;
  priority?: boolean;
  className?: string;
}) {
  const img = product.images[index];
  return (
    <div className={`relative aspect-square overflow-hidden bg-paper-deep ${className}`}>
      {img ? (
        <Image
          src={img.url}
          alt={img.alt || product.name}
          fill
          sizes={sizes}
          priority={priority}
          className="object-contain p-[8%] mix-blend-multiply drop-shadow-[0_14px_14px_rgb(60_40_20/0.18)]"
        />
      ) : (
        <ProductArt
          className="absolute inset-0 size-full"
          title={`Illustration of ${product.name}`}
          spec={{
            kind: product.category.kind,
            wall: product.wall_type,
            color: product.color,
            print: product.print_type,
            top: product.top_diameter_mm,
            bottom: product.bottom_diameter_mm,
            height: product.height_mm,
          }}
        />
      )}
    </div>
  );
}
