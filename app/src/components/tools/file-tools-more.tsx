"use client";

/**
 * Rotate PDF pages, blur/redact parts of an image, and extract frames from a video.
 * Same ExtraTool interface as extra-tools.tsx; everything runs in the browser.
 */
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import Button from "@/components/_ui/button";
import type { ExtraOptionsProps, ExtraOpts, ExtraTool } from "./extra-tools";
import type { BatchTaskResult, TaskResult } from "@/lib/types";

const baseName = (name: string) => name.replace(/\.[^.]+$/, "");
const result = (blob: Blob, filename: string, t: number): TaskResult => ({
  data: blob,
  filename,
  mimeType: blob.type,
  durationMs: performance.now() - t,
  sizeBytes: blob.size,
});
const toBlob = (c: HTMLCanvasElement, type: string, q = 0.92) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Encoding failed"))), type, q));

function Seg<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: Array<[T, string]>; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[12px] font-medium text-muted-foreground">{label}</span>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
        {options.map(([v, l]) => (
          <Button key={String(v)} role="radio" aria-checked={value === v} size="xs" variant={value === v ? "primary" : "secondary"} onClick={() => onChange(v)}>
            {l}
          </Button>
        ))}
      </div>
    </div>
  );
}

const panel = "flex flex-col gap-4 rounded-xl border border-border bg-card p-4";

/* ------------------------------------------------------------------ */
/* Rotate PDF pages                                                    */
/* ------------------------------------------------------------------ */

/** "1-3, 5, 8-" → 0-based page indexes within [0, count). Null if it can't be read. */
export function parsePageRanges(input: string, count: number): number[] | null {
  const out = new Set<number>();
  for (const raw of input.split(",").map((s) => s.trim()).filter(Boolean)) {
    const m = raw.match(/^(\d*)\s*(?:-\s*(\d*))?$/);
    if (!m || (!m[1] && !m[2])) return null;
    const isRange = raw.includes("-");
    const from = m[1] ? Number(m[1]) : 1;
    const to = isRange ? (m[2] ? Number(m[2]) : count) : from;
    if (from < 1 || to < from) return null;
    for (let p = from; p <= Math.min(to, count); p++) out.add(p - 1);
  }
  return out.size ? [...out].sort((a, b) => a - b) : null;
}

const pdfRotate: ExtraTool = {
  accept: "application/pdf,.pdf",
  manual: true,
  defaults: { angle: 90, which: "all", pages: "" },
  Options: ({ value, onChange }: ExtraOptionsProps) => (
    <div className={panel}>
      <Seg label="Rotate" value={Number(value.angle)} options={[[90, "90° right"], [270, "90° left"], [180, "180°"]]} onChange={(v) => onChange({ ...value, angle: v })} />
      <Seg
        label="Pages"
        value={String(value.which)}
        options={[["all", "All pages"], ["odd", "Odd pages"], ["even", "Even pages"], ["custom", "Choose pages"]]}
        onChange={(v) => onChange({ ...value, which: v })}
      />
      {value.which === "custom" && (
        <label className="flex flex-col gap-1 text-[12px] font-medium text-muted-foreground">
          Page numbers
          <input
            value={String(value.pages)}
            onChange={(e) => onChange({ ...value, pages: e.target.value })}
            placeholder="e.g. 1-3, 5, 8-"
            className="h-9 rounded-lg border border-input bg-background px-2.5 text-[13px] text-foreground outline-none focus:ring-2 focus:ring-primary/40"
          />
        </label>
      )}
      <p className="text-[12px] text-muted-foreground">Rotation is added to each page&apos;s current rotation. Nothing is re-rendered, so text stays sharp and selectable.</p>
    </div>
  ),
  run: async (files, o) => {
    const t = performance.now();
    const f = files[0];
    const buf = await f.arrayBuffer();
    const { PDFDocument } = await import("pdf-lib");
    const count = (await PDFDocument.load(buf, { ignoreEncryption: true })).getPageCount();
    const all = Array.from({ length: count }, (_, i) => i);
    const which = String(o.which);
    const pages =
      which === "odd" ? all.filter((i) => i % 2 === 0) : which === "even" ? all.filter((i) => i % 2 === 1) : which === "custom" ? parsePageRanges(String(o.pages), count) : all;
    if (!pages || !pages.length) throw new Error(`Enter page numbers between 1 and ${count}, like 1-3, 5.`);
    const { organizePdf } = await import("@/engines/pdf/pdf-engine");
    const res = await organizePdf(buf, f.name, { rotations: pages.map((page) => ({ page, degrees: Number(o.angle) as 90 | 180 | 270 })) });
    return result(res.data as Blob, `${baseName(f.name)}_rotated.pdf`, t);
  },
};

