"use client";

/**
 * Shared pieces for the page-by-page PDF editors (PDF Editor, Sign PDF): open a PDF with pdf.js,
 * render pages, find the text on a page, and save marks back into the original file.
 */
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, UploadCloud } from "lucide-react";
import Button from "@/components/_ui/button";
import { toast } from "@/components/_ui/toaster";
import { drawShapes, type Shape } from "./annotate";
import { placeOnDisplay } from "@/lib/pdf-place";

/** Long side of the on-screen page render, in pixels. */
export const VIEW_PX = 1400;
/** Long side of the exported overlay, in pixels: sharp when printed, small as a PNG. */
const OVERLAY_PX = 2400;

export type PdfDoc = { numPages: number; getPage: (n: number) => Promise<unknown>; destroy?: () => void };

/** A run of text already on the page, in normalized page coordinates (0..1). */
export interface TextRun {
  id: string;
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Font size as a fraction of the page height. */
  size: number;
  font: string;
  weight: number;
}

export interface RenderedPage {
  canvas: HTMLCanvasElement;
  runs: TextRun[];
}

const SANS = 'Helvetica, Arial, "Liberation Sans", "Manrope Variable", sans-serif';
const SERIF = '"Times New Roman", Times, "Liberation Serif", "Libre Baskerville", serif';
const MONO = '"Courier New", Courier, "Liberation Mono", monospace';

/**
 * Canvas transform that maps "as displayed" coordinates onto the page's unrotated canvas,
 * for a page with /Rotate r (clockwise). W×H is the unrotated canvas size.
 */
export function unrotateTransform(r: number, W: number, H: number): [number, number, number, number, number, number] {
  switch (((r % 360) + 360) % 360) {
    case 90:
      return [0, -1, 1, 0, 0, H];
    case 180:
      return [-1, 0, 0, -1, W, H];
    case 270:
      return [0, 1, -1, 0, W, 0];
    default:
      return [1, 0, 0, 1, 0, 0];
  }
}

type PdfPage = {
  getViewport: (o: { scale: number }) => { width: number; height: number; scale: number; transform: number[] };
  render: (o: unknown) => { promise: Promise<void> };
  getTextContent: () => Promise<{
    items: Array<{ str?: string; transform: number[]; width: number; fontName: string }>;
    styles: Record<string, { fontFamily: string }>;
  }>;
  commonObjs: { has: (k: string) => boolean; get: (k: string) => { name?: string; bold?: boolean; black?: boolean; isSerifFont?: boolean } | undefined };
};

const mul = (m: number[], n: number[]) => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];

export async function renderPage(doc: PdfDoc, index: number): Promise<RenderedPage> {
  const page = (await doc.getPage(index + 1)) as PdfPage;
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: VIEW_PX / Math.max(base.width, base.height) });
  const c = document.createElement("canvas");
  c.width = Math.round(viewport.width);
  c.height = Math.round(viewport.height);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, c.width, c.height);
  await page.render({ canvasContext: ctx, viewport, canvas: c }).promise;

  const runs: TextRun[] = [];
  try {
    const content = await page.getTextContent();
    content.items.forEach((item, i) => {
      const text = item.str ?? "";
      if (!text.trim()) return;
      const t = mul(viewport.transform, item.transform);
      // Only horizontal text can be edited in place.
      if (Math.abs(t[1]) > 0.01 || Math.abs(t[2]) > 0.01 || t[0] <= 0) return;
      const fontPx = Math.hypot(t[2], t[3]);
      const width = item.width * viewport.scale;
      if (fontPx < 3 || width < 1) return;
      let name = "";
      let bold = false;
      try {
        const f = page.commonObjs.has(item.fontName) ? page.commonObjs.get(item.fontName) : undefined;
        name = f?.name ?? "";
        bold = !!(f?.bold || f?.black);
      } catch {
        // Font object not available: guess from the generic family.
      }
      const family = content.styles[item.fontName]?.fontFamily ?? "sans-serif";
      const serif = /times|serif|roman|georgia|garamond|cambria|book/i.test(name) && !/sans/i.test(name) ? true : family === "serif";
      const mono = /courier|mono/i.test(name) || family === "monospace";
      runs.push({
        id: `${index}:${i}`,
        text,
        x: t[4] / c.width,
        // Box from above the tallest letters to below descenders; the baseline sits 77% down it.
        y: (t[5] - fontPx * 1.0) / c.height,
        w: width / c.width,
        h: (fontPx * 1.3) / c.height,
        size: fontPx / c.height,
        font: mono ? MONO : serif ? SERIF : SANS,
        weight: bold || /bold|black|heavy|semibold|demi/i.test(name) ? 700 : 400,
      });
    });
  } catch {
    // No text layer (a scan): nothing to edit in place.
  }
  return { canvas: c, runs };
}

