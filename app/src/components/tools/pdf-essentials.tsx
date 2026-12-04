"use client";

/**
 * Everyday PDF jobs: page numbers with headers and footers, delete or extract pages, crop and
 * resize, dark mode / grayscale / sepia, metadata and hidden-data check, and repair.
 * Same ExtraTool interface as extra-tools.tsx; everything runs in the browser with pdf-lib
 * (qpdf for repair). Page content is kept as vectors, so text stays sharp and selectable.
 */
import { useEffect, useState } from "react";
import type { PDFDocument } from "pdf-lib";
import Button from "@/components/_ui/button";
import type { ExtraOptionsProps, ExtraTool } from "./extra-tools";
import { parsePageRanges } from "./file-tools-more";
import type { TaskResult } from "@/lib/types";
import { placeOnDisplay } from "@/lib/pdf-place";

const baseName = (name: string) => name.replace(/\.pdf$/i, "");
const panel = "flex flex-col gap-4 rounded-xl border border-border bg-card p-4";
const field = "h-9 rounded-lg border border-input bg-background px-2.5 text-[13px] text-foreground outline-none focus:ring-2 focus:ring-primary/40";
const MM = 72 / 25.4;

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

function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-[12px] font-medium text-muted-foreground">
      {label}
      {children}
      {hint && <span className="font-normal">{hint}</span>}
    </label>
  );
}

async function loadPdf(file: File): Promise<PDFDocument> {
  const { PDFDocument } = await import("pdf-lib");
  try {
    return await PDFDocument.load(await file.arrayBuffer());
  } catch (e) {
    if (e instanceof Error && /encrypt/i.test(e.message)) throw new Error("This PDF is password-protected. Unlock it first.");
    throw new Error("That file couldn't be read as a PDF. Try Repair PDF first.");
  }
}

async function pdfResult(pdf: PDFDocument, filename: string, t: number): Promise<TaskResult> {
  const bytes = await pdf.save();
  const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
  return { data: blob, filename, mimeType: "application/pdf", durationMs: performance.now() - t, sizeBytes: blob.size };
}

/* ------------------------------------------------------------------ */
/* Page numbers, headers and footers                                   */
/* ------------------------------------------------------------------ */

const NUMBER_FORMATS: Array<[string, string]> = [
  ["{n}", "1"],
  ["Page {n}", "Page 1"],
  ["Page {n} of {total}", "Page 1 of 9"],
  ["{n} / {total}", "1 / 9"],
  ["- {n} -", "- 1 -"],
];

/** Text Helvetica can draw (WinAnsi). Other characters can't be written with the built-in font. */
function assertLatin(text: string, what: string) {
  if (/[^\u0000-ÿ–—‘’“”•…€]/.test(text)) {
    throw new Error(`The ${what} uses characters the built-in PDF font can't draw. Use Latin letters, numbers and common symbols.`);
  }
}