/* ------------------------------------------------------------------ */
/* Blur / pixelate / black out parts of an image                       */
/* ------------------------------------------------------------------ */

type Box = { x: number; y: number; w: number; h: number }; // 0..1 of the image

async function decodeImage(file: File): Promise<ImageBitmap> {
  if (/\.(heic|heif)$/i.test(file.name) || /hei[cf]/i.test(file.type)) {
    const { batchConvertImages } = await import("@/engines/image/image-engine");
    const res = await batchConvertImages([file], { format: "png", quality: 1 });
    return createImageBitmap(res.files[0].data as Blob);
  }
  return createImageBitmap(file);
}

/**
 * Paints the boxes onto a copy of the image. Blur and pixelate are done by scaling the
 * region down and back up (works in every browser, unlike ctx.filter).
 */
function redact(bmp: ImageBitmap, boxes: Box[], mode: string, strength: number, maxSide = Infinity): HTMLCanvasElement {
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const W = Math.round(bmp.width * scale);
  const H = Math.round(bmp.height * scale);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(bmp, 0, 0, W, H);
  for (const b of boxes) {
    const x = Math.round(b.x * W), y = Math.round(b.y * H), w = Math.max(1, Math.round(b.w * W)), h = Math.max(1, Math.round(b.h * H));
    if (mode === "black") {
      ctx.fillStyle = "#000";
      ctx.fillRect(x, y, w, h);
      continue;
    }
    // Block size relative to the image, so the effect looks the same in preview and export.
    const block = Math.max(2, Math.round((Math.min(W, H) * strength) / 100));
    const sw = Math.max(1, Math.round(w / block)), sh = Math.max(1, Math.round(h / block));
    const small = document.createElement("canvas");
    small.width = sw;
    small.height = sh;
    const sctx = small.getContext("2d")!;
    sctx.imageSmoothingEnabled = true;
    sctx.drawImage(c, x, y, w, h, 0, 0, sw, sh);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.imageSmoothingEnabled = mode !== "pixelate";
    if (mode === "blur") ctx.imageSmoothingQuality = "high";
    ctx.drawImage(small, 0, 0, sw, sh, x, y, w, h);
    ctx.restore();
  }
  return c;
}

