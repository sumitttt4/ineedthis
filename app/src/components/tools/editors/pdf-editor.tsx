"use client";

/**
 * PDF Editor: add text, white-out, highlights, boxes, arrows, drawings, images and signatures
 * to any page. The original page content is kept as it is; your marks are laid over it.
 */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Download, UploadCloud } from "lucide-react";
import Button from "@/components/_ui/button";
import { toast } from "@/components/_ui/toaster";
import { ContinueWith } from "../continue-with";
import type { TaskResult } from "@/lib/types";
import { DEFAULT_SETTINGS, Stage, Toolbar, drawShapes, useEditorKeys, useHistory, type Shape, type ToolSettings } from "./annotate";

const TOOLS = ["select", "text", "whiteout", "highlight", "rect", "arrow", "pen", "image"] as const;
/** Long side of the on-screen page render, in pixels. */
const VIEW_PX = 1400;
/** Long side of the exported overlay, in pixels: sharp when printed, small as a PNG. */
const OVERLAY_PX = 2400;

type PdfDoc = { numPages: number; getPage: (n: number) => Promise<unknown>; destroy?: () => void };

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

export default function PdfEditor({ initialFiles }: { initialFiles?: File[] }) {
  const [file, setFile] = useState<{ name: string; bytes: Uint8Array } | null>(null);
  const [doc, setDoc] = useState<PdfDoc | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageCanvas, setPageCanvas] = useState<HTMLCanvasElement | null>(null);
  const cache = useRef(new Map<number, HTMLCanvasElement>());
  const marks = useHistory<Record<number, Shape[]>>({});
  const [settings, setSettings] = useState<ToolSettings>({ ...DEFAULT_SETTINGS, tool: "text", color: "#111827", textSize: 0.02 });
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<TaskResult | null>(null);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const open = async (f: File) => {
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const { loadPdfJs } = await import("@/lib/pdfjs");
      const pdfjs = await loadPdfJs();
      // pdf.js takes ownership of the buffer it's given, so it gets a copy.
      const d = (await pdfjs.getDocument({ data: bytes.slice() }).promise) as unknown as PdfDoc;
      doc?.destroy?.();
      cache.current.clear();
      setFile({ name: f.name, bytes });
      setDoc(d);
      setPageIndex(0);
      marks.reset({});
      setSelected(null);
      setResult(null);
    } catch (e) {
      const msg = e instanceof Error && /password/i.test(e.message) ? "This PDF is password-protected. Unlock it first, then edit it." : "That file couldn't be opened as a PDF.";
      toast(msg, { type: "error" });
    }
  };

  const first = initialFiles?.[0];
  useEffect(() => {
    // One-time load of a file handed over by another tool; `open` only touches setters.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (first) void open(first);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [first]);

  // Render the current page (cached per page).
  useEffect(() => {
    if (!doc) return;
    let live = true;
    const hit = cache.current.get(pageIndex);
    if (hit) {
      setPageCanvas(hit);
      return;
    }
    (async () => {
      const page = (await doc.getPage(pageIndex + 1)) as {
        getViewport: (o: { scale: number }) => { width: number; height: number };
        render: (o: unknown) => { promise: Promise<void> };
      };
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: VIEW_PX / Math.max(base.width, base.height) });
      const c = document.createElement("canvas");
      c.width = Math.round(viewport.width);
      c.height = Math.round(viewport.height);
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, c.width, c.height);
      await page.render({ canvasContext: ctx, viewport, canvas: c }).promise;
      cache.current.set(pageIndex, c);
      if (live) setPageCanvas(c);
    })();
    return () => {
      live = false;
    };
  }, [doc, pageIndex]);

  const pageMarks = marks.value[pageIndex] ?? [];
  const setPageMarks = (next: Shape[]) => {
    marks.set({ ...marks.value, [pageIndex]: next });
    setResult(null);
  };
  const del = () => {
    if (!selected) return;
    setPageMarks(pageMarks.filter((s) => s.id !== selected));
    setSelected(null);
  };
  useEditorKeys({ undo: marks.undo, redo: marks.redo, del });

  const total = Object.values(marks.value).reduce((n, l) => n + l.length, 0);

  const save = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const { PDFDocument } = await import("pdf-lib");
      const pdf = await PDFDocument.load(file.bytes);
      const pages = pdf.getPages();
      for (const [key, shapes] of Object.entries(marks.value)) {
        if (!shapes.length) continue;
        const page = pages[Number(key)];
        if (!page) continue;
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
      const blob = new Blob([out as BlobPart], { type: "application/pdf" });
      const name = `${file.name.replace(/\.pdf$/i, "")}_edited.pdf`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setResult({ data: blob, filename: name, mimeType: "application/pdf", durationMs: 0, sizeBytes: blob.size });
      toast(`Saved ${name}`, { type: "success" });
    } catch (e) {
      const msg = e instanceof Error && /encrypt/i.test(e.message) ? "This PDF is encrypted. Unlock it first, then edit it." : "Couldn't save the PDF.";
      toast(msg, { type: "error" });
    } finally {
      setBusy(false);
    }
  };

  if (!file || !doc) {
    return (
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const f = e.dataTransfer.files?.[0];
          if (f) void open(f);
        }}
        onClick={() => input.current?.click()}
        className={`flex cursor-pointer flex-col items-center gap-2.5 rounded-xl border-2 border-dashed p-8 text-center transition-colors ${dragging ? "border-primary bg-primary/5" : "border-border bg-secondary/40 hover:bg-secondary/70"}`}
      >
        <input ref={input} type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => e.target.files?.[0] && void open(e.target.files[0])} />
        <div className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
          <UploadCloud className="size-5" aria-hidden="true" />
        </div>
        <p className="text-[14px] font-semibold text-foreground">Open a PDF to edit</p>
        <p className="text-[12px] text-muted-foreground">Drop it here or click to choose. It&apos;s edited on your device and never uploaded.</p>
      </div>
    );
  }

  const usesCover = Object.values(marks.value).some((l) => l.some((s) => s.kind === "whiteout"));

  return (
    <div className="flex flex-col gap-3">
      <Toolbar
        tools={[...TOOLS]}
        settings={settings}
        onChange={(s) => {
          setSettings(s);
          if (s.tool !== "select") setSelected(null);
        }}
        history={marks}
        hasSelection={!!selected}
        onDelete={del}
        extra={
          <Button size="sm" variant="primary" disabled={busy || !total} onClick={save}>
            <Download className="size-4" aria-hidden="true" />
            {busy ? "Saving…" : "Save PDF"}
          </Button>
        }
      />

      <div className="flex items-center justify-between gap-2">
        <Button size="sm" variant="secondary" disabled={pageIndex === 0} onClick={() => { setPageIndex(pageIndex - 1); setSelected(null); }} aria-label="Previous page">
          <ChevronLeft className="size-4" aria-hidden="true" />
        </Button>
        <label className="flex items-center gap-2 text-[13px] text-muted-foreground">
          Page
          <select
            value={pageIndex}
            onChange={(e) => {
              setPageIndex(Number(e.target.value));
              setSelected(null);
            }}
            className="h-8 rounded-lg border border-input bg-background px-2 text-[13px] tabular-nums text-foreground"
          >
            {Array.from({ length: doc.numPages }, (_, i) => (
              <option key={i} value={i}>
                {i + 1}
                {marks.value[i]?.length ? " •" : ""}
              </option>
            ))}
          </select>
          of {doc.numPages}
        </label>
        <Button size="sm" variant="secondary" disabled={pageIndex >= doc.numPages - 1} onClick={() => { setPageIndex(pageIndex + 1); setSelected(null); }} aria-label="Next page">
          <ChevronRight className="size-4" aria-hidden="true" />
        </Button>
      </div>

      <div className="flex max-h-[75vh] justify-center overflow-auto rounded-xl border border-border bg-muted/50 p-3">
        {pageCanvas ? (
          <div className="shadow-card">
            <Stage
              background={pageCanvas}
              shapes={pageMarks}
              onChange={setPageMarks}
              settings={settings}
              selected={selected}
              onSelect={setSelected}
              label={`Page ${pageIndex + 1} of ${doc.numPages}, with ${pageMarks.length} edits. Use the toolbar to add text and marks.`}
              onNeedText={() => {
                toast("Type your text in the box above first.", { type: "info" });
                document.querySelector<HTMLInputElement>("[data-annotate-text]")?.focus();
              }}
            />
          </div>
        ) : (
          <div className="h-96 w-full animate-pulse rounded-lg bg-muted" aria-hidden="true" />
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted-foreground">
        <span className="tabular-nums">
          {file.name} · {total} {total === 1 ? "edit" : "edits"}
        </span>
        <button type="button" onClick={() => { setFile(null); setDoc(null); }} className="underline underline-offset-4 hover:text-foreground">
          Open a different PDF
        </button>
      </div>
      {usesCover && (
        <p role="note" className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-[12px] text-foreground">
          White-out hides content on the page, but the original text is still inside the file and can be copied out. To remove
          text for good, use <Link href="/redact-pdf" className="font-medium underline underline-offset-4">Redact PDF</Link>.
        </p>
      )}
      {result && <ContinueWith result={result} fromTool="pdf-editor" />}
    </div>
  );
}
