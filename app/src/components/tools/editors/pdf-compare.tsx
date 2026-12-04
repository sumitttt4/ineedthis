"use client";

/**
 * Compare two PDFs: pages side by side, with the words that were added or removed on each page
 * marked. Text is read with pdf.js; nothing is uploaded.
 */
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, FileText, X } from "lucide-react";
import Button from "@/components/_ui/button";
import { toast } from "@/components/_ui/toaster";
import { renderPage, type PdfDoc } from "./pdf-pages";

type Change = { value: string; added?: boolean; removed?: boolean };

interface Side {
  name: string;
  doc: PdfDoc;
  pages: string[];
}

async function openSide(f: File): Promise<Side> {
  const { loadPdfJs } = await import("@/lib/pdfjs");
  const pdfjs = await loadPdfJs();
  type TextPage = { getTextContent: () => Promise<{ items: Array<{ str?: string; hasEOL?: boolean }> }> };
  const doc = (await pdfjs.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise) as unknown as PdfDoc;
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const content = await ((await doc.getPage(i)) as TextPage).getTextContent();
    pages.push(content.items.map((it) => (it.str ?? "") + (it.hasEOL ? "\n" : " ")).join("").replace(/[ \t]+/g, " ").trim());
  }
  return { name: f.name, doc, pages };
}

function Pick({ label, side, onFile, onClear }: { label: string; side: Side | null; onFile: (f: File) => void; onClear: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-[12px] font-medium text-muted-foreground">{label}</span>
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
      {side ? (
        <div className="flex h-11 items-center gap-2 rounded-xl border border-border bg-card px-3 text-[13px]">
          <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate font-medium text-foreground">{side.name}</span>
          <span className="shrink-0 tabular-nums text-muted-foreground">{side.pages.length} p.</span>
          <Button size="icon-sm" variant="ghost" aria-label={`Remove ${side.name}`} onClick={onClear}>
            <X className="size-4" />
          </Button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f) onFile(f);
          }}
          className="flex h-11 items-center justify-center rounded-xl border-2 border-dashed border-border bg-secondary/40 text-[13px] font-medium text-foreground outline-none hover:bg-secondary/70 focus-visible:ring-2 focus-visible:ring-ring/60"
        >
          Choose or drop a PDF
        </button>
      )}
    </div>
  );
}

function PageImage({ doc, index }: { doc: PdfDoc; index: number }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    if (index >= doc.numPages) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setUrl(null);
      return;
    }
    renderPage(doc, index).then((p) => live && setUrl(p.canvas.toDataURL("image/jpeg", 0.85)));
    return () => {
      live = false;
    };
  }, [doc, index]);
  if (index >= doc.numPages) {
    return <div className="flex aspect-[1/1.414] items-center justify-center rounded-lg bg-muted text-[13px] text-muted-foreground">No page {index + 1}</div>;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt={`Page ${index + 1}`} className="w-full rounded-lg bg-white shadow-card" /> : <div className="aspect-[1/1.414] animate-pulse rounded-lg bg-muted" />;
}