function RedactEditor({ files, value, onChange }: ExtraOptionsProps) {
  const file = files[0];
  const boxes = useMemo(() => (value.boxes as Box[]) ?? [], [value.boxes]);
  const [bmp, setBmp] = useState<ImageBitmap | null>(null);
  const [draft, setDraft] = useState<Box | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let live = true;
    if (file) decodeImage(file).then((b) => live && setBmp(b)).catch(() => {});
    return () => {
      live = false;
    };
  }, [file]);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el || !bmp) return;
    const out = redact(bmp, boxes, String(value.mode), Number(value.strength), 900);
    el.width = out.width;
    el.height = out.height;
    const ctx = el.getContext("2d")!;
    ctx.drawImage(out, 0, 0);
    const all = draft ? [...boxes, draft] : boxes;
    ctx.lineWidth = Math.max(1.5, out.width / 400);
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = "#4f6bff";
    for (const b of all) ctx.strokeRect(b.x * out.width, b.y * out.height, b.w * out.width, b.h * out.height);
  }, [bmp, boxes, draft, value.mode, value.strength]);

  const pos = (e: ReactPointerEvent) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
  };
  const boxFrom = (a: { x: number; y: number }, b: { x: number; y: number }): Box => ({
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(a.x - b.x),
    h: Math.abs(a.y - b.y),
  });

  if (!file) return <p className="text-[12px] text-muted-foreground">Choose an image, then drag over the parts to hide.</p>;

  return (
    <div className={panel}>
      <Seg label="Hide with" value={String(value.mode)} options={[["black", "Black box"], ["pixelate", "Pixelate"], ["blur", "Blur"]]} onChange={(v) => onChange({ ...value, mode: v })} />
      {value.mode !== "black" && (
        <Seg label="Strength" value={Number(value.strength)} options={[[2, "Light"], [4, "Medium"], [8, "Strong"]]} onChange={(v) => onChange({ ...value, strength: v })} />
      )}
      <p className="text-[12px] text-muted-foreground">
        Drag over faces, names, numbers or anything else to hide. {value.mode === "black" ? "" : "For passwords, card or ID numbers, use Black box: a light blur can sometimes be reversed."}
      </p>
      <div className="flex justify-center overflow-hidden rounded-lg border border-border bg-muted/40">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`Image preview with ${boxes.length} hidden ${boxes.length === 1 ? "area" : "areas"}. Drag to add an area.`}
          className="max-h-[60vh] max-w-full cursor-crosshair touch-none"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            start.current = pos(e);
            setDraft({ ...start.current, w: 0, h: 0 });
          }}
          onPointerMove={(e) => start.current && setDraft(boxFrom(start.current, pos(e)))}
          onPointerUp={(e) => {
            if (!start.current) return;
            const b = boxFrom(start.current, pos(e));
            start.current = null;
            setDraft(null);
            if (b.w > 0.005 && b.h > 0.005) onChange({ ...value, boxes: [...boxes, b] });
          }}
          onPointerCancel={() => {
            start.current = null;
            setDraft(null);
          }}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[12px] tabular-nums text-muted-foreground">
          {boxes.length} {boxes.length === 1 ? "area" : "areas"}
        </span>
        <Button size="xs" variant="secondary" disabled={!boxes.length} onClick={() => onChange({ ...value, boxes: boxes.slice(0, -1) })}>
          Undo
        </Button>
        <Button size="xs" variant="secondary" disabled={!boxes.length} onClick={() => onChange({ ...value, boxes: [] })}>
          Clear
        </Button>
        <Button size="xs" variant="secondary" onClick={() => onChange({ ...value, boxes: [...boxes, { x: 0, y: 0, w: 1, h: 1 }] })}>
          Whole image
        </Button>
      </div>
    </div>
  );
}

const imageRedact: ExtraTool = {
  accept: "image/*,.heic,.heif",
  manual: true,
  defaults: { mode: "black", strength: 4, boxes: [] },
  Options: RedactEditor,
  run: async (files, o: ExtraOpts) => {
    const t = performance.now();
    const boxes = (o.boxes as Box[]) ?? [];
    if (!boxes.length) throw new Error("Drag over at least one area to hide first.");
    const f = files[0];
    const c = redact(await decodeImage(f), boxes, String(o.mode), Number(o.strength));
    // PNG keeps hard edges on black boxes; JPG photos stay JPG to keep the size sensible.
    const png = /png|webp|gif/i.test(f.type) || /\.(png|webp|gif)$/i.test(f.name);
    const blob = await toBlob(c, png ? "image/png" : "image/jpeg", 0.92);
    return result(blob, `${baseName(f.name)}_redacted.${png ? "png" : "jpg"}`, t);
  },
};

/* ------------------------------------------------------------------ */
/* Extract frames from a video                                         */
/* ------------------------------------------------------------------ */

function loadVideo(file: File): Promise<{ video: HTMLVideoElement; url: string }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.onloadeddata = () => resolve({ video, url });
    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("This browser can't play that video, so frames can't be read. Try converting it to MP4 first."));
    };
    video.src = url;
  });
}

