"use client";

/**
 * Scan to PDF: take photos of pages with the phone camera (or pick them), drag the four corners
 * onto the page to straighten it, pick a scan look, and save one PDF. Everything stays on device.
 */
import { useEffect, useRef, useState } from "react";
import { Camera, ChevronLeft, ChevronRight, Download, ImagePlus, RotateCw, Scan, Trash2, Undo2 } from "lucide-react";
import Button from "@/components/_ui/button";
import { toast } from "@/components/_ui/toaster";
import { applyFilter, detectPage, FULL_QUAD, loadPhoto, rotate, warp, type Quad, type ScanFilter } from "@/lib/scan";
import { downloadBlob } from "./pdf-pages";

interface ScanPage {
  id: string;
  src: HTMLCanvasElement;
  srcUrl: string;
  quad: Quad;
  turns: number;
  filter: ScanFilter;
  thumb?: string;
}

const FILTERS: Array<[ScanFilter, string]> = [
  ["document", "Document"],
  ["enhance", "Colour"],
  ["gray", "Grey"],
  ["original", "Original"],
];
const SIZES = [
  ["a4", "A4"],
  ["letter", "Letter"],
  ["fit", "Fit photo"],
] as const;
type Size = (typeof SIZES)[number][0];

/** Long side of the stored photo, and of each processed page. */
const SRC_PX = 2400;
const OUT_PX = 2000;

function processed(p: ScanPage, maxSide: number) {
  return applyFilter(rotate(warp(p.src, p.quad, maxSide), p.turns), p.filter);
}

let seq = 0;

/** Draggable corners over the photo. Big touch targets; the handle being dragged shows a magnifier. */
function CornerEditor({ page, onChange }: { page: ScanPage; onChange: (q: Quad) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const [dims, setDims] = useState({ w: 0, h: 0 });
  const q = page.quad;
  const aspect = page.src.width / page.src.height;

  const move = (i: number, clientX: number, clientY: number) => {
    const r = box.current!.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    const y = Math.min(1, Math.max(0, (clientY - r.top) / r.height));
    const next = q.map((p, j) => (j === i ? { x, y } : p)) as Quad;
    onChange(next);
  };

  const nudge = (i: number, dx: number, dy: number) => {
    const next = q.map((p, j) => (j === i ? { x: Math.min(1, Math.max(0, p.x + dx)), y: Math.min(1, Math.max(0, p.y + dy)) } : p)) as Quad;
    onChange(next);
  };

  const names = ["Top-left", "Top-right", "Bottom-right", "Bottom-left"];
  const pts = q.map((p) => `${p.x * 100},${p.y * 100}`).join(" ");

  return (
    <div className="mx-auto w-full" style={{ maxWidth: `min(100%, calc(62vh * ${aspect}))` }}>
      <div ref={box} className="relative w-full touch-none select-none overflow-hidden rounded-lg bg-black" style={{ aspectRatio: String(aspect) }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={page.srcUrl} alt="" className="absolute inset-0 size-full" draggable={false} />
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden="true">
          <path d={`M0,0H100V100H0Z M${pts.replace(/ /g, " L")}Z`} fill="rgba(0,0,0,0.45)" fillRule="evenodd" />
          <polygon points={pts} fill="none" stroke="var(--primary)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
        </svg>
        {q.map((p, i) => (
          <button
            key={i}
            type="button"
            aria-label={`${names[i]} corner. Use arrow keys to move.`}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              const r = box.current!.getBoundingClientRect();
              setDims({ w: r.width, h: r.height });
              setDrag(i);
            }}
            onPointerMove={(e) => drag === i && move(i, e.clientX, e.clientY)}
            onPointerUp={() => setDrag(null)}
            onPointerCancel={() => setDrag(null)}
            onKeyDown={(e) => {
              const s = e.shiftKey ? 0.02 : 0.005;
              const k: Record<string, [number, number]> = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] };
              if (k[e.key]) {
                e.preventDefault();
                nudge(i, ...k[e.key]);
              }
            }}
            className="group absolute flex size-11 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none items-center justify-center rounded-full outline-none active:cursor-grabbing"
            style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
          >
            <span
              className={`block rounded-full border-2 border-white bg-primary shadow-[0_1px_4px_rgba(0,0,0,0.5)] transition-transform duration-150 group-focus-visible:ring-2 group-focus-visible:ring-white ${drag === i ? "size-6" : "size-5"}`}
            />
          </button>
        ))}
        {drag !== null && (
          // Loupe: the finger hides the corner, so show what's under it in the opposite top corner.
          <div
            className={`pointer-events-none absolute top-2 size-24 overflow-hidden rounded-full border-2 border-white shadow-lg ${q[drag].x < 0.5 ? "right-2" : "left-2"}`}
            style={{
              backgroundImage: `url(${page.srcUrl})`,
              // 2× zoom, centred on the corner.
              backgroundSize: `${dims.w * 2}px ${dims.h * 2}px`,
              backgroundPosition: `${48 - q[drag].x * dims.w * 2}px ${48 - q[drag].y * dims.h * 2}px`,
              backgroundRepeat: "no-repeat",
            }}
          >
            <span className="absolute left-1/2 top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary ring-2 ring-white" />
          </div>
        )}
      </div>
    </div>
  );
}

