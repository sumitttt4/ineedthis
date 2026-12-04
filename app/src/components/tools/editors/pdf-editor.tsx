"use client";

/**
 * PDF Editor: change the text already on a page, add text, white-out, highlights, boxes, arrows,
 * drawings, images and signatures. Your changes are laid over the original page, which is kept.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { Download, Signature } from "lucide-react";
import Button from "@/components/_ui/button";
import { toast } from "@/components/_ui/toaster";
import { ContinueWith } from "../continue-with";
import type { TaskResult } from "@/lib/types";
import { DEFAULT_SETTINGS, Stage, Toolbar, useEditorKeys, useHistory, type Shape, type ToolSettings } from "./annotate";
import { PageNav, PdfDropzone, downloadBlob, saveWithMarks, usePdf } from "./pdf-pages";
import { TextRunOverlay, replaceShape } from "./text-runs";
import SignatureMaker from "./signature-maker";

const TOOLS = ["select", "edittext", "text", "whiteout", "highlight", "rect", "arrow", "pen", "image"] as const;
const DOC_TEXT = { plain: true, font: '"Manrope Variable", Helvetica, Arial, sans-serif', weight: 500 } as const;

export { unrotateTransform } from "./pdf-pages";

export default function PdfEditor({ initialFiles }: { initialFiles?: File[] }) {
  const pdf = usePdf();
  const { file, doc, pageIndex, page } = pdf;
  const marks = useHistory<Record<number, Shape[]>>({});
  const [settings, setSettings] = useState<ToolSettings>({ ...DEFAULT_SETTINGS, tool: "edittext", color: "#111827", textSize: 0.02 });
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<TaskResult | null>(null);
  const [signing, setSigning] = useState(false);
  const [signerName, setSignerName] = useState("");

  const open = async (f: File) => {
    if (await pdf.open(f)) {
      marks.reset({});
      setSelected(null);
      setResult(null);
    }
  };

  const first = initialFiles?.[0];
  useEffect(() => {
    // One-time load of a file handed over by another tool.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (first) void open(first);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [first]);

  const goTo = (i: number) => {
    pdf.setPageIndex(i);
    setSelected(null);
  };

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
  const edits = Object.fromEntries(pageMarks.filter((s) => s.kind === "replace" && s.ref).map((s) => [s.ref!, s.text ?? ""]));

  const save = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const blob = await saveWithMarks(file.bytes, marks.value);
      const name = `${file.name.replace(/\.pdf$/i, "")}_edited.pdf`;
      downloadBlob(blob, name);
      setResult({ data: blob, filename: name, mimeType: "application/pdf", durationMs: 0, sizeBytes: blob.size });
      toast(`Saved ${name}`, { type: "success" });
    } catch (e) {
      const msg = e instanceof Error && /encrypt/i.test(e.message) ? "This PDF is encrypted. Unlock it first, then edit it." : "Couldn't save the PDF.";
      toast(msg, { type: "error" });
    } finally {
      setBusy(false);
    }
  };

  if (!file || !doc) return <PdfDropzone title="Open a PDF to edit" onFile={(f) => void open(f)} />;

  const covers = Object.values(marks.value).some((l) => l.some((s) => s.kind === "whiteout" || s.kind === "replace"));
  const noText = page && page.runs.length === 0 && settings.tool === "edittext";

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
          <>
            <Button size="sm" variant="secondary" onClick={() => setSigning(true)}>
              <Signature className="size-4" aria-hidden="true" />
              Sign
            </Button>
            <Button size="sm" variant="primary" disabled={busy || !total} onClick={save}>
              <Download className="size-4" aria-hidden="true" />
              {busy ? "Saving…" : "Save PDF"}
            </Button>
          </>
        }
      />

      <PageNav index={pageIndex} count={doc.numPages} marked={(i) => !!marks.value[i]?.length} onChange={goTo} />

      <div className="flex max-h-[75vh] justify-center overflow-auto rounded-xl border border-border bg-muted/50 p-3">
        {page ? (
          <div className="relative h-fit shadow-card">
            <Stage
              background={page.canvas}
              shapes={pageMarks}
              onChange={setPageMarks}
              settings={settings}
              selected={selected}
              onSelect={setSelected}
              textStyle={DOC_TEXT}
              label={`Page ${pageIndex + 1} of ${doc.numPages}, with ${pageMarks.length} edits. Use the toolbar to change or add text and marks.`}
              onNeedText={() => {
                toast("Type your text in the box above first.", { type: "info" });
                document.querySelector<HTMLInputElement>("[data-annotate-text]")?.focus();
              }}
            />
            {settings.tool === "edittext" && (
              <TextRunOverlay
                runs={page.runs}
                edits={edits}
                onCommit={(run, text) => {
                  const shape = replaceShape(run, text, page.canvas);
                  const rest = pageMarks.filter((s) => s.ref !== run.id);
                  // Back to the original wording: drop the edit instead of covering it with itself.
                  setPageMarks(text === run.text ? rest : [...rest, shape]);
                }}
              />
            )}
          </div>
        ) : (
          <div className="h-96 w-full animate-pulse rounded-lg bg-muted" aria-hidden="true" />
        )}
      </div>

      {noText && (
        <p role="note" className="text-[12px] text-muted-foreground">
          This page has no selectable text (it may be a scan), so there&apos;s nothing to edit in place. Use White-out and Text to
          change it instead.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted-foreground">
        <span className="tabular-nums">
          {file.name} · {total} {total === 1 ? "edit" : "edits"}
        </span>
        <button type="button" onClick={pdf.close} className="underline underline-offset-4 hover:text-foreground">
          Open a different PDF
        </button>
      </div>
      {covers && (
        <p role="note" className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-[12px] text-foreground">
          Edited and whited-out text is covered on the page, but the original words are still inside the file and can be copied
          out. To remove text for good, use <Link href="/redact-pdf" className="font-medium underline underline-offset-4">Redact PDF</Link>.
        </p>
      )}
      {result && <ContinueWith result={result} fromTool="pdf-editor" />}

      <SignatureMaker
        open={signing}
        kind="signature"
        defaultName={signerName}
        onClose={() => setSigning(false)}
        onDone={async ({ canvas, name }) => {
          setSigning(false);
          setSignerName(name);
          setSettings({ ...settings, tool: "image", image: await createImageBitmap(canvas), imageWidth: 0.25 });
          setSelected(null);
          toast("Click on the page where your signature goes.", { type: "info" });
        }}
      />
    </div>
  );
}