const pdfPageNumbers: ExtraTool = {
  accept: "application/pdf,.pdf",
  manual: true,
  defaults: { numbers: true, format: "Page {n} of {total}", position: "bottom-center", start: 1, skipFirst: false, header: "", footer: "", size: 10, margin: 12 },
  Options: ({ value, onChange }: ExtraOptionsProps) => {
    const set = (patch: Record<string, unknown>) => onChange({ ...value, ...patch });
    return (
      <div className={panel}>
        <Seg label="Page numbers" value={value.numbers ? "on" : "off"} options={[["on", "Add numbers"], ["off", "No numbers"]]} onChange={(v) => set({ numbers: v === "on" })} />
        {!!value.numbers && (
          <>
            <Seg label="Style" value={String(value.format)} options={NUMBER_FORMATS} onChange={(v) => set({ format: v })} />
            <Seg
              label="Position"
              value={String(value.position)}
              options={[
                ["bottom-center", "Bottom centre"],
                ["bottom-right", "Bottom right"],
                ["bottom-left", "Bottom left"],
                ["top-right", "Top right"],
                ["top-center", "Top centre"],
              ]}
              onChange={(v) => set({ position: v })}
            />
            <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
              <Field label="First number">
                <input type="number" min={0} value={Number(value.start)} onChange={(e) => set({ start: Number(e.target.value) })} className={field} />
              </Field>
              <label className="flex items-end gap-2 pb-2 text-[13px] text-foreground">
                <input type="checkbox" checked={!!value.skipFirst} onChange={(e) => set({ skipFirst: e.target.checked })} className="size-4 accent-[var(--primary)]" />
                Skip the cover page
              </label>
            </div>
          </>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Header text (optional)" hint="Shown at the top of every page. Use {date} for today's date.">
            <input value={String(value.header)} onChange={(e) => set({ header: e.target.value })} placeholder="e.g. Confidential" className={field} />
          </Field>
          <Field label="Footer text (optional)" hint="Shown at the bottom left. Use {n} and {total} for page numbers.">
            <input value={String(value.footer)} onChange={(e) => set({ footer: e.target.value })} placeholder="e.g. Acme Ltd · Q3 report" className={field} />
          </Field>
        </div>
        <Seg label="Text size" value={Number(value.size)} options={[[8, "Small"], [10, "Medium"], [13, "Large"]]} onChange={(v) => set({ size: v })} />
      </div>
    );
  },
  run: async (files, o, onProgress) => {
    const t = performance.now();
    const pdf = await loadPdf(files[0]);
    const { StandardFonts, rgb, degrees } = await import("pdf-lib");
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const pages = pdf.getPages();
    const size = Number(o.size) || 10;
    const margin = Number(o.margin) || 12;
    const skip = !!o.skipFirst;
    const counted = pages.length - (skip ? 1 : 0);
    const date = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
    const header = String(o.header ?? "").trim();
    const footer = String(o.footer ?? "").trim();
    assertLatin(header, "header");
    assertLatin(footer, "footer");
    if (!o.numbers && !header && !footer) throw new Error("Turn on page numbers or type a header or footer.");
    const fill = (s: string, n: number) => s.replaceAll("{n}", String(n)).replaceAll("{total}", String(counted + Number(o.start) - 1)).replaceAll("{date}", date);
    const color = rgb(0.25, 0.25, 0.28);

    pages.forEach((page, i) => {
      if (i % 20 === 0) onProgress({ state: "processing", percent: Math.round((i / pages.length) * 90), message: `Page ${i + 1} of ${pages.length}…` });
      if (skip && i === 0) return;
      const n = i + Number(o.start) - (skip ? 1 : 0);
      const d = placeOnDisplay(page);
      const pad = margin * MM * 0.8 + size;
      const write = (text: string, align: "left" | "center" | "right", top: boolean) => {
        if (!text) return;
        const w = font.widthOfTextAtSize(text, size);
        const u = align === "left" ? pad : align === "right" ? d.width - pad - w : (d.width - w) / 2;
        const v = top ? d.height - pad : pad - size * 0.3;
        const p = d.at(u, v);
        page.drawText(text, { x: p.x, y: p.y, size, font, color, rotate: degrees(d.rotate) });
      };
      if (o.numbers) {
        const [vert, horiz] = String(o.position).split("-") as ["top" | "bottom", "left" | "center" | "right"];
        write(fill(String(o.format), n), horiz, vert === "top");
      }
      if (header) write(fill(header, n), o.numbers && String(o.position) === "top-center" ? "left" : "center", true);
      if (footer) write(fill(footer, n), o.numbers && String(o.position) === "bottom-left" ? "right" : "left", false);
    });
    return pdfResult(pdf, `${baseName(files[0].name)}_numbered.pdf`, t);
  },
};

/* ------------------------------------------------------------------ */
/* Delete pages / Extract pages                                        */
/* ------------------------------------------------------------------ */

function PageCount({ files }: { files: File[] }) {
  const [count, setCount] = useState<number | null>(null);
  const f = files[0];
  useEffect(() => {
    if (!f) return;
    let live = true;
    loadPdf(f)
      .then((p) => live && setCount(p.getPageCount()))
      .catch(() => live && setCount(null));
    return () => {
      live = false;
    };
  }, [f]);
  if (!f || count === null) return null;
  return <p className="text-[12px] tabular-nums text-muted-foreground">This PDF has {count} {count === 1 ? "page" : "pages"}.</p>;
}

function pagePicker(verb: string, placeholder: string): ExtraTool["Options"] {
  return function PagePicker({ files, value, onChange }: ExtraOptionsProps) {
    return (
      <div className={panel}>
        <Field label={`Pages to ${verb}`} hint="Page numbers and ranges, separated by commas. 8- means page 8 to the end.">
          <input value={String(value.pages)} onChange={(e) => onChange({ ...value, pages: e.target.value })} placeholder={placeholder} className={field} />
        </Field>
        <PageCount files={files} />
      </div>
    );
  };
}

const pdfDeletePages: ExtraTool = {
  accept: "application/pdf,.pdf",
  manual: true,
  defaults: { pages: "" },
  Options: pagePicker("delete", "e.g. 2, 5-7"),
  run: async (files, o) => {
    const t = performance.now();
    const pdf = await loadPdf(files[0]);
    const count = pdf.getPageCount();
    const drop = parsePageRanges(String(o.pages), count);
    if (!drop) throw new Error("Type the pages to delete, like 2, 5-7.");
    if (drop.length >= count) throw new Error("That would delete every page. Leave at least one.");
    for (const i of [...drop].sort((a, b) => b - a)) pdf.removePage(i);
    return pdfResult(pdf, `${baseName(files[0].name)}_${drop.length}-pages-removed.pdf`, t);
  },
};

const pdfExtractPages: ExtraTool = {
  accept: "application/pdf,.pdf",
  manual: true,
  defaults: { pages: "" },
  Options: pagePicker("keep", "e.g. 1-3, 8"),
  run: async (files, o) => {
    const t = performance.now();
    const src = await loadPdf(files[0]);
    const keep = parsePageRanges(String(o.pages), src.getPageCount());
    if (!keep) throw new Error("Type the pages to extract, like 1-3, 8.");
    const { PDFDocument } = await import("pdf-lib");
    const out = await PDFDocument.create();
    for (const p of await out.copyPages(src, keep)) out.addPage(p);
    return pdfResult(out, `${baseName(files[0].name)}_pages.pdf`, t);
  },
};

/* ------------------------------------------------------------------ */
/* Crop and resize                                                     */
/* ------------------------------------------------------------------ */

const PAPER: Record<string, [number, number]> = {
  a4: [595.28, 841.89],
  letter: [612, 792],
  legal: [612, 1008],
  a5: [419.53, 595.28],
  a3: [841.89, 1190.55],
};

/** Content bounds of each page, as fractions of the displayed page (found by rendering it). */
async function contentBounds(file: File, onProgress: (n: number, of: number) => void): Promise<Array<[number, number, number, number] | null>> {
  const { loadPdfJs } = await import("@/lib/pdfjs");
  const pdfjs = await loadPdfJs();
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const doc = await task.promise;
  const out: Array<[number, number, number, number] | null> = [];
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  for (let i = 1; i <= doc.numPages; i++) {
    onProgress(i, doc.numPages);
    const page = await doc.getPage(i);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: 600 / Math.max(base.width, base.height) });
    c.width = Math.round(viewport.width);
    c.height = Math.round(viewport.height);
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: ctx, viewport, canvas: c }).promise;
    const { data, width, height } = ctx.getImageData(0, 0, c.width, c.height);
    let x0 = width, y0 = height, x1 = -1, y1 = -1;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const k = (y * width + x) * 4;
        if (data[k] < 245 || data[k + 1] < 245 || data[k + 2] < 245) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    out.push(x1 < 0 ? null : [x0 / width, y0 / height, (x1 + 1) / width, (y1 + 1) / height]);
  }
  void task.destroy();
  return out;
}