function seek(video: HTMLVideoElement, time: number): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      video.removeEventListener("seeked", done);
      resolve();
    };
    video.addEventListener("seeked", done);
    video.currentTime = time;
  });
}

/** Times (seconds) to grab: evenly spaced, or every N seconds. Capped at 300 frames. */
export function frameTimes(duration: number, mode: string, n: number): number[] {
  if (!Number.isFinite(duration) || duration <= 0) return [0];
  const out: number[] = [];
  if (mode === "every") {
    for (let t = 0; t < duration && out.length < 300; t += n) out.push(t);
  } else {
    // Centre each frame in its slice, so the first isn't a black fade-in and the last isn't the end card.
    for (let i = 0; i < n; i++) out.push(((i + 0.5) * duration) / n);
  }
  return out.map((t) => Math.min(Math.max(0, t), Math.max(0, duration - 0.05)));
}

const stamp = (s: number) => {
  const m = Math.floor(s / 60);
  const sec = s - m * 60;
  return `${String(m).padStart(2, "0")}m${sec.toFixed(2).padStart(5, "0").replace(".", "s")}`;
};

const videoFrames: ExtraTool = {
  accept: "video/*,.mkv,.mov",
  manual: true,
  defaults: { mode: "count", count: 12, every: 2, format: "jpg" },
  Options: ({ value, onChange }: ExtraOptionsProps) => (
    <div className={panel}>
      <Seg label="Frames" value={String(value.mode)} options={[["count", "A fixed number"], ["every", "One every few seconds"]]} onChange={(v) => onChange({ ...value, mode: v })} />
      {value.mode === "count" ? (
        <Seg label="How many" value={Number(value.count)} options={[[1, "1"], [6, "6"], [12, "12"], [24, "24"], [48, "48"]]} onChange={(v) => onChange({ ...value, count: v })} />
      ) : (
        <Seg label="Every" value={Number(value.every)} options={[[0.5, "0.5 s"], [1, "1 s"], [2, "2 s"], [5, "5 s"], [10, "10 s"]]} onChange={(v) => onChange({ ...value, every: v })} />
      )}
      <Seg label="Format" value={String(value.format)} options={[["jpg", "JPG"], ["png", "PNG"]]} onChange={(v) => onChange({ ...value, format: v })} />
      <p className="text-[12px] text-muted-foreground">Frames are saved at the video&apos;s full resolution, named by timestamp. Up to 300 frames.</p>
    </div>
  ),
  run: async (files, o, onProgress) => {
    const t = performance.now();
    const f = files[0];
    const { video, url } = await loadVideo(f);
    try {
      const times = frameTimes(video.duration, String(o.mode), o.mode === "every" ? Number(o.every) : Number(o.count));
      const png = o.format === "png";
      const c = document.createElement("canvas");
      c.width = video.videoWidth;
      c.height = video.videoHeight;
      if (!c.width || !c.height) throw new Error("This file has no video track.");
      const ctx = c.getContext("2d")!;
      const out: TaskResult[] = [];
      for (let i = 0; i < times.length; i++) {
        onProgress({ state: "processing", percent: Math.round((i / times.length) * 100), message: `Frame ${i + 1} of ${times.length}…` });
        await seek(video, times[i]);
        ctx.drawImage(video, 0, 0, c.width, c.height);
        const blob = await toBlob(c, png ? "image/png" : "image/jpeg", 0.92);
        out.push(result(blob, `${baseName(f.name)}_${stamp(times[i])}.${png ? "png" : "jpg"}`, t));
      }
      if (out.length === 1) return out[0];
      const batch: BatchTaskResult = { files: out, totalDurationMs: performance.now() - t };
      return batch;
    } finally {
      URL.revokeObjectURL(url);
      video.removeAttribute("src");
      video.load();
    }
  },
};

export const MORE_FILE_TOOLS: Record<string, ExtraTool> = {
  "pdf-rotate": pdfRotate,
  "image-redact": imageRedact,
  "video-frames": videoFrames,
};
