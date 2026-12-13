"use client";

import { X, ZoomIn } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { CatalogProduct } from "@/types/catalog";
import { ProductImage } from "./product-image";

/** Gallery with hover-lens zoom (mouse) and a full-screen viewer (tap/click/keyboard). */
export function ProductGallery({ product }: { product: CatalogProduct }) {
  const [index, setIndex] = useState(0);
  const [lens, setLens] = useState<{ x: number; y: number } | null>(null);
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const images = product.images;
  const current = images[index];

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || !current) return;
    const r = e.currentTarget.getBoundingClientRect();
    setLens({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
  };

  return (
    <div className="flex flex-col gap-3">
      <div
        className="paper-card relative overflow-hidden"
        onPointerMove={onMove}
        onPointerLeave={() => setLens(null)}
      >
        {current ? (
          <button type="button" onClick={() => setOpen(true)} className="block w-full cursor-zoom-in" aria-label={`Enlarge image: ${current.alt || product.name}`}>
            <div className="relative aspect-square bg-paper-deep">
              <Image
                src={current.url}
                alt={current.alt || product.name}
                fill
                priority
                sizes="(min-width: 1024px) 40vw, 100vw"
                className="object-contain p-[8%] mix-blend-multiply transition-transform duration-200"
                style={lens ? { transform: "scale(2)", transformOrigin: `${lens.x}% ${lens.y}%` } : undefined}
              />
            </div>
            <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-card/90 px-3 py-1.5 text-xs font-semibold text-ink-soft shadow-stack">
              <ZoomIn className="size-3.5" aria-hidden /> Zoom
            </span>
          </button>
        ) : (
          <ProductImage product={product} priority sizes="(min-width: 1024px) 40vw, 100vw" />
        )}
      </div>

      {images.length > 1 && (
        <ul className="no-scrollbar flex gap-2 overflow-x-auto" aria-label="Product images">
          {images.map((img, i) => (
            <li key={img.id} className="shrink-0">
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-current={i === index}
                aria-label={`Show image ${i + 1}`}
                className="relative block size-20 overflow-hidden rounded-card border-2 border-transparent bg-paper-deep aria-[current=true]:border-forest"
              >
                <Image src={img.url} alt="" fill sizes="80px" className="object-contain p-1.5 mix-blend-multiply" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {current && (
        <dialog
          ref={dialog}
          aria-label={`${product.name} image viewer`}
          onClose={() => setOpen(false)}
          onClick={(e) => e.target === e.currentTarget && setOpen(false)}
          className="m-auto h-[min(90dvh,60rem)] w-[min(90vw,60rem)] max-w-none rounded-panel bg-card p-0 backdrop:bg-ink/70"
        >
          <div className="relative size-full">
            <Image src={current.url} alt={current.alt || product.name} fill sizes="90vw" className="object-contain p-6" />
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="absolute right-3 top-3 inline-flex size-11 items-center justify-center rounded-full bg-card shadow-stack"
              aria-label="Close image viewer"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>
        </dialog>
      )}
    </div>
  );
}
