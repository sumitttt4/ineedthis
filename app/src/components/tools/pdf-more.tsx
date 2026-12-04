"use client";

/**
 * OCR (scanned PDF or photo → searchable PDF and text) and PDF tables → Excel / CSV.
 * Same ExtraTool interface as extra-tools.tsx; everything runs on this device.
 */
import Button from "@/components/_ui/button";
import type { ExtraOptionsProps, ExtraTool } from "./extra-tools";
import type { BatchTaskResult, TaskResult } from "@/lib/types";
import { OCR_LANGS } from "@/lib/ocr";
import { placeOnDisplay } from "@/lib/pdf-place";

const baseName = (name: string) => name.replace(/\.[^.]+$/, "");
const panel = "flex flex-col gap-4 rounded-xl border border-border bg-card p-4";
const blobResult = (blob: Blob, filename: string, t: number): TaskResult => ({ data: blob, filename, mimeType: blob.type, durationMs: performance.now() - t, sizeBytes: blob.size });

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

type PdfJsPage = {
  getViewport: (o: { scale: number }) => { width: number; height: number };
  render: (o: unknown) => { promise: Promise<void> };
  getTextContent: () => Promise<{ items: Array<{ str?: string; transform?: number[]; width?: number; height?: number; hasEOL?: boolean }> }>;
};

async function openPdfJs(file: File) {
  const { loadPdfJs } = await import("@/lib/pdfjs");
  const pdfjs = await loadPdfJs();
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const doc = (await task.promise) as unknown as { numPages: number; getPage: (n: number) => Promise<PdfJsPage> };
  return { doc, close: () => void task.destroy() };
}

/* ------------------------------------------------------------------ */
/* OCR                                                                 */
/* ------------------------------------------------------------------ */

/** Text the standard PDF font can hold; other scripts go in the .txt output. */
const latinOnly = (s: string) => !/[^ -~ -ÿ–—‘’“”•…€]/.test(s);