export default function PdfCompare({ initialFiles }: { initialFiles?: File[] }) {
  const [a, setA] = useState<Side | null>(null);
  const [b, setB] = useState<Side | null>(null);
  const [page, setPage] = useState(0);
  const [diffs, setDiffs] = useState<Change[][] | null>(null);

  const load = async (f: File, set: (s: Side) => void) => {
    try {
      set(await openSide(f));
      setPage(0);
    } catch {
      toast("That file couldn't be opened as a PDF.", { type: "error" });
    }
  };

  useEffect(() => {
    if (!initialFiles?.length) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(initialFiles[0], setA);
    if (initialFiles[1]) void load(initialFiles[1], setB);
  }, [initialFiles]);

  useEffect(() => {
    if (!a || !b) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDiffs(null);
      return;
    }
    let live = true;
    import("diff").then(({ diffWords }) => {
      const n = Math.max(a.pages.length, b.pages.length);
      const out: Change[][] = [];
      for (let i = 0; i < n; i++) out.push(diffWords(a.pages[i] ?? "", b.pages[i] ?? ""));
      if (!live) return;
      setDiffs(out);
      // Open on the first page that changed.
      const first = out.findIndex((d) => d.some((c) => c.added || c.removed));
      setPage(Math.max(0, first));
    });
    return () => {
      live = false;
    };
  }, [a, b]);

  const count = Math.max(a?.pages.length ?? 0, b?.pages.length ?? 0);
  const changed = diffs?.map((d) => d.some((c) => c.added || c.removed)) ?? [];
  const totals = (diffs ?? []).flat().reduce(
    (t, c) => {
      const words = c.value.trim() ? c.value.trim().split(/\s+/).length : 0;
      if (c.added) t.added += words;
      if (c.removed) t.removed += words;
      return t;
    },
    { added: 0, removed: 0 }
  );
  const noText = a && b && a.pages.every((p) => !p) && b.pages.every((p) => !p);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Pick label="Original" side={a} onFile={(f) => void load(f, setA)} onClear={() => setA(null)} />
        <Pick label="Changed version" side={b} onFile={(f) => void load(f, setB)} onClear={() => setB(null)} />
      </div>

      {a && b && diffs && (
        <>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-border bg-card px-3 py-2.5 text-[13px]" aria-live="polite">
            {noText ? (
              <span className="text-muted-foreground">Neither PDF has selectable text (they may be scans), so only the pages can be compared by eye.</span>
            ) : (
              <>
                <span className="font-semibold text-foreground">
                  {changed.filter(Boolean).length ? `${changed.filter(Boolean).length} of ${count} pages differ` : "No text differences"}
                </span>
                {totals.added > 0 && <span className="tabular-nums text-success">+{totals.added} words added</span>}
                {totals.removed > 0 && <span className="tabular-nums text-destructive">−{totals.removed} words removed</span>}
              </>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <Button size="sm" variant="secondary" disabled={page === 0} onClick={() => setPage(page - 1)} aria-label="Previous page">
              <ChevronLeft className="size-4" aria-hidden="true" />
            </Button>
            <label className="flex items-center gap-2 text-[13px] text-muted-foreground">
              Page
              <select value={page} onChange={(e) => setPage(Number(e.target.value))} className="h-8 rounded-lg border border-input bg-background px-2 text-[13px] tabular-nums text-foreground">
                {Array.from({ length: count }, (_, i) => (
                  <option key={i} value={i}>
                    {i + 1}
                    {changed[i] ? " • changed" : ""}
                  </option>
                ))}
              </select>
              of {count}
            </label>
            <Button size="sm" variant="secondary" disabled={page >= count - 1} onClick={() => setPage(page + 1)} aria-label="Next page">
              <ChevronRight className="size-4" aria-hidden="true" />
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <PageImage doc={a.doc} index={page} />
            <PageImage doc={b.doc} index={page} />
          </div>

          {!noText && (
            <section aria-label={`Text changes on page ${page + 1}`} className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
              <h3 className="text-[13px] font-semibold text-foreground">Text on page {page + 1}</h3>
              <p className="text-[12px] text-muted-foreground">
                <ins className="rounded bg-success/15 px-1 text-foreground no-underline decoration-success decoration-2 [text-decoration-line:underline]">Added</ins>{" "}
                <del className="rounded bg-destructive/15 px-1 text-foreground decoration-destructive decoration-2">Removed</del>
              </p>
              <div className="max-h-[50vh] overflow-auto whitespace-pre-wrap break-words text-[14px] leading-relaxed text-foreground">
                {diffs[page]?.length
                  ? diffs[page].map((c, i) =>
                      c.added ? (
                        <ins key={i} className="rounded bg-success/15 decoration-success decoration-2 [text-decoration-line:underline]">
                          {c.value}
                        </ins>
                      ) : c.removed ? (
                        <del key={i} className="rounded bg-destructive/15 decoration-destructive decoration-2">
                          {c.value}
                        </del>
                      ) : (
                        <span key={i} className="text-muted-foreground">
                          {c.value}
                        </span>
                      )
                    )
                  : "No text on this page."}
              </div>
            </section>
          )}
        </>
      )}
      {(!a || !b) && <p className="text-[12px] text-muted-foreground">Choose both PDFs. They&apos;re read on this device and never uploaded.</p>}
    </div>
  );
}