/** Opens a PDF and renders the current page on demand (cached per page). */
export function usePdf() {
  const [file, setFile] = useState<{ name: string; bytes: Uint8Array } | null>(null);
  const [doc, setDoc] = useState<PdfDoc | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [page, setPage] = useState<RenderedPage | null>(null);
  const cache = useRef(new Map<number, RenderedPage>());

  const open = async (f: File): Promise<boolean> => {
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const { loadPdfJs } = await import("@/lib/pdfjs");
      const pdfjs = await loadPdfJs();
      // pdf.js takes ownership of the buffer it's given, so it gets a copy.
      // fontExtraProperties keeps font names (e.g. "Arial-BoldMT"), so edited text can match bold and serif.
      const d = (await pdfjs.getDocument({ data: bytes.slice(), fontExtraProperties: true }).promise) as unknown as PdfDoc;
      doc?.destroy?.();
      cache.current.clear();
      setFile({ name: f.name, bytes });
      setDoc(d);
      setPageIndex(0);
      setPage(null);
      return true;
    } catch (e) {
      const msg = e instanceof Error && /password/i.test(e.message) ? "This PDF is password-protected. Unlock it first." : "That file couldn't be opened as a PDF.";
      toast(msg, { type: "error" });
      return false;
    }
  };

  const close = () => {
    doc?.destroy?.();
    cache.current.clear();
    setFile(null);
    setDoc(null);
    setPage(null);
  };

  useEffect(() => {
    if (!doc) return;
    let live = true;
    const hit = cache.current.get(pageIndex);
    if (hit) {
      setPage(hit);
      return;
    }
    renderPage(doc, pageIndex)
      .then((p) => {
        cache.current.set(pageIndex, p);
        if (live) setPage(p);
      })
      .catch(() => live && toast("This page couldn't be shown.", { type: "error" }));
    return () => {
      live = false;
    };
  }, [doc, pageIndex]);

  return { file, doc, pageIndex, setPageIndex, page, open, close };
}

/**
 * Draws each page's marks into a transparent PNG laid over that page. The original page content
 * (text, vectors, fonts) is left untouched underneath.
 */
export async function saveWithMarks(bytes: Uint8Array, marks: Record<number, Shape[]>): Promise<Blob> {
  const lib = await import("pdf-lib");
  const pdf = await lib.PDFDocument.load(bytes);
  const pages = pdf.getPages();
  const fonts = new Map<string, Awaited<ReturnType<typeof pdf.embedFont>>>();
  const font = async (name: string) => {
    if (!fonts.has(name)) fonts.set(name, await pdf.embedFont(name));
    return fonts.get(name)!;
  };
  for (const [key, all] of Object.entries(marks)) {
    if (!all.length) continue;
    const page = pages[Number(key)];
    if (!page) continue;
    // White-out and edited text are written as real PDF content: crisp, no image edge,
    // and the new words can be selected and searched. Anything else goes in the image layer.
    const vector: Shape[] = [];
    const shapes: Shape[] = [];
    for (const s of all) {
      if (s.kind === "whiteout" || (s.kind === "replace" && standardFontCanDraw(s.text ?? ""))) vector.push(s);
      else shapes.push(s);
    }
    await drawVector(page, vector, font, lib);
    if (!shapes.length) continue;
    const crop = page.getCropBox();
    const rot = page.getRotation().angle;
    const k = OVERLAY_PX / Math.max(crop.width, crop.height);
    const W = Math.round(crop.width * k), H = Math.round(crop.height * k);
    const sideways = ((rot % 180) + 180) % 180 === 90;
    const [dw, dh] = sideways ? [H, W] : [W, H];
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const ctx = c.getContext("2d")!;
    ctx.setTransform(...unrotateTransform(rot, W, H));
    drawShapes(ctx, shapes, dw, dh);
    const png = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Export failed"))), "image/png"));
    const img = await pdf.embedPng(new Uint8Array(await png.arrayBuffer()));
    page.drawImage(img, { x: crop.x, y: crop.y, width: crop.width, height: crop.height });
  }
  const out = await pdf.save();
  return new Blob([out as BlobPart], { type: "application/pdf" });
}