const pdfCrop: ExtraTool = {
  accept: "application/pdf,.pdf",
  manual: true,
  defaults: { mode: "auto", padding: 6, top: 10, right: 10, bottom: 10, left: 10, paper: "a4", orientation: "auto" },
  Options: ({ value, onChange }: ExtraOptionsProps) => {
    const set = (patch: Record<string, unknown>) => onChange({ ...value, ...patch });
    return (
      <div className={panel}>
        <Seg
          label="What to do"
          value={String(value.mode)}
          options={[
            ["auto", "Trim white margins"],
            ["margins", "Crop by margins"],
            ["resize", "Change page size"],
          ]}
          onChange={(v) => set({ mode: v })}
        />
        {value.mode === "auto" && (
          <Seg label="Space left around the content" value={Number(value.padding)} options={[[0, "None"], [3, "3 mm"], [6, "6 mm"], [12, "12 mm"]]} onChange={(v) => set({ padding: v })} />
        )}
        {value.mode === "margins" && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(["top", "right", "bottom", "left"] as const).map((k) => (
              <Field key={k} label={`${k[0].toUpperCase()}${k.slice(1)} (mm)`}>
                <input type="number" min={0} value={Number(value[k])} onChange={(e) => set({ [k]: Math.max(0, Number(e.target.value)) })} className={field} />
              </Field>
            ))}
          </div>
        )}
        {value.mode === "resize" && (
          <>
            <Seg
              label="Page size"
              value={String(value.paper)}
              options={[
                ["a4", "A4"],
                ["letter", "Letter"],
                ["legal", "Legal"],
                ["a5", "A5"],
                ["a3", "A3"],
              ]}
              onChange={(v) => set({ paper: v })}
            />
            <Seg label="Orientation" value={String(value.orientation)} options={[["auto", "Match each page"], ["portrait", "Portrait"], ["landscape", "Landscape"]]} onChange={(v) => set({ orientation: v })} />
            <p className="text-[12px] text-muted-foreground">Each page is scaled to fit and centred. Text stays sharp.</p>
          </>
        )}
      </div>
    );
  },
  run: async (files, o, onProgress) => {
    const t = performance.now();
    const name = baseName(files[0].name);
    if (o.mode === "resize") {
      const src = await loadPdf(files[0]);
      const { PDFDocument, degrees } = await import("pdf-lib");
      const out = await PDFDocument.create();
      const [pw, ph] = PAPER[String(o.paper)] ?? PAPER.a4;
      const embedded = await out.embedPages(src.getPages());
      src.getPages().forEach((p, i) => {
        const e = embedded[i];
        const rot = ((p.getRotation().angle % 360) + 360) % 360;
        const sideways = rot === 90 || rot === 270;
        const w = sideways ? e.height : e.width, h = sideways ? e.width : e.height;
        const landscape = o.orientation === "landscape" || (o.orientation === "auto" && w > h);
        const [W, H] = landscape ? [ph, pw] : [pw, ph];
        const k = Math.min(W / w, H / h);
        const page = out.addPage([W, H]);
        const dw = w * k, dh = h * k;
        const x = (W - dw) / 2, y = (H - dh) / 2;
        // Draw the source page upright, undoing its /Rotate.
        if (rot === 0) page.drawPage(e, { x, y, width: dw, height: dh });
        else if (rot === 90) page.drawPage(e, { x: x, y: y + dh, width: dh, height: dw, rotate: degrees(-90) });
        else if (rot === 180) page.drawPage(e, { x: x + dw, y: y + dh, width: dw, height: dh, rotate: degrees(180) });
        else page.drawPage(e, { x: x + dw, y, width: dh, height: dw, rotate: degrees(90) });
      });
      return pdfResult(out, `${name}_${String(o.paper)}.pdf`, t);
    }

    const pdf = await loadPdf(files[0]);
    const pages = pdf.getPages();
    const bounds =
      o.mode === "auto"
        ? await contentBounds(files[0], (n, of) => onProgress({ state: "processing", percent: Math.round((n / of) * 85), message: `Finding margins on page ${n} of ${of}…` }))
        : null;
    pages.forEach((page, i) => {
      const d = placeOnDisplay(page);
      // Crop rectangle on the displayed page (origin bottom-left, points).
      let u0: number, v0: number, u1: number, v1: number;
      if (bounds) {
        const b = bounds[i];
        if (!b) return; // Blank page: leave it.
        const pad = Number(o.padding) * MM;
        u0 = Math.max(0, b[0] * d.width - pad);
        u1 = Math.min(d.width, b[2] * d.width + pad);
        v0 = Math.max(0, (1 - b[3]) * d.height - pad);
        v1 = Math.min(d.height, (1 - b[1]) * d.height + pad);
      } else {
        u0 = Number(o.left) * MM;
        u1 = d.width - Number(o.right) * MM;
        v0 = Number(o.bottom) * MM;
        v1 = d.height - Number(o.top) * MM;
        if (u1 - u0 < 36 || v1 - v0 < 36) throw new Error("Those margins leave almost nothing of the page. Use smaller numbers.");
      }
      const a = d.at(u0, v0), b = d.at(u1, v1);
      const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
      const w = Math.abs(b.x - a.x), h = Math.abs(b.y - a.y);
      page.setCropBox(x, y, w, h);
      page.setTrimBox(x, y, w, h);
    });
    return pdfResult(pdf, `${name}_cropped.pdf`, t);
  },
};

