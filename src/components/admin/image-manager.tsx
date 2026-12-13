"use client";

import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, ImagePlus, Loader2, Trash2 } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { controlClass } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { PRODUCT_IMAGE_BUCKET, publicImageUrl } from "@/lib/env";
import { browserClient } from "@/lib/supabase/browser";

export interface EditorImage {
  id: string;
  path: string;
  alt: string;
  width: number | null;
  height: number | null;
}

const ACCEPT = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "image/avif"];
const MAX_INPUT = 25 * 1024 * 1024;

/** Shrinks photos in the browser before upload: max 1800 px, WebP, ≈ 500 KB. */
async function compress(file: File): Promise<{ blob: Blob; width: number; height: number }> {
  const { default: imageCompression } = await import("browser-image-compression");
  const blob = await imageCompression(file, {
    maxWidthOrHeight: 1800,
    maxSizeMB: 0.5,
    fileType: "image/webp",
    initialQuality: 0.82,
    useWebWorker: true,
  });
  const bmp = await createImageBitmap(blob);
  const dims = { width: bmp.width, height: bmp.height };
  bmp.close();
  return { blob, ...dims };
}

function Tile({ img, index, onAlt, onRemove }: { img: EditorImage; index: number; onAlt: (alt: string) => void; onRemove: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: img.id });
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={`rounded-card border border-line bg-paper p-2 ${isDragging ? "z-10 shadow-lift" : ""}`}>
      <div className="relative aspect-square overflow-hidden rounded-card bg-paper-deep">
        {/* eslint-disable-next-line @next/next/no-img-element -- admin preview of an uploaded image */}
        <img src={publicImageUrl(img.path)} alt="" className="size-full object-contain mix-blend-multiply" />
        {index === 0 && <span className="absolute left-2 top-2 rounded-control bg-forest px-2 py-0.5 text-xs font-bold text-paper">Main</span>}
        <button
          type="button"
          className="absolute right-2 top-2 inline-flex size-9 cursor-grab touch-none items-center justify-center rounded-full bg-card/90 shadow-stack"
          aria-label={`Drag to reorder image ${index + 1}`}
          {...attributes}
          {...listeners}
        >
          <GripVertical className="size-4" aria-hidden />
        </button>
        <button
          type="button"
          onClick={onRemove}
          className="absolute bottom-2 right-2 inline-flex size-9 items-center justify-center rounded-full bg-card/90 text-danger shadow-stack"
          aria-label={`Remove image ${index + 1}`}
        >
          <Trash2 className="size-4" aria-hidden />
        </button>
      </div>
      <label htmlFor={`alt-${img.id}`} className="mt-2 block text-xs font-semibold text-ink-muted">
        Describe this photo (for blind visitors &amp; Google)
      </label>
      <input id={`alt-${img.id}`} value={img.alt} maxLength={200} onChange={(e) => onAlt(e.target.value)} className={`${controlClass} mt-1 py-1.5 text-sm`} />
    </li>
  );
}

export function ImageManager({ productId, value, onChange, defaultAlt }: { productId: string; value: EditorImage[]; onChange: (v: EditorImage[]) => void; defaultAlt: string }) {
  const [uploading, setUploading] = useState(0);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  // Uploads finish one by one; always append to the newest list, not a stale copy.
  const latest = useRef(value);
  useEffect(() => {
    latest.current = value;
  }, [value]);
  // A fixed id keeps dnd-kit's accessibility ids the same on the server and in the browser (no hydration mismatch).
  const dndId = useId();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  const upload = async (files: FileList | File[]) => {
    const list = [...files].slice(0, Math.max(0, 12 - latest.current.length));
    if (!list.length) return toast("You can add up to 12 images per product.", { tone: "info" });
    setUploading((n) => n + list.length);
    for (const file of list) {
      try {
        if (!ACCEPT.includes(file.type) && !/\.(jpe?g|png|webp|heic|heif|avif)$/i.test(file.name)) throw new Error(`${file.name}: please use JPG, PNG or WEBP photos.`);
        if (file.size > MAX_INPUT) throw new Error(`${file.name} is larger than 25 MB.`);
        const { blob, width, height } = await compress(file);
        const id = crypto.randomUUID();
        const path = `${productId}/${id}.webp`;
        const { error } = await browserClient().storage.from(PRODUCT_IMAGE_BUCKET).upload(path, blob, { contentType: "image/webp", cacheControl: "31536000", upsert: false });
        if (error) throw new Error(`Upload failed for ${file.name}. Please try again.`);
        latest.current = [...latest.current, { id, path, alt: defaultAlt, width, height }];
        onChange(latest.current);
      } catch (e) {
        toast(e instanceof Error ? e.message : "Upload failed.", { tone: "error" });
      } finally {
        setUploading((n) => n - 1);
      }
    }
  };

  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const from = value.findIndex((i) => i.id === e.active.id);
    const to = value.findIndex((i) => i.id === e.over?.id);
    onChange(arrayMove(value, from, to));
  };

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          if (e.dataTransfer.files.length) void upload(e.dataTransfer.files);
        }}
        className={`flex flex-col items-center gap-2 rounded-card border-2 border-dashed px-4 py-8 text-center transition-colors ${drag ? "border-forest bg-paper-deep" : "border-control/50"}`}
      >
        {uploading > 0 ? <Loader2 className="size-7 animate-spin text-forest" aria-hidden /> : <ImagePlus className="size-7 text-kraft-deep" aria-hidden />}
        <p className="text-sm text-ink-soft" aria-live="polite">
          {uploading > 0 ? `Uploading ${uploading} photo${uploading > 1 ? "s" : ""}…` : "Drag photos here, or"}
        </p>
        <button type="button" onClick={() => input.current?.click()} className="rounded-control bg-forest px-4 py-2 text-sm font-semibold text-paper">
          Choose photos
        </button>
        <input ref={input} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => e.target.files && void upload(e.target.files).then(() => (e.target.value = ""))} />
        <p className="text-xs text-ink-muted">Photos are resized and compressed automatically. The first photo is the main one; drag to reorder.</p>
      </div>
      {value.length > 0 && (
        <DndContext id={dndId} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={value.map((i) => i.id)} strategy={rectSortingStrategy}>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {value.map((img, i) => (
                <Tile
                  key={img.id}
                  img={img}
                  index={i}
                  onAlt={(alt) => onChange(value.map((x) => (x.id === img.id ? { ...x, alt } : x)))}
                  onRemove={() => onChange(value.filter((x) => x.id !== img.id))}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}
    </div>
  );
}