const pdfOcr: ExtraTool = {
  accept: "application/pdf,.pdf,image/*",
  manual: true,
  defaults: { lang: "eng", output: "pdf", skipText: true },
  Options: ({ value, onChange }: ExtraOptionsProps) => (
    <div className={panel}>
      <Seg label="Language of the text" value={String(value.lang)} options={OCR_LANGS} onChange={(v) => onChange({ ...value, lang: v })} />
      <Seg
        label="Get"
        value={String(value.output)}
        options={[
          ["pdf", "Searchable PDF"],
          ["txt", "Text file"],
          ["both", "Both"],
        ]}
        onChange={(v) => onChange({ ...value, output: v })}
      />
      <label className="flex items-center gap-2 text-[13px] text-foreground">
        <input type="checkbox" checked={!!value.skipText} onChange={(e) => onChange({ ...value, skipText: e.target.checked })} className="size-4 accent-[var(--primary)]" />
        Skip PDF pages that already have text
      </label>
      <p className="text-[12px] text-muted-foreground">
        The recognition engine and language (about 4–15 MB) download the first time, then work offline. Your file isn&apos;t uploaded.
        {value.lang === "hin" && value.output !== "txt" ? " A searchable PDF can only hold Latin letters; Hindi text goes in the text file." : ""}
      </p>
    </div>
  ),
  run: async (files, o, onProgress) => {
    const t = performance.now();
    const file = files[0];
    const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
    const { createOcr } = await import("@/lib/ocr");
    const lib = await import("pdf-lib");
    onProgress({ state: "processing", percent: 2, message: "Loading the text recognition engine…" });
    const ocr = await createOcr(String(o.lang), (message, f) => onProgress({ state: "processing", percent: Math.round(2 + f * 8), message }));
    const texts: string[] = [];
    let out: import("pdf-lib").PDFDocument;
    let latinDropped = false;

    /** Invisible, selectable words laid exactly over where they appear on the page. */
    const addTextLayer = async (page: import("pdf-lib").PDFPage, words: Array<{ text: string; x0: number; y0: number; x1: number; y1: number }>, imgW: number, imgH: number) => {
      const font = await out.embedFont(lib.StandardFonts.Helvetica);
      const d = placeOnDisplay(page);
      const kx = d.width / imgW, ky = d.height / imgH;
      for (const w of words) {
        if (!latinOnly(w.text)) {
          latinDropped = true;
          continue;
        }
        const width = (w.x1 - w.x0) * kx, height = (w.y1 - w.y0) * ky;
        const unit = font.widthOfTextAtSize(w.text, 1);
        if (unit <= 0 || width <= 0) continue;
        const size = Math.max(1, Math.min(width / unit, height * 1.4));
        const p = d.at(w.x0 * kx, d.height - w.y1 * ky + height * 0.15);
        page.drawText(w.text, { x: p.x, y: p.y, size, font, opacity: 0, rotate: lib.degrees(d.rotate) });
      }
    };

    try {
      if (isPdf) {
        out = await lib.PDFDocument.load(await file.arrayBuffer());
        const { doc, close } = await openPdfJs(file);
        const c = document.createElement("canvas");
        const ctx = c.getContext("2d")!;
        let done = 0;
        for (let i = 1; i <= doc.numPages; i++) {
          const page = await doc.getPage(i);
          if (o.skipText) {
            const content = await page.getTextContent();
            const existing = content.items.map((it) => it.str ?? "").join("").trim();
            if (existing.length > 30) {
              texts.push(`--- Page ${i} ---\n${content.items.map((it) => (it.str ?? "") + (it.hasEOL ? "\n" : " ")).join("").trim()}`);
              continue;
            }
          }
          onProgress({ state: "processing", percent: Math.round(10 + (i / doc.numPages) * 85), message: `Reading page ${i} of ${doc.numPages}…` });
          const base = page.getViewport({ scale: 1 });
          // ~300 dpi on A4, capped so phones don't run out of memory.
          const viewport = page.getViewport({ scale: Math.min(4, 2400 / Math.max(base.width, base.height)) });
          c.width = Math.round(viewport.width);
          c.height = Math.round(viewport.height);
          ctx.fillStyle = "#fff";
          ctx.fillRect(0, 0, c.width, c.height);
          await page.render({ canvasContext: ctx, viewport, canvas: c }).promise;
          const r = await ocr.read(c);
          texts.push(`--- Page ${i} ---\n${r.text.trim()}`);
          await addTextLayer(out.getPage(i - 1), r.words, c.width, c.height);
          done++;
        }
        close();
        if (!done && o.skipText) onProgress({ state: "processing", percent: 96, message: "Every page already had text." });
      } else {
        onProgress({ state: "processing", percent: 20, message: "Reading the image…" });
        const bmp = await createImageBitmap(file);
        const k = Math.min(1, 3000 / Math.max(bmp.width, bmp.height));
        const c = document.createElement("canvas");
        c.width = Math.round(bmp.width * k);
        c.height = Math.round(bmp.height * k);
        c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
        bmp.close();
        const r = await ocr.read(c);
        texts.push(r.text.trim());
        out = await lib.PDFDocument.create();
        const jpg = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Encoding failed"))), "image/jpeg", 0.88));
        const img = await out.embedJpg(new Uint8Array(await jpg.arrayBuffer()));
        // Page in points at 150 dpi.
        const page = out.addPage([(c.width * 72) / 150, (c.height * 72) / 150]);
        page.drawImage(img, { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() });
        await addTextLayer(page, r.words, c.width, c.height);
      }
    } finally {
      await ocr.terminate();
    }

    const text = texts.join("\n\n").trim();
    if (!text.replace(/--- Page \d+ ---/g, "").trim()) throw new Error("No text was found. Check the language, and that the scan is sharp and the right way up.");
    const name = baseName(file.name);
    const results: TaskResult[] = [];
    if (o.output !== "txt") {
      const bytes = await out!.save();
      results.push(blobResult(new Blob([bytes as BlobPart], { type: "application/pdf" }), `${name}_searchable.pdf`, t));
    }
    if (o.output !== "pdf" || (latinDropped && o.output === "pdf")) {
      results.push(blobResult(new Blob([text], { type: "text/plain;charset=utf-8" }), `${name}_text.txt`, t));
    }
    if (results.length === 1) return results[0];
    const batch: BatchTaskResult = { files: results, totalDurationMs: performance.now() - t };
    return batch;
  },
};

/* ------------------------------------------------------------------ */
/* PDF tables → Excel / CSV                                            */
/* ------------------------------------------------------------------ */

interface Cell {
  text: string;
  x0: number;
  x1: number;
}

/** Text items → rows of cells (by baseline), cells split where the gap is wider than a space. */
function rowsOf(items: Array<{ str?: string; transform?: number[]; width?: number; height?: number }>): Cell[][] {
  const pieces = items
    .filter((it) => it.str && it.str.trim() && it.transform)
    .map((it) => ({ text: it.str!, x0: it.transform![4], x1: it.transform![4] + (it.width ?? 0), y: it.transform![5], h: Math.abs(it.height || it.transform![3]) || 10 }));
  pieces.sort((a, b) => b.y - a.y || a.x0 - b.x0);
  const rows: Array<typeof pieces> = [];
  for (const p of pieces) {
    const row = rows[rows.length - 1];
    if (row && Math.abs(row[0].y - p.y) <= Math.max(2, row[0].h * 0.45)) row.push(p);
    else rows.push([p]);
  }
  return rows.map((row) => {
    row.sort((a, b) => a.x0 - b.x0);
    const cells: Cell[] = [];
    for (const p of row) {
      const last = cells[cells.length - 1];
      const gap = last ? p.x0 - last.x1 : Infinity;
      if (last && gap < p.h * 0.6) {
        last.text += (gap > p.h * 0.15 ? " " : "") + p.text;
        last.x1 = Math.max(last.x1, p.x1);
      } else cells.push({ text: p.text, x0: p.x0, x1: p.x1 });
    }
    return cells.map((c) => ({ ...c, text: c.text.trim() }));
  });
}