export default function ScanToPdf({ initialFiles }: { initialFiles?: File[] }) {
  const [pages, setPages] = useState<ScanPage[]>([]);
  const [sel, setSel] = useState(0);
  const [view, setView] = useState<"corners" | "result">("corners");
  const [preview, setPreview] = useState<string | null>(null);
  const [size, setSize] = useState<Size>("a4");
  const [busy, setBusy] = useState<string | null>(null);
  const camera = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const current = pages[sel];

  const add = async (files: File[]) => {
    const imgs = files.filter((f) => f.type.startsWith("image/") || /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name));
    if (!imgs.length) return;
    setBusy("Loading photos…");
    const added: ScanPage[] = [];
    for (const f of imgs) {
      try {
        const src = await loadPhoto(f, SRC_PX);
        const srcUrl = URL.createObjectURL(await new Promise<Blob>((res) => src.toBlob((b) => res(b!), "image/jpeg", 0.85)));
        added.push({ id: `scan-${++seq}`, src, srcUrl, quad: detectPage(src), turns: 0, filter: "document" });
      } catch {
        toast(`${f.name} couldn't be opened. Try a JPG or PNG.`, { type: "error" });
      }
    }
    setBusy(null);
    if (!added.length) return;
    setPages((ps) => {
      setSel(ps.length);
      return [...ps, ...added];
    });
    setView("corners");
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (initialFiles?.length) void add(initialFiles);
  }, [initialFiles]);

  // Free the photo URLs when the panel closes.
  const pagesRef = useRef(pages);
  useEffect(() => {
    pagesRef.current = pages;
  }, [pages]);
  useEffect(() => () => pagesRef.current.forEach((p) => URL.revokeObjectURL(p.srcUrl)), []);

  const update = (id: string, patch: Partial<ScanPage>) => setPages((ps) => ps.map((p) => (p.id === id ? { ...p, ...patch, thumb: undefined } : p)));

  // Small processed thumbnails for the strip, and a larger preview for the "Result" view.
  useEffect(() => {
    const todo = pages.find((p) => !p.thumb);
    if (!todo) return;
    const t = setTimeout(() => {
      const c = processed(todo, 240);
      const thumb = c.toDataURL("image/jpeg", 0.7);
      setPages((ps) => ps.map((p) => (p.id === todo.id && p.quad === todo.quad && p.turns === todo.turns && p.filter === todo.filter ? { ...p, thumb } : p)));
    }, 120);
    return () => clearTimeout(t);
  }, [pages]);

  useEffect(() => {
    if (view !== "result" || !current) return;
    let live = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPreview(null);
    const t = setTimeout(() => {
      const url = processed(current, 1200).toDataURL("image/jpeg", 0.85);
      if (live) setPreview(url);
    }, 30);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [view, current]);

  const remove = (i: number) => {
    URL.revokeObjectURL(pages[i].srcUrl);
    setPages((ps) => ps.filter((_, j) => j !== i));
    setSel((s) => Math.max(0, Math.min(s, pages.length - 2)));
  };

  const shift = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= pages.length) return;
    setPages((ps) => {
      const n = [...ps];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
    setSel(j);
  };

  const save = async () => {
    setBusy("Making your PDF…");
    try {
      const lib = await import("pdf-lib");
      const doc = await lib.PDFDocument.create();
      for (let i = 0; i < pages.length; i++) {
        setBusy(`Making your PDF… page ${i + 1} of ${pages.length}`);
        // Let the label paint between pages.
        await new Promise((r) => setTimeout(r, 0));
        const c = processed(pages[i], OUT_PX);
        const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("encode"))), "image/jpeg", pages[i].filter === "document" ? 0.8 : 0.86));
        const img = await doc.embedJpg(new Uint8Array(await blob.arrayBuffer()));
        if (size === "fit") {
          // 200 dpi page size.
          const page = doc.addPage([(c.width * 72) / 200, (c.height * 72) / 200]);
          page.drawImage(img, { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() });
        } else {
          const [pw, ph] = size === "a4" ? [595.28, 841.89] : [612, 792];
          const landscape = c.width > c.height;
          const W = landscape ? ph : pw, H = landscape ? pw : ph;
          const page = doc.addPage([W, H]);
          const margin = 18;
          const k = Math.min((W - margin * 2) / c.width, (H - margin * 2) / c.height);
          const w = c.width * k, h = c.height * k;
          page.drawImage(img, { x: (W - w) / 2, y: (H - h) / 2, width: w, height: h });
        }
      }
      const bytes = await doc.save();
      const stamp = new Date().toISOString().slice(0, 10);
      downloadBlob(new Blob([bytes as BlobPart], { type: "application/pdf" }), `scan-${stamp}.pdf`);
      toast(`Saved a ${pages.length}-page PDF.`, { type: "success" });
    } catch {
      toast("The PDF couldn't be made. Try fewer or smaller photos.", { type: "error" });
    } finally {
      setBusy(null);
    }
  };

  const inputs = (
    <>
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          void add([...(e.target.files ?? [])]);
          e.target.value = "";
        }}
      />
      <input
        ref={picker}
        type="file"
        accept="image/*,.heic,.heif"
        multiple
        className="hidden"
        onChange={(e) => {
          void add([...(e.target.files ?? [])]);
          e.target.value = "";
        }}
      />
    </>
  );

  if (!pages.length) {
    return (
      <div
        className="flex flex-col items-center gap-4 rounded-xl border-2 border-dashed border-border bg-secondary/40 px-4 py-8 text-center"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void add([...e.dataTransfer.files]);
        }}
      >
        {inputs}
        <div className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Scan className="size-5" aria-hidden="true" />
        </div>
        <div className="flex flex-col gap-1">
          <p className="text-[15px] font-semibold text-foreground">Scan pages with your camera</p>
          <p className="text-[13px] text-muted-foreground">Photos stay on your device. Lay the page on a darker surface for the best edges.</p>
        </div>
        <div className="flex w-full max-w-sm flex-col gap-2 sm:flex-row">
          <Button variant="primary" size="lg" className="flex-1" onClick={() => camera.current?.click()} disabled={!!busy}>
            <Camera className="size-4" aria-hidden="true" />
            Take a photo
          </Button>
          <Button size="lg" className="flex-1" onClick={() => picker.current?.click()} disabled={!!busy}>
            <ImagePlus className="size-4" aria-hidden="true" />
            Choose photos
          </Button>
        </div>
        {busy && (
          <p className="text-[13px] text-muted-foreground" aria-live="polite">
            {busy}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {inputs}
      {/* Page strip */}
      <div className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1" role="listbox" aria-label="Pages">
        {pages.map((p, i) => (
          <button
            key={p.id}
            type="button"
            role="option"
            aria-selected={i === sel}
            aria-label={`Page ${i + 1}`}
            onClick={() => setSel(i)}
            className={`relative h-20 w-16 shrink-0 snap-start overflow-hidden rounded-md border-2 bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring/60 ${i === sel ? "border-primary" : "border-transparent"}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {p.thumb ? <img src={p.thumb} alt="" className="size-full bg-white object-contain" /> : <span className="block size-full animate-pulse bg-muted" />}
            <span className="absolute bottom-0.5 left-0.5 rounded bg-black/60 px-1 text-[10px] font-semibold tabular-nums text-white">{i + 1}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={() => camera.current?.click()}
          className="flex h-20 w-16 shrink-0 flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed border-border text-[11px] font-medium text-muted-foreground outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring/60"
        >
          <Camera className="size-4" aria-hidden="true" />
          Add
        </button>
        <button
          type="button"
          onClick={() => picker.current?.click()}
          className="flex h-20 w-16 shrink-0 flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed border-border text-[11px] font-medium text-muted-foreground outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring/60"
        >
          <ImagePlus className="size-4" aria-hidden="true" />
          Photos
        </button>
      </div>

      {current && (
        <>
          <div className="flex items-center justify-between gap-2">
            <div role="tablist" aria-label="View" className="flex gap-1 rounded-[10px] bg-muted p-0.5">
              {(
                [
                  ["corners", "Corners"],
                  ["result", "Result"],
                ] as const
              ).map(([v, l]) => (
                <button
                  key={v}
                  role="tab"
                  type="button"
                  aria-selected={view === v}
                  onClick={() => setView(v)}
                  className={`h-8 rounded-lg px-3 text-[13px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/60 ${view === v ? "bg-card text-foreground shadow-control" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {l}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1">
              <Button size="icon" variant="ghost" aria-label="Move page earlier" disabled={sel === 0} onClick={() => shift(sel, -1)}>
                <ChevronLeft className="size-4" />
              </Button>
              <Button size="icon" variant="ghost" aria-label="Move page later" disabled={sel === pages.length - 1} onClick={() => shift(sel, 1)}>
                <ChevronRight className="size-4" />
              </Button>
              <Button size="icon" variant="ghost" aria-label="Rotate page" onClick={() => update(current.id, { turns: current.turns + 1 })}>
                <RotateCw className="size-4" />
              </Button>
              <Button size="icon" variant="ghost" aria-label="Delete page" onClick={() => remove(sel)}>
                <Trash2 className="size-4" />
              </Button>
            </div>
          </div>

          {view === "corners" ? (
            <>
              <CornerEditor page={current} onChange={(quad) => update(current.id, { quad })} />
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted-foreground">
                <span>Drag the four dots onto the page&apos;s corners.</span>
                <span className="flex gap-1.5">
                  <Button size="sm" variant="ghost" onClick={() => update(current.id, { quad: detectPage(current.src) })}>
                    <Scan className="size-3.5" aria-hidden="true" />
                    Detect
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => update(current.id, { quad: FULL_QUAD })}>
                    <Undo2 className="size-3.5" aria-hidden="true" />
                    Whole photo
                  </Button>
                </span>
              </div>
            </>
          ) : (
            <div className="flex min-h-48 items-center justify-center rounded-lg bg-muted p-2">
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview} alt={`Page ${sel + 1} as it will be saved`} className="max-h-[62vh] w-auto max-w-full rounded bg-white shadow-card" />
              ) : (
                <div className="h-64 w-48 animate-pulse rounded bg-background" />
              )}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <span className="text-[12px] font-medium text-muted-foreground">Look</span>
            <div role="radiogroup" aria-label="Look" className="grid grid-cols-4 gap-1.5">
              {FILTERS.map(([f, l]) => (
                <Button key={f} role="radio" aria-checked={current.filter === f} size="md" variant={current.filter === f ? "primary" : "secondary"} onClick={() => update(current.id, { filter: f })}>
                  {l}
                </Button>
              ))}
            </div>
            {pages.length > 1 && (
              <button
                type="button"
                className="self-start text-[12px] font-medium text-primary underline-offset-2 hover:underline"
                onClick={() => setPages((ps) => ps.map((p) => (p.filter === current.filter ? p : { ...p, filter: current.filter, thumb: undefined })))}
              >
                Use this look on all pages
              </button>
            )}
          </div>
        </>
      )}

      <div className="flex flex-col gap-2 border-t border-border pt-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1.5">
          <span className="text-[12px] font-medium text-muted-foreground">Page size</span>
          <div role="radiogroup" aria-label="Page size" className="flex gap-1.5">
            {SIZES.map(([s, l]) => (
              <Button key={s} role="radio" aria-checked={size === s} size="md" variant={size === s ? "primary" : "secondary"} onClick={() => setSize(s)}>
                {l}
              </Button>
            ))}
          </div>
        </div>
        <Button variant="primary" size="lg" onClick={() => void save()} disabled={!!busy}>
          <Download className="size-4" aria-hidden="true" />
          {busy ?? `Download PDF (${pages.length} page${pages.length > 1 ? "s" : ""})`}
        </Button>
      </div>
    </div>
  );
}
