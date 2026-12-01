"use client";

/**
 * Photo Editor: brightness, contrast, saturation, warmth, filters, rotate and flip, with a live
 * preview. Adjustments are done per pixel (not ctx.filter) so they look the same in every browser.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Download, FlipHorizontal2, FlipVertical2, RotateCcw, RotateCw, UploadCloud } from "lucide-react";
import Button from "@/components/_ui/button";
import { toast } from "@/components/_ui/toaster";
import { ContinueWith } from "../continue-with";
import type { TaskResult } from "@/lib/types";

export interface Adjust {
  brightness: number; // -100..100
  contrast: number; // -100..100
  saturation: number; // -100..100
  warmth: number; // -100..100
  sepia: boolean;
}

const NEUTRAL: Adjust = { brightness: 0, contrast: 0, saturation: 0, warmth: 0, sepia: false };
const PRESETS: Array<[string, Adjust]> = [
  ["Original", NEUTRAL],
  ["Vivid", { brightness: 5, contrast: 20, saturation: 35, warmth: 0, sepia: false }],
  ["Warm", { brightness: 5, contrast: 5, saturation: 10, warmth: 30, sepia: false }],
  ["Cool", { brightness: 0, contrast: 5, saturation: 0, warmth: -30, sepia: false }],
  ["Black & white", { brightness: 0, contrast: 15, saturation: -100, warmth: 0, sepia: false }],
  ["Sepia", { brightness: 5, contrast: 0, saturation: -100, warmth: 0, sepia: true }],
  ["Fade", { brightness: 12, contrast: -25, saturation: -20, warmth: 5, sepia: false }],
];

/** Applies the adjustments to pixels in place. */
export function applyAdjust(data: Uint8ClampedArray, a: Adjust) {
  const c = a.contrast * 2.55;
  const cf = (259 * (c + 255)) / (255 * (259 - c));
  const sat = 1 + a.saturation / 100;
  const bright = a.brightness * 1.2;
  const warm = a.warmth * 0.6;
  for (let i = 0; i < data.length; i += 4) {
    let r = data[i], g = data[i + 1], b = data[i + 2];
    r += bright; g += bright; b += bright;
    r = cf * (r - 128) + 128; g = cf * (g - 128) + 128; b = cf * (b - 128) + 128;
    const gray = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    r = gray + (r - gray) * sat; g = gray + (g - gray) * sat; b = gray + (b - gray) * sat;
    r += warm; b -= warm;
    if (a.sepia) {
      const sr = 0.393 * r + 0.769 * g + 0.189 * b;
      const sg = 0.349 * r + 0.686 * g + 0.168 * b;
      const sb = 0.272 * r + 0.534 * g + 0.131 * b;
      r = sr; g = sg; b = sb;
    }
    data[i] = r; data[i + 1] = g; data[i + 2] = b; // Uint8ClampedArray clamps to 0..255
  }
}

/** Draws the bitmap rotated/flipped and adjusted, with the long side capped at `maxSide`. */
function renderPhoto(bmp: ImageBitmap, a: Adjust, rotate: number, flipH: boolean, flipV: boolean, maxSide = Infinity) {
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
  const sideways = rotate % 180 !== 0;
  const c = document.createElement("canvas");
  c.width = sideways ? h : w;
  c.height = sideways ? w : h;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate((rotate * Math.PI) / 180);
  ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
  ctx.drawImage(bmp, -w / 2, -h / 2, w, h);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const same = a.brightness === 0 && a.contrast === 0 && a.saturation === 0 && a.warmth === 0 && !a.sepia;
  if (!same) {
    const img = ctx.getImageData(0, 0, c.width, c.height);
    applyAdjust(img.data, a);
    ctx.putImageData(img, 0, 0);
  }
  return c;
}

function Slider({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="flex flex-col gap-1 text-[12px] font-medium text-muted-foreground">
      <span className="flex justify-between">
        {label}
        <span className="tabular-nums text-foreground">{value > 0 ? `+${value}` : value}</span>
      </span>
      <input type="range" min={-100} max={100} value={value} onChange={(e) => onChange(Number(e.target.value))} onDoubleClick={() => onChange(0)} className="accent-primary" />
    </label>
  );
}