/* ------------------------------------------------------------------ */
/* Dark mode, grayscale, sepia                                         */
/* ------------------------------------------------------------------ */

const pdfColours: ExtraTool = {
  accept: "application/pdf,.pdf",
  manual: true,
  defaults: { look: "invert" },
  Options: ({ value, onChange }: ExtraOptionsProps) => (
    <div className={panel}>
      <Seg
        label="Look"
        value={String(value.look)}
        options={[
          ["invert", "Dark mode (invert)"],
          ["grayscale", "Grayscale"],
          ["sepia", "Sepia"],
        ]}
        onChange={(v) => onChange({ ...value, look: v })}
      />
      <p className="text-[12px] text-muted-foreground">
        A colour layer is blended over each page, so text stays sharp and selectable. Dark mode also inverts photos.
      </p>
    </div>
  ),
  run: async (files, o) => {
    const t = performance.now();
    const pdf = await loadPdf(files[0]);
    const lib = await import("pdf-lib");
    const { pushGraphicsState, popGraphicsState, setGraphicsState, setFillingRgbColor, rectangle, fill } = lib;
    const look = String(o.look);
    // Blend layers: Difference with white inverts; Saturation with gray drops colour; Multiply with cream warms it.
    const layers: Array<[string, [number, number, number]]> =
      look === "invert" ? [["Difference", [1, 1, 1]]] : look === "grayscale" ? [["Saturation", [0.5, 0.5, 0.5]]] : [["Saturation", [0.5, 0.5, 0.5]], ["Multiply", [0.98, 0.91, 0.78]]];
    for (const page of pdf.getPages()) {
      const box = page.getMediaBox();
      // White paper under the page content: blend modes need something to blend with, and
      // viewers that start from a transparent page (not white) would otherwise get it wrong.
      const paper = pdf.context.register(
        pdf.context.contentStream([pushGraphicsState(), setFillingRgbColor(1, 1, 1), rectangle(box.x, box.y, box.width, box.height), fill(), popGraphicsState()])
      );
      page.node.wrapContentStreams(paper, pdf.context.register(pdf.context.contentStream([])));
      for (const [mode, [r, g, b]] of layers) {
        const gs = pdf.context.obj({ Type: "ExtGState", BM: mode });
        const key = page.node.newExtGState("BM", pdf.context.register(gs));
        page.pushOperators(pushGraphicsState(), setGraphicsState(key), setFillingRgbColor(r, g, b), rectangle(box.x, box.y, box.width, box.height), fill(), popGraphicsState());
      }
    }
    return pdfResult(pdf, `${baseName(files[0].name)}_${look}.pdf`, t);
  },
};