/** Characters the PDF standard fonts (WinAnsi) can draw. */
function standardFontCanDraw(text: string) {
  return !/[^\u0020-\u007e\u00a0-\u00ff\u2013\u2014\u2018\u2019\u201c\u201d\u2022\u2026\u20ac]/.test(text);
}

const rgbOf = (hex: string, lib: typeof import("pdf-lib")) =>
  lib.rgb(parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255);

async function drawVector(
  page: import("pdf-lib").PDFPage,
  shapes: Shape[],
  font: (name: string) => Promise<import("pdf-lib").PDFFont>,
  lib: typeof import("pdf-lib")
) {
  if (!shapes.length) return;
  const d = placeOnDisplay(page);
  const { StandardFonts: F, degrees } = lib;
  for (const s of shapes) {
    const bold = (s.weight ?? 400) >= 600;
    const family = /courier|mono/i.test(s.font ?? "") ? "courier" : /times|serif/i.test(s.font ?? "") && !/sans-serif/i.test(s.font ?? "") ? "times" : "helvetica";
    const name =
      family === "courier" ? (bold ? F.CourierBold : F.Courier) : family === "times" ? (bold ? F.TimesRomanBold : F.TimesRoman) : bold ? F.HelveticaBold : F.Helvetica;
    const f = s.kind === "replace" ? await font(name) : null;
    const size = (s.size ?? 0.02) * d.height;
    const text = s.text ?? "";
    // Cover rectangle on the displayed page, origin bottom-left; widened to fit the new words.
    const u = s.x * d.width;
    const top = s.y * d.height;
    const h = s.h * d.height;
    const w = Math.max(s.w * d.width, f ? f.widthOfTextAtSize(text, size) + size * 0.4 : 0);
    const a = d.at(u, d.height - top - h), b = d.at(u + w, d.height - top);
    page.drawRectangle({
      x: Math.min(a.x, b.x),
      y: Math.min(a.y, b.y),
      width: Math.abs(b.x - a.x),
      height: Math.abs(b.y - a.y),
      color: rgbOf(s.kind === "replace" ? (s.bg ?? "#ffffff") : s.color, lib),
    });
    if (f && text) {
      const p = d.at(u + size * 0.02, d.height - top - h / 1.3);
      page.drawText(text, { x: p.x, y: p.y, size, font: f, color: rgbOf(s.color, lib), rotate: degrees(d.rotate) });
    }
  }
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function PdfDropzone({ title, onFile }: { title: string; onFile: (f: File) => void }) {
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  return (
    <div
      role="button"
      tabIndex={0}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), input.current?.click())}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const f = e.dataTransfer.files?.[0];
        if (f) onFile(f);
      }}
      onClick={() => input.current?.click()}
      className={`flex cursor-pointer flex-col items-center gap-2.5 rounded-xl border-2 border-dashed p-8 text-center outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/60 ${dragging ? "border-primary bg-primary/5" : "border-border bg-secondary/40 hover:bg-secondary/70"}`}
    >
      <input
        ref={input}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = "";
        }}
      />
      <div className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
        <UploadCloud className="size-5" aria-hidden="true" />
      </div>
      <p className="text-[14px] font-semibold text-foreground">{title}</p>
      <p className="text-[12px] text-muted-foreground">Drop it here or click to choose. It stays on your device and is never uploaded.</p>
    </div>
  );
}

export function PageNav({
  index,
  count,
  marked,
  onChange,
}: {
  index: number;
  count: number;
  /** Pages that have marks get a dot in the list. */
  marked: (i: number) => boolean;
  onChange: (i: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <Button size="sm" variant="secondary" disabled={index === 0} onClick={() => onChange(index - 1)} aria-label="Previous page">
        <ChevronLeft className="size-4" aria-hidden="true" />
      </Button>
      <label className="flex items-center gap-2 text-[13px] text-muted-foreground">
        Page
        <select
          value={index}
          onChange={(e) => onChange(Number(e.target.value))}
          className="h-8 rounded-lg border border-input bg-background px-2 text-[13px] tabular-nums text-foreground"
        >
          {Array.from({ length: count }, (_, i) => (
            <option key={i} value={i}>
              {i + 1}
              {marked(i) ? " •" : ""}
            </option>
          ))}
        </select>
        of {count}
      </label>
      <Button size="sm" variant="secondary" disabled={index >= count - 1} onClick={() => onChange(index + 1)} aria-label="Next page">
        <ChevronRight className="size-4" aria-hidden="true" />
      </Button>
    </div>
  );
}
