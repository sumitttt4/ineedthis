"use client";

/**
 * Sign PDF: make a signature (typed in a normal or handwriting style, drawn, or uploaded), then
 * place it, your initials, name, the date, any text or a check mark on any page. Drag to move,
 * pull the corner to resize, copy to every page. Everything happens on this device.
 */
import { useEffect, useState, type ReactNode } from "react";
import { CalendarDays, Check, CopyPlus, Download, PenLine, TextCursor, Trash2, Type, Undo2, Redo2, UserRound } from "lucide-react";
import Button from "@/components/_ui/button";
import { toast } from "@/components/_ui/toaster";
import { ContinueWith } from "../continue-with";
import type { TaskResult } from "@/lib/types";
import { DEFAULT_SETTINGS, Stage, useEditorKeys, useHistory, type Shape, type ToolSettings } from "./annotate";
import { PageNav, PdfDropzone, downloadBlob, saveWithMarks, usePdf } from "./pdf-pages";
import SignatureMaker, { INKS, type SignatureKind } from "./signature-maker";

type Field = "signature" | "initials" | "name" | "date" | "text" | "check";

const TEXT_STYLE = { plain: true, font: '"Manrope Variable", Helvetica, Arial, sans-serif', weight: 500 } as const;
const TEXT_SIZE = 0.014;