export default function PhotoEditor({ initialFiles }: { initialFiles?: File[] }) {
  const [bmp, setBmp] = useState<ImageBitmap | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [adj, setAdj] = useState<Adjust>(NEUTRAL);
  const [rotate, setRotate] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<TaskResult | null>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const open = async (f: File) => {
    try {
      let src: Blob = f;
      if (/\.(heic|heif)$/i.test(f.name) || /hei[cf]/i.test(f.type)) {
        const { batchConvertImages } = await import("@/engines/image/image-engine");
        src = (await batchConvertImages([f], { format: "png", quality: 1 })).files[0].data as Blob;
      }
      setBmp(await createImageBitmap(src));
      setFile(f);
      setAdj(NEUTRAL);
      setRotate(0);
      setFlipH(false);
      setFlipV(false);
      setResult(null);
    } catch {
      toast("That file isn't an image this browser can open.", { type: "error" });
    }
  };
  const first = initialFiles?.[0];
  useEffect(() => {
    // One-time load of a file handed over by another tool; `open` only touches setters.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (first) void open(first);
  }, [first]);

  // Live preview at screen size; the export re-renders at full resolution.
  useEffect(() => {
    if (!bmp) return;
    const id = requestAnimationFrame(() => {
      const out = renderPhoto(bmp, adj, rotate, flipH, flipV, 1000);
      const el = previewRef.current;
      if (!el) return;
      el.width = out.width;
      el.height = out.height;
      el.getContext("2d")!.drawImage(out, 0, 0);
    });
    return () => cancelAnimationFrame(id);
  }, [bmp, adj, rotate, flipH, flipV]);

  const presetName = useMemo(() => PRESETS.find(([, p]) => JSON.stringify(p) === JSON.stringify(adj))?.[0], [adj]);
  const set = (patch: Partial<Adjust>) => {
    setAdj({ ...adj, ...patch });
    setResult(null);
  };

  const save = async () => {
    if (!bmp || !file) return;
    setBusy(true);
    try {
      // Let the "Saving…" state paint before the full-resolution pass.
      await new Promise((r) => setTimeout(r, 30));
      const c = renderPhoto(bmp, adj, rotate, flipH, flipV);
      const png = /png|webp|gif/i.test(file.type) || /\.(png|webp|gif)$/i.test(file.name);
      const type = png ? "image/png" : "image/jpeg";
      const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Export failed"))), type, 0.92));
      const name = `${file.name.replace(/\.[^.]+$/, "")}_edited.${png ? "png" : "jpg"}`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setResult({ data: blob, filename: name, mimeType: type, durationMs: 0, sizeBytes: blob.size });
    } finally {
      setBusy(false);
    }
  };

  if (!bmp || !file) {
    return (
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const f = e.dataTransfer.files?.[0];
          if (f) void open(f);
        }}
        onClick={() => input.current?.click()}
        className="flex cursor-pointer flex-col items-center gap-2.5 rounded-xl border-2 border-dashed border-border bg-secondary/40 p-8 text-center transition-colors hover:bg-secondary/70"
      >
        <input ref={input} type="file" accept="image/*,.heic,.heif" className="hidden" onChange={(e) => e.target.files?.[0] && void open(e.target.files[0])} />
        <div className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
          <UploadCloud className="size-5" aria-hidden="true" />
        </div>
        <p className="text-[14px] font-semibold text-foreground">Open a photo to edit</p>
        <p className="text-[12px] text-muted-foreground">JPG, PNG, WebP or HEIC. Edited on your device, never uploaded.</p>
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_16rem]">
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex max-h-[70vh] items-center justify-center overflow-hidden rounded-xl border border-border bg-muted/40 p-2">
          <canvas ref={previewRef} role="img" aria-label={`Preview of ${file.name}${presetName ? `, ${presetName}` : ""}`} className="max-h-[66vh] max-w-full object-contain" />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted-foreground">
          <span className="tabular-nums">
            {file.name} · {rotate % 180 ? bmp.height : bmp.width} × {rotate % 180 ? bmp.width : bmp.height} px
          </span>
          <button type="button" onClick={() => setBmp(null)} className="underline underline-offset-4 hover:text-foreground">
            Open a different photo
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4">
        <div className="flex flex-col gap-1.5">
          <span className="text-[12px] font-medium text-muted-foreground">Filters</span>
          <div role="radiogroup" aria-label="Filters" className="flex flex-wrap gap-1.5">
            {PRESETS.map(([n, p]) => (
              <Button key={n} role="radio" aria-checked={presetName === n} size="xs" variant={presetName === n ? "primary" : "secondary"} onClick={() => set(p)}>
                {n}
              </Button>
            ))}
          </div>
        </div>
        <Slider label="Brightness" value={adj.brightness} onChange={(v) => set({ brightness: v })} />
        <Slider label="Contrast" value={adj.contrast} onChange={(v) => set({ contrast: v })} />
        <Slider label="Saturation" value={adj.saturation} onChange={(v) => set({ saturation: v })} />
        <Slider label="Warmth" value={adj.warmth} onChange={(v) => set({ warmth: v })} />
        <div className="flex flex-col gap-1.5">
          <span className="text-[12px] font-medium text-muted-foreground">Rotate and flip</span>
          <div className="flex flex-wrap gap-1.5">
            <Button size="icon-sm" variant="secondary" aria-label="Rotate left" title="Rotate left" onClick={() => { setRotate((rotate + 270) % 360); setResult(null); }}>
              <RotateCcw className="size-4" />
            </Button>
            <Button size="icon-sm" variant="secondary" aria-label="Rotate right" title="Rotate right" onClick={() => { setRotate((rotate + 90) % 360); setResult(null); }}>
              <RotateCw className="size-4" />
            </Button>
            <Button size="icon-sm" variant={flipH ? "primary" : "secondary"} aria-pressed={flipH} aria-label="Flip horizontally" title="Flip horizontally" onClick={() => { setFlipH(!flipH); setResult(null); }}>
              <FlipHorizontal2 className="size-4" />
            </Button>
            <Button size="icon-sm" variant={flipV ? "primary" : "secondary"} aria-pressed={flipV} aria-label="Flip vertically" title="Flip vertically" onClick={() => { setFlipV(!flipV); setResult(null); }}>
              <FlipVertical2 className="size-4" />
            </Button>
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground">Double-click a slider to reset it.</p>
        <Button variant="primary" size="md" disabled={busy} onClick={save}>
          <Download className="size-4" aria-hidden="true" />
          {busy ? "Saving…" : "Save photo"}
        </Button>
      </div>
      {result && (
        <div className="md:col-span-2">
          <ContinueWith result={result} fromTool="photo-editor" />
        </div>
      )}
    </div>
  );
}