/* ------------------------------------------------------------------ */
/* Metadata and hidden data                                            */
/* ------------------------------------------------------------------ */

interface PdfInfo {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  created: string;
  modified: string;
  pages: number;
  xmp: boolean;
  javascript: boolean;
  attachments: number;
  annotations: number;
  formFields: number;
}

async function readInfo(file: File): Promise<PdfInfo> {
  const pdf = await loadPdf(file);
  const { PDFName, PDFDict, PDFArray } = await import("pdf-lib");
  const cat = pdf.catalog;
  const names = cat.lookupMaybe(PDFName.of("Names"), PDFDict);
  const embedded = names?.lookupMaybe(PDFName.of("EmbeddedFiles"), PDFDict)?.lookupMaybe(PDFName.of("Names"), PDFArray);
  const js = !!names?.has(PDFName.of("JavaScript")) || !!cat.has(PDFName.of("OpenAction"));
  let annotations = 0;
  for (const p of pdf.getPages()) annotations += p.node.Annots()?.size() ?? 0;
  let formFields = 0;
  try {
    formFields = pdf.getForm().getFields().length;
  } catch {
    // No form.
  }
  const date = (d?: Date) => (d ? d.toLocaleString() : "");
  return {
    title: pdf.getTitle() ?? "",
    author: pdf.getAuthor() ?? "",
    subject: pdf.getSubject() ?? "",
    keywords: pdf.getKeywords() ?? "",
    creator: pdf.getCreator() ?? "",
    producer: pdf.getProducer() ?? "",
    created: date(pdf.getCreationDate()),
    modified: date(pdf.getModificationDate()),
    pages: pdf.getPageCount(),
    xmp: cat.has(PDFName.of("Metadata")),
    javascript: js,
    attachments: embedded ? embedded.size() / 2 : 0,
    annotations,
    formFields,
  };
}