const DATE_FORMATS: Array<[string, (d: Date) => string]> = [
  ["4 Dec 2026", (d) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })],
  ["04/12/2026", (d) => d.toLocaleDateString("en-GB")],
  ["12/04/2026", (d) => d.toLocaleDateString("en-US", { day: "2-digit", month: "2-digit", year: "numeric" })],
  ["2026-12-04", (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`],
];

async function checkMark(ink: string): Promise<ImageBitmap> {
  const c = document.createElement("canvas");
  c.width = c.height = 160;
  const ctx = c.getContext("2d")!;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 18;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(22, 86);
  ctx.lineTo(62, 126);
  ctx.lineTo(138, 34);
  ctx.stroke();
  return createImageBitmap(c);
}

const newId = () => Math.random().toString(36).slice(2, 10);

export default function SignPdf({ initialFiles }: { initialFiles?: File[] }) {
  const pdf = usePdf();
  const { file, doc, pageIndex, page } = pdf;
  const marks = useHistory<Record<number, Shape[]>>({});
  const [settings, setSettings] = useState<ToolSettings>({ ...DEFAULT_SETTINGS, tool: "select", color: INKS[0][0], textSize: TEXT_SIZE });
  const [selected, setSelected] = useState<string | null>(null);
  const [armed, setArmed] = useState<Field | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<TaskResult | null>(null);

  const [making, setMaking] = useState<SignatureKind | null>(null);
  const [sig, setSig] = useState<{ bmp: ImageBitmap; url: string } | null>(null);
  const [ini, setIni] = useState<{ bmp: ImageBitmap; url: string } | null>(null);
  const [name, setName] = useState("");
  const [dateFmt, setDateFmt] = useState(0);
  const [customText, setCustomText] = useState("");
  const [ink, setInk] = useState<string>(INKS[0][0]);

  const open = async (f: File) => {
    if (await pdf.open(f)) {
      marks.reset({});
      setSelected(null);
      setResult(null);
    }
  };
  const first = initialFiles?.[0];
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (first) void open(first);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [first]);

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

  /** On a phone the page sits below the field list: bring it into view once a field is picked. */
  const showPage = () => {
    if (window.matchMedia("(max-width: 1023px)").matches) {
      requestAnimationFrame(() => document.getElementById("sign-stage")?.scrollIntoView({ block: "center", behavior: "smooth" }));
    }
  };

  /** Get ready to place a field with the next click on the page. */
  const arm = async (field: Field) => {
    setSelected(null);
    const text = (t: string) => {
      setSettings({ ...settings, tool: "text", text: t, color: ink, textSize: TEXT_SIZE });
      setArmed(field);
      showPage();
    };
    switch (field) {
      case "signature":
        if (!sig) return setMaking("signature");
        setSettings({ ...settings, tool: "image", image: sig.bmp, imageWidth: 0.26 });
        break;
      case "initials":
        if (!ini) return setMaking("initials");
        setSettings({ ...settings, tool: "image", image: ini.bmp, imageWidth: 0.09 });
        break;
      case "name":
        if (!name.trim()) {
          toast("Type your name in the box first.", { type: "info" });
          document.getElementById("sign-name")?.focus();
          return;
        }
        return text(name.trim());
      case "date":
        return text(DATE_FORMATS[dateFmt][1](new Date()));
      case "text":
        if (!customText.trim()) {
          toast("Type the text in the box first.", { type: "info" });
          document.getElementById("sign-text")?.focus();
          return;
        }
        return text(customText.trim());
      case "check":
        setSettings({ ...settings, tool: "image", image: await checkMark(ink), imageWidth: 0.035 });
        break;
    }
    setArmed(field);
    showPage();
  };

  const applyToAll = () => {
    const s = pageMarks.find((m) => m.id === selected);
    if (!s || !doc) return;
    const next = { ...marks.value };
    for (let i = 0; i < doc.numPages; i++) {
      if (i === pageIndex) continue;
      next[i] = [...(next[i] ?? []), { ...s, id: newId() }];
    }
    marks.set(next);
    toast(`Added to all ${doc.numPages} pages.`, { type: "success" });
  };

  const save = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const blob = await saveWithMarks(file.bytes, marks.value);
      const outName = `${file.name.replace(/\.pdf$/i, "")}_signed.pdf`;
      downloadBlob(blob, outName);
      setResult({ data: blob, filename: outName, mimeType: "application/pdf", durationMs: 0, sizeBytes: blob.size });
      toast(`Saved ${outName}`, { type: "success" });
    } catch (e) {
      const msg = e instanceof Error && /encrypt/i.test(e.message) ? "This PDF is encrypted. Unlock it first, then sign it." : "Couldn't save the PDF.";
      toast(msg, { type: "error" });
    } finally {
      setBusy(false);
    }
  };

  if (!file || !doc) return <PdfDropzone title="Open the PDF you need to sign" onFile={(f) => void open(f)} />;

  const fieldButton = (field: Field, label: string, icon: ReactNode, preview?: string) => (
    <button
      type="button"
      aria-pressed={armed === field}
      onClick={() => void arm(field)}
      className={`flex min-h-11 w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-[13px] font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring/60 ${
        armed === field ? "border-primary bg-primary/10 text-foreground" : "border-border bg-card text-foreground hover:bg-secondary"
      }`}
    >
      <span className="flex size-6 shrink-0 items-center justify-center text-muted-foreground">{icon}</span>
      {preview ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview} alt={label} className="h-7 min-w-0 max-w-[140px] rounded bg-white object-contain px-1" />
      ) : (
        <span className="min-w-0 truncate">{label}</span>
      )}
    </button>
  );

  const input = "h-9 w-full rounded-lg border border-input bg-background px-2.5 text-[13px] text-foreground outline-none focus:ring-2 focus:ring-primary/40";

  return (
    <div className="grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="flex flex-col gap-4 rounded-xl border border-border bg-card p-3" aria-label="Fields to place">
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
          <h3 className="col-span-full text-[12px] font-semibold text-muted-foreground">Sign</h3>
          {fieldButton("signature", "Signature", <PenLine className="size-4" aria-hidden="true" />, sig?.url)}
          {fieldButton("initials", "Initials", <Type className="size-4" aria-hidden="true" />, ini?.url)}
          {(sig || ini) && (
            <div className="col-span-full flex gap-3 px-1 text-[12px]">
              {sig && (
                <button type="button" onClick={() => setMaking("signature")} className="text-muted-foreground underline underline-offset-4 hover:text-foreground">
                  Change signature
                </button>
              )}
              {ini && (
                <button type="button" onClick={() => setMaking("initials")} className="text-muted-foreground underline underline-offset-4 hover:text-foreground">
                  Change initials
                </button>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <h3 className="text-[12px] font-semibold text-muted-foreground">Fill in</h3>
          <input id="sign-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your full name" aria-label="Your full name" className={input} />
          {fieldButton("name", name.trim() ? `Name: ${name.trim()}` : "Name", <UserRound className="size-4" aria-hidden="true" />)}
          <div className="flex gap-2">
            <select value={dateFmt} onChange={(e) => setDateFmt(Number(e.target.value))} aria-label="Date format" className={`${input} w-auto flex-1`}>
              {DATE_FORMATS.map(([label, f], i) => (
                <option key={label} value={i}>
                  {f(new Date())}
                </option>
              ))}
            </select>
          </div>
          {fieldButton("date", "Date", <CalendarDays className="size-4" aria-hidden="true" />)}
          <input id="sign-text" value={customText} onChange={(e) => setCustomText(e.target.value)} placeholder="Any text, e.g. a job title" aria-label="Custom text" className={input} />
          {fieldButton("text", "Text", <TextCursor className="size-4" aria-hidden="true" />)}
          {fieldButton("check", "Check mark", <Check className="size-4" aria-hidden="true" />)}
        </div>

        <div role="radiogroup" aria-label="Ink colour for text and check marks" className="flex items-center gap-2">
          <span className="text-[12px] font-medium text-muted-foreground">Ink</span>
          {INKS.map(([c, label]) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={ink === c}
              aria-label={label}
              title={label}
              onClick={() => {
                setInk(c);
                if (settings.tool === "text") setSettings({ ...settings, color: c });
              }}
              className={`size-6 rounded-full border outline-none transition-transform duration-150 focus-visible:ring-2 focus-visible:ring-ring/60 ${
                ink === c ? "scale-110 border-foreground ring-2 ring-primary/40" : "border-border"
              }`}
              style={{ background: c }}
            />
          ))}
        </div>
      </aside>

      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-border bg-card p-2">
          <Button size="icon-sm" variant="ghost" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!marks.canUndo} onClick={marks.undo}>
            <Undo2 className="size-4" />
          </Button>
          <Button size="icon-sm" variant="ghost" aria-label="Redo" title="Redo (Ctrl+Shift+Z)" disabled={!marks.canRedo} onClick={marks.redo}>
            <Redo2 className="size-4" />
          </Button>
          <Button size="sm" variant="secondary" disabled={!selected || doc.numPages < 2} onClick={applyToAll}>
            <CopyPlus className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">All pages</span>
          </Button>
          <Button size="sm" variant="secondary" disabled={!selected} onClick={del} aria-label="Delete selected">
            <Trash2 className="size-4" aria-hidden="true" />
          </Button>
          <p className="min-w-0 flex-1 px-1 text-[12px] text-muted-foreground" aria-live="polite">
            {armed ? "Click on the page to place it." : selected ? "Drag to move. Pull the blue corner to resize." : "Choose a field, then click on the page."}
          </p>
          <Button size="sm" variant="primary" disabled={busy || !total} onClick={save}>
            <Download className="size-4" aria-hidden="true" />
            {busy ? "Saving…" : "Download signed PDF"}
          </Button>
        </div>

        <PageNav
          index={pageIndex}
          count={doc.numPages}
          marked={(i) => !!marks.value[i]?.length}
          onChange={(i) => {
            pdf.setPageIndex(i);
            setSelected(null);
          }}
        />

        <div id="sign-stage" className="flex max-h-[75vh] scroll-mt-4 justify-center overflow-auto rounded-xl border border-border bg-muted/50 p-3">
          {page ? (
            <div className="h-fit shadow-card">
              <Stage
                background={page.canvas}
                shapes={pageMarks}
                onChange={setPageMarks}
                settings={settings}
                selected={selected}
                onSelect={setSelected}
                textStyle={TEXT_STYLE}
                onPlaced={() => {
                  setArmed(null);
                  setSettings((s) => ({ ...s, tool: "select" }));
                }}
                label={`Page ${pageIndex + 1} of ${doc.numPages}, with ${pageMarks.length} fields placed.`}
              />
            </div>
          ) : (
            <div className="h-96 w-full animate-pulse rounded-lg bg-muted" aria-hidden="true" />
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted-foreground">
          <span className="tabular-nums">
            {file.name} · {total} {total === 1 ? "field" : "fields"} placed
          </span>
          <button type="button" onClick={pdf.close} className="underline underline-offset-4 hover:text-foreground">
            Open a different PDF
          </button>
        </div>
        <p className="text-[12px] text-muted-foreground">
          This adds your signature as an image, the way you&apos;d sign a printed page. It isn&apos;t a certificate-based digital
          signature.
        </p>
        {result && <ContinueWith result={result} fromTool="pdf-sign" />}
      </div>

      <SignatureMaker
        open={making !== null}
        kind={making ?? "signature"}
        defaultName={name}
        onClose={() => setMaking(null)}
        onDone={async ({ canvas, name: typed }) => {
          const kind = making;
          setMaking(null);
          const value = { bmp: await createImageBitmap(canvas), url: canvas.toDataURL("image/png") };
          if (typed && !name) setName(typed);
          showPage();
          if (kind === "initials") {
            setIni(value);
            setSettings({ ...settings, tool: "image", image: value.bmp, imageWidth: 0.09 });
            setArmed("initials");
          } else {
            setSig(value);
            setSettings({ ...settings, tool: "image", image: value.bmp, imageWidth: 0.26 });
            setArmed("signature");
          }
          setSelected(null);
        }}
      />
    </div>
  );
}