/**
 * Column bands from the rows that look like table rows (2+ cells): the union of their cells'
 * spans, split at the gaps. Every cell then goes in the band its centre falls in.
 */
function toGrid(rows: Cell[][]): string[][] {
  const spans = rows
    .filter((r) => r.length > 1)
    .flat()
    .map((c) => [c.x0, c.x1] as [number, number])
    .sort((a, b) => a[0] - b[0]);
  const bands: Array<[number, number]> = [];
  for (const s of spans) {
    const last = bands[bands.length - 1];
    if (last && s[0] <= last[1] + 1) last[1] = Math.max(last[1], s[1]);
    else bands.push([...s]);
  }
  if (bands.length < 2) return rows.map((r) => [r.map((c) => c.text).join(" ")]);
  return rows.map((r) => {
    // A lone line (a title or note) starts in the first column instead of wherever its centre falls.
    if (r.length === 1) return [r[0].text, ...new Array<string>(bands.length - 1).fill("")];
    const line = new Array<string>(bands.length).fill("");
    for (const c of r) {
      const mid = (c.x0 + c.x1) / 2;
      let best = 0, dist = Infinity;
      bands.forEach(([a, b], i) => {
        const d = mid < a ? a - mid : mid > b ? mid - b : 0;
        if (d < dist) {
          dist = d;
          best = i;
        }
      });
      line[best] = line[best] ? `${line[best]} ${c.text}` : c.text;
    }
    return line;
  });
}

/** "1,234.50" → 1234.5 so spreadsheets can add it up; anything else stays text. */
function cellValue(s: string): string | number {
  const n = s.replace(/,/g, "");
  return /^-?\d+(\.\d+)?$/.test(n) && n.length < 16 ? Number(n) : s;
}

const pdfToExcel: ExtraTool = {
  accept: "application/pdf,.pdf",
  manual: true,
  defaults: { format: "xlsx", sheets: "per-page" },
  Options: ({ value, onChange }: ExtraOptionsProps) => (
    <div className={panel}>
      <Seg label="Format" value={String(value.format)} options={[["xlsx", "Excel (.xlsx)"], ["csv", "CSV"]]} onChange={(v) => onChange({ ...value, format: v })} />
      {value.format === "xlsx" && (
        <Seg label="Sheets" value={String(value.sheets)} options={[["per-page", "One sheet per page"], ["one", "All pages on one sheet"]]} onChange={(v) => onChange({ ...value, sheets: v })} />
      )}
      <p className="text-[12px] text-muted-foreground">
        Rows and columns are rebuilt from where the text sits on each page, and numbers become real numbers. Works on PDFs with
        selectable text; for scans, run OCR first.
      </p>
    </div>
  ),
  run: async (files, o, onProgress) => {
    const t = performance.now();
    const { doc, close } = await openPdfJs(files[0]);
    const pages: string[][][] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      onProgress({ state: "processing", percent: Math.round((i / doc.numPages) * 85), message: `Reading page ${i} of ${doc.numPages}…` });
      const content = await (await doc.getPage(i)).getTextContent();
      pages.push(toGrid(rowsOf(content.items)));
    }
    close();
    if (!pages.some((p) => p.length)) throw new Error("No selectable text in this PDF. If it's a scan, run OCR PDF first.");
    const name = baseName(files[0].name);
    const XLSX = await import("xlsx");
    if (o.format === "csv") {
      const ws = XLSX.utils.aoa_to_sheet(pages.flatMap((p, i) => (i ? [[], ...p] : p)));
      const csv = XLSX.utils.sheet_to_csv(ws);
      return blobResult(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }), `${name}.csv`, t);
    }
    const wb = XLSX.utils.book_new();
    const typed = (g: string[][]) => g.map((r) => r.map(cellValue));
    if (o.sheets === "one") XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(typed(pages.flatMap((p, i) => (i ? [[], ...p] : p)))), "PDF");
    else pages.forEach((p, i) => XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(typed(p.length ? p : [[""]])), `Page ${i + 1}`));
    const out = XLSX.write(wb, { bookType: "xlsx", type: "array" }) as ArrayBuffer;
    return blobResult(new Blob([out], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `${name}.xlsx`, t);
  },
};

export const PDF_MORE: Record<string, ExtraTool> = {
  "pdf-ocr": pdfOcr,
  "pdf-to-excel": pdfToExcel,
};