function MetadataOptions({ files, value, onChange }: ExtraOptionsProps) {
  const [info, setInfo] = useState<PdfInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const f = files[0];
  useEffect(() => {
    if (!f) return;
    let live = true;
    readInfo(f)
      .then((i) => {
        if (!live) return;
        setInfo(i);
        setError(null);
        onChange({ ...value, title: i.title, author: i.author, subject: i.subject, keywords: i.keywords, loaded: f.name });
      })
      .catch((e) => live && setError(e instanceof Error ? e.message : "Couldn't read this PDF."));
    return () => {
      live = false;
    };
    // Load once per file.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f]);

  const set = (patch: Record<string, unknown>) => onChange({ ...value, ...patch });
  if (!f) {
    return (
      <div className={panel}>
        <p className="text-[13px] text-muted-foreground">Choose a PDF to see the hidden information it carries: author, software, dates, comments, attachments and scripts.</p>
      </div>
    );
  }
  if (error) return <div className={panel}><p role="alert" className="text-[13px] text-destructive">{error}</p></div>;
  if (!info) return <div className={`${panel} h-40 animate-pulse`} aria-hidden="true" />;

  const findings: Array<[string, string, boolean]> = [
    ["Author", info.author || "None", !!info.author],
    ["Made with", [...new Set([info.creator, info.producer].filter(Boolean))].join(" · ") || "Not recorded", !!(info.creator || info.producer)],
    ["Created", info.created || "Not recorded", !!info.created],
    ["Last changed", info.modified || "Not recorded", !!info.modified],
    ["XMP metadata block", info.xmp ? "Present" : "None", info.xmp],
    ["Comments and annotations", String(info.annotations), info.annotations > 0],
    ["Attached files", String(info.attachments), info.attachments > 0],
    ["Scripts or auto-actions", info.javascript ? "Present" : "None", info.javascript],
    ["Form fields", String(info.formFields), info.formFields > 0],
  ];
  const flagged = findings.filter((x) => x[2]).length;

  return (
    <div className={panel}>
      <div className="flex flex-col gap-1">
        <h3 className="text-[13px] font-semibold text-foreground">
          {flagged ? `${flagged} kinds of hidden information found` : "No hidden information found"}
        </h3>
        <dl className="grid grid-cols-1 gap-x-4 gap-y-1 text-[13px] sm:grid-cols-[auto_1fr]">
          {findings.map(([k, v, warn]) => (
            <div key={k} className="contents">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className={`min-w-0 break-words ${warn ? "font-medium text-foreground" : "text-muted-foreground"}`}>
                {warn && <span className="mr-1.5 inline-block size-1.5 -translate-y-px rounded-full bg-warning align-middle" aria-hidden="true" />}
                {v}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <Seg
        label="What to do"
        value={String(value.action)}
        options={[
          ["clean", "Remove all of it"],
          ["edit", "Edit the details"],
        ]}
        onChange={(v) => set({ action: v })}
      />
      {value.action === "edit" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {(["title", "author", "subject", "keywords"] as const).map((k) => (
            <Field key={k} label={`${k[0].toUpperCase()}${k.slice(1)}`}>
              <input value={String(value[k] ?? "")} onChange={(e) => set({ [k]: e.target.value })} className={field} />
            </Field>
          ))}
        </div>
      ) : (
        <p className="text-[12px] text-muted-foreground">
          Clears the author, software, dates and XMP block, and removes comments, attached files and scripts. Page content and form
          fields are kept.
        </p>
      )}
    </div>
  );
}

const pdfMetadata: ExtraTool = {
  accept: "application/pdf,.pdf",
  manual: true,
  defaults: { action: "clean", title: "", author: "", subject: "", keywords: "" },
  Options: MetadataOptions,
  run: async (files, o) => {
    const t = performance.now();
    const { PDFDocument, PDFName, PDFDict } = await import("pdf-lib");
    let pdf: PDFDocument;
    try {
      pdf = await PDFDocument.load(await files[0].arrayBuffer(), { updateMetadata: false });
    } catch {
      throw new Error("That file couldn't be read as a PDF, or it's password-protected.");
    }
    const name = baseName(files[0].name);
    if (o.action === "edit") {
      pdf.setTitle(String(o.title ?? ""));
      pdf.setAuthor(String(o.author ?? ""));
      pdf.setSubject(String(o.subject ?? ""));
      pdf.setKeywords(String(o.keywords ?? "").split(",").map((s) => s.trim()).filter(Boolean));
      pdf.setModificationDate(new Date());
      return pdfResult(pdf, `${name}_details.pdf`, t);
    }
    // Clean: drop the Info dictionary, XMP, attachments, scripts and annotations (except form widgets).
    pdf.context.trailerInfo.Info = undefined;
    const cat = pdf.catalog;
    cat.delete(PDFName.of("Metadata"));
    cat.delete(PDFName.of("OpenAction"));
    cat.delete(PDFName.of("AA"));
    cat.delete(PDFName.of("PieceInfo"));
    const names = cat.lookupMaybe(PDFName.of("Names"), PDFDict);
    names?.delete(PDFName.of("EmbeddedFiles"));
    names?.delete(PDFName.of("JavaScript"));
    for (const page of pdf.getPages()) {
      page.node.delete(PDFName.of("AA"));
      page.node.delete(PDFName.of("PieceInfo"));
      const annots = page.node.Annots();
      if (!annots) continue;
      const keep = annots.asArray().filter((ref) => {
        const a = pdf.context.lookup(ref, PDFDict);
        return a?.get(PDFName.of("Subtype"))?.toString() === "/Widget";
      });
      if (keep.length) page.node.set(PDFName.of("Annots"), pdf.context.obj(keep));
      else page.node.delete(PDFName.of("Annots"));
    }
    const bytes = await pdf.save({ useObjectStreams: true });
    const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
    return { data: blob, filename: `${name}_clean.pdf`, mimeType: "application/pdf", durationMs: performance.now() - t, sizeBytes: blob.size };
  },
};

/* ------------------------------------------------------------------ */
/* Repair                                                              */
/* ------------------------------------------------------------------ */

/**
 * The file with a rebuilt cross-reference table and trailer, for PDFs whose end was cut off:
 * every "N G obj" is found by scanning, and the catalog becomes the root.
 */
function withRebuiltXref(input: Uint8Array): Uint8Array {
  const text = new TextDecoder("latin1").decode(input);
  const offsets = new Map<number, [number, number]>();
  for (const m of text.matchAll(/(?:^|[\r\n])(\d+)\s+(\d+)\s+obj\b/g)) {
    const start = m.index! + (m[0].length - m[0].trimStart().length);
    offsets.set(Number(m[1]), [start, Number(m[2])]);
  }
  const root = text.match(/(\d+)\s+(\d+)\s+obj\s*<<(?:(?!endobj)[\s\S])*?\/Type\s*\/Catalog/);
  if (!root || !offsets.size) throw new Error("No catalog found");
  const size = Math.max(...offsets.keys()) + 1;
  const rows = ["0000000000 65535 f \n"];
  for (let i = 1; i < size; i++) {
    const o = offsets.get(i);
    rows.push(o ? `${String(o[0]).padStart(10, "0")} ${String(o[1]).padStart(5, "0")} n \n` : "0000000000 65535 f \n");
  }
  const tail = `\nxref\n0 ${size}\n${rows.join("")}trailer\n<< /Size ${size} /Root ${root[1]} ${root[2]} R >>\nstartxref\n${input.length + 1}\n%%EOF\n`;
  const out = new Uint8Array(input.length + tail.length);
  out.set(input);
  out.set(new TextEncoder().encode(tail), input.length);
  return out;
}

const pdfRepair: ExtraTool = {
  accept: "application/pdf,.pdf",
  defaults: {},
  run: async (files, _o, onProgress) => {
    const t = performance.now();
    onProgress({ state: "processing", percent: 20, message: "Rebuilding the file structure…" });
    const input = new Uint8Array(await files[0].arrayBuffer());
    if (!new TextDecoder().decode(input.slice(0, 1024)).includes("%PDF")) throw new Error("This doesn't look like a PDF file at all, so it can't be repaired.");
    const { runQpdf } = await import("@/lib/qpdf");
    // 1. qpdf rebuilds a broken cross-reference table on read and writes a clean file.
    // 2. A file cut off at the end has lost its index and trailer: find every object and the
    //    catalog by scanning, write a new index, and let qpdf rebuild from there.
    // 3. pdf-lib, which is lenient with damaged objects.
    const strategies: Array<[string, () => Promise<Uint8Array>]> = [
      ["Rebuilding the file structure…", () => runQpdf(input, ["{in}", "--object-streams=generate", "{out}"])],
      ["Rebuilding the file's index…", () => runQpdf(withRebuiltXref(input), ["{in}", "--object-streams=generate", "{out}"])],
      [
        "Trying a third repair method…",
        async () => {
          const { PDFDocument } = await import("pdf-lib");
          const pdf = await PDFDocument.load(input, { ignoreEncryption: true, throwOnInvalidObject: false });
          return pdf.save();
        },
      ],
    ];
    let out: Uint8Array | null = null;
    for (const [i, [message, attempt]] of strategies.entries()) {
      onProgress({ state: "processing", percent: 20 + i * 25, message });
      try {
        out = await attempt();
        break;
      } catch {
        // Next strategy.
      }
    }
    if (!out) throw new Error("This PDF is too damaged to recover. If it's encrypted, unlock it first.");
    const blob = new Blob([out as BlobPart], { type: "application/pdf" });
    return { data: blob, filename: `${baseName(files[0].name)}_repaired.pdf`, mimeType: "application/pdf", durationMs: performance.now() - t, sizeBytes: blob.size };
  },
};

export const PDF_ESSENTIALS: Record<string, ExtraTool> = {
  "pdf-page-numbers": pdfPageNumbers,
  "pdf-delete-pages": pdfDeletePages,
  "pdf-extract-pages": pdfExtractPages,
  "pdf-crop": pdfCrop,
  "pdf-colours": pdfColours,
  "pdf-metadata": pdfMetadata,
  "pdf-repair": pdfRepair,
};
