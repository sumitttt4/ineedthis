"use client";

/**
 * Fill PDF Form: finds the form's own fields (text boxes, ticks, choices), lets you fill them in a
 * list or by tapping the field on the page, and saves them into the PDF. Nothing is uploaded.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Download, X } from "lucide-react";
import Button from "@/components/_ui/button";
import { toast } from "@/components/_ui/toaster";
import type { PDFDocument, PDFPage } from "pdf-lib";
import { downloadBlob, PageNav, PdfDropzone, usePdf } from "./pdf-pages";

type Kind = "text" | "checkbox" | "radio" | "dropdown" | "list";

interface Field {
  name: string;
  label: string;
  kind: Kind;
  multiline?: boolean;
  options?: string[];
  readOnly: boolean;
  /** Where its widgets sit, as fractions of the displayed page (top-left origin). */
  boxes: Array<{ page: number; x: number; y: number; w: number; h: number; option?: string }>;
}

type Values = Record<string, string | boolean>;

/** PDF point → fraction of the page as displayed (top-left origin), for any /Rotate. */
function toDisplay(page: PDFPage, x: number, y: number) {
  const crop = page.getCropBox();
  const rot = ((page.getRotation().angle % 360) + 360) % 360;
  const px = x - crop.x, py = y - crop.y;
  const sideways = rot === 90 || rot === 270;
  const W = sideways ? crop.height : crop.width, H = sideways ? crop.width : crop.height;
  let u = px, v = py;
  if (rot === 90) [u, v] = [py, crop.width - px];
  else if (rot === 180) [u, v] = [crop.width - px, crop.height - py];
  else if (rot === 270) [u, v] = [crop.height - py, px];
  return { fx: u / W, fy: 1 - v / H };
}

/** "Applicant.FirstName_1" → "First name". */
function humanize(name: string) {
  const last = name.split(".").pop() ?? name;
  const words = last
    .replace(/[_-]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\s*\d+$/, "")
    .trim();
  return words ? words[0].toUpperCase() + words.slice(1).toLowerCase() : name;
}

async function readFields(doc: PDFDocument): Promise<{ fields: Field[]; values: Values }> {
  const lib = await import("pdf-lib");
  const pages = doc.getPages();
  const pageOf = new Map(pages.map((p, i) => [p.ref.toString(), i]));
  const fields: Field[] = [];
  const values: Values = {};
  for (const f of doc.getForm().getFields()) {
    const name = f.getName();
    let kind: Kind | null = null;
    let options: string[] | undefined;
    let multiline = false;
    if (f instanceof lib.PDFTextField) {
      kind = "text";
      multiline = f.isMultiline();
      values[name] = f.getText() ?? "";
    } else if (f instanceof lib.PDFCheckBox) {
      kind = "checkbox";
      values[name] = f.isChecked();
    } else if (f instanceof lib.PDFRadioGroup) {
      kind = "radio";
      options = f.getOptions();
      values[name] = f.getSelected() ?? "";
    } else if (f instanceof lib.PDFDropdown) {
      kind = "dropdown";
      options = f.getOptions();
      values[name] = f.getSelected()[0] ?? "";
    } else if (f instanceof lib.PDFOptionList) {
      kind = "list";
      options = f.getOptions();
      values[name] = f.getSelected()[0] ?? "";
    }
    if (!kind) continue; // Buttons and signature fields: nothing to type.
    const widgets = f.acroField.getWidgets();
    const boxes: Field["boxes"] = [];
    widgets.forEach((w, wi) => {
      const pref = w.P()?.toString();
      let pi = pref ? pageOf.get(pref) : undefined;
      if (pi === undefined) {
        // Some generators omit /P: find the page whose annotations hold this widget.
        pi = pages.findIndex((p) => p.node.Annots()?.asArray().some((a) => doc.context.lookup(a) === w.dict));
      }
      if (pi === undefined || pi < 0) return;
      const r = w.getRectangle();
      if (r.width <= 0 || r.height <= 0) return;
      const a = toDisplay(pages[pi], r.x, r.y), b = toDisplay(pages[pi], r.x + r.width, r.y + r.height);
      boxes.push({
        page: pi,
        x: Math.min(a.fx, b.fx),
        y: Math.min(a.fy, b.fy),
        w: Math.abs(a.fx - b.fx),
        h: Math.abs(a.fy - b.fy),
        option: kind === "radio" ? options?.[wi] : undefined,
      });
    });
    fields.push({ name, label: humanize(name), kind, multiline, options, readOnly: f.isReadOnly(), boxes });
  }
  // Reading order: page, then top to bottom, then left to right.
  const key = (f: Field) => (f.boxes[0] ? f.boxes[0].page * 10 + f.boxes[0].y * 5 + f.boxes[0].x * 0.01 : 1e9);
  fields.sort((a, b) => key(a) - key(b));
  return { fields, values };
}

const input = "h-10 w-full rounded-lg border border-input bg-background px-3 text-[14px] text-foreground outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-60";
const fieldId = (name: string) => `ff-${name.replace(/[^a-zA-Z0-9_-]/g, "_")}`;

function FieldInput({ f, value, onChange }: { f: Field; value: string | boolean; onChange: (v: string | boolean) => void }) {
  const id = fieldId(f.name);
  if (f.kind === "checkbox") {
    return (
      <label className="flex min-h-10 items-center gap-2.5 text-[14px] text-foreground">
        <input id={id} type="checkbox" checked={!!value} disabled={f.readOnly} onChange={(e) => onChange(e.target.checked)} className="size-5 accent-[var(--primary)]" />
        {f.label}
      </label>
    );
  }
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[12px] font-medium text-muted-foreground">
        {f.label}
      </label>
      {f.kind === "text" ? (
        f.multiline ? (
          <textarea id={id} value={String(value)} disabled={f.readOnly} onChange={(e) => onChange(e.target.value)} rows={3} className={`${input} h-auto py-2`} />
        ) : (
          <input id={id} value={String(value)} disabled={f.readOnly} onChange={(e) => onChange(e.target.value)} className={input} />
        )
      ) : f.kind === "radio" ? (
        <div id={id} role="radiogroup" aria-label={f.label} className="flex flex-wrap gap-1.5">
          {(f.options ?? []).map((o) => (
            <Button key={o} role="radio" aria-checked={value === o} size="md" variant={value === o ? "primary" : "secondary"} disabled={f.readOnly} onClick={() => onChange(o)}>
              {o}
            </Button>
          ))}
        </div>
      ) : (
        <select id={id} value={String(value)} disabled={f.readOnly} onChange={(e) => onChange(e.target.value)} className={input}>
          <option value="">—</option>
          {(f.options ?? []).map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

export default function PdfFillForm({ initialFiles }: { initialFiles?: File[] }) {
  const { file, doc, pageIndex, setPageIndex, page, open, close } = usePdf();
  const [fields, setFields] = useState<Field[] | null>(null);
  const [values, setValues] = useState<Values>({});
  const [flatten, setFlatten] = useState(false);
  const [saving, setSaving] = useState(false);
  const lib = useRef<PDFDocument | null>(null);

  const load = async (f: File) => {
    if (!(await open(f))) return;
    try {
      const { PDFDocument } = await import("pdf-lib");
      const d = await PDFDocument.load(await f.arrayBuffer());
      lib.current = d;
      const r = await readFields(d);
      setFields(r.fields);
      setValues(r.values);
    } catch {
      setFields([]);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (initialFiles?.[0]) void load(initialFiles[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFiles]);

  const onPage = useMemo(() => (fields ?? []).filter((f) => f.boxes.some((b) => b.page === pageIndex)), [fields, pageIndex]);
  const unplaced = useMemo(() => (fields ?? []).filter((f) => !f.boxes.length), [fields]);
  const filled = (fields ?? []).filter((f) => (f.kind === "checkbox" ? values[f.name] : String(values[f.name] ?? "").trim())).length;

  const focusField = (f: Field) => {
    const el = document.getElementById(fieldId(f.name));
    el?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    el?.focus({ preventScroll: true });
  };

  const save = async () => {
    if (!lib.current || !fields || !file) return;
    setSaving(true);
    try {
      const L = await import("pdf-lib");
      // Fill a fresh copy so saving twice never stacks changes.
      const d = await L.PDFDocument.load(file.bytes.slice());
      const form = d.getForm();
      const font = await d.embedFont(L.StandardFonts.Helvetica);
      const skipped: string[] = [];
      for (const f of fields) {
        const v = values[f.name];
        try {
          if (f.kind === "text") form.getTextField(f.name).setText(String(v ?? ""));
          else if (f.kind === "checkbox") {
            if (v) form.getCheckBox(f.name).check();
            else form.getCheckBox(f.name).uncheck();
          } else {
            const box = f.kind === "radio" ? form.getRadioGroup(f.name) : f.kind === "dropdown" ? form.getDropdown(f.name) : form.getOptionList(f.name);
            if (v) box.select(String(v));
            else box.clear();
          }
        } catch {
          skipped.push(f.label);
        }
      }
      try {
        form.updateFieldAppearances(font);
      } catch {
        // Text outside the standard font: the viewer redraws it from the value (NeedAppearances).
        form.acroForm.dict.set(L.PDFName.of("NeedAppearances"), L.PDFBool.True);
        if (flatten) throw new Error("latin");
      }
      if (flatten) form.flatten();
      const bytes = await d.save();
      downloadBlob(new Blob([bytes as BlobPart], { type: "application/pdf" }), file.name.replace(/\.pdf$/i, "") + "_filled.pdf");
      toast(skipped.length ? `Saved. ${skipped.length} field${skipped.length > 1 ? "s" : ""} couldn't be filled: ${skipped.slice(0, 3).join(", ")}.` : "Saved your filled PDF.", {
        type: skipped.length ? "error" : "success",
      });
    } catch (e) {
      toast(e instanceof Error && e.message === "latin" ? "Some text uses letters the PDF's form font can't draw, so it can't be flattened. Save without “Lock fields”." : "The form couldn't be saved.", {
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  if (!file || !doc) return <PdfDropzone title="Choose a PDF form to fill" onFile={(f) => void load(f)} />;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-[13px]">
        <span className="min-w-0 flex-1 truncate font-medium text-foreground">{file.name}</span>
        {fields && fields.length > 0 && (
          <span className="shrink-0 tabular-nums text-muted-foreground">
            {filled}/{fields.length} filled
          </span>
        )}
        <Button size="icon-sm" variant="ghost" aria-label="Close this PDF" onClick={() => (close(), setFields(null))}>
          <X className="size-4" />
        </Button>
      </div>

      {fields && fields.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border border-border bg-card p-4 text-[14px] text-foreground">
          <p>This PDF has no fillable fields. You can still type on it anywhere with the PDF Editor, or add a signature with Sign PDF.</p>
          <div className="flex flex-wrap gap-2">
            <Button size="md" variant="primary" href="/pdf-editor">
              Open PDF Editor
            </Button>
            <Button size="md" href="/sign-pdf">
              Sign PDF
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="flex min-w-0 flex-col gap-3">
            {doc.numPages > 1 && <PageNav index={pageIndex} count={doc.numPages} marked={(i) => !!fields?.some((f) => f.boxes.some((b) => b.page === i))} onChange={setPageIndex} />}
            <div className="relative overflow-hidden rounded-lg bg-white shadow-card">
              {page ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={page.canvas.toDataURL("image/jpeg", 0.85)} alt={`Page ${pageIndex + 1}`} className="block w-full select-none" draggable={false} />
              ) : (
                <div className="aspect-[1/1.414] animate-pulse bg-muted" />
              )}
              {page &&
                onPage.flatMap((f) =>
                  f.boxes
                    .filter((b) => b.page === pageIndex)
                    .map((b, i) => {
                      const v = values[f.name];
                      const on = f.kind === "radio" ? v === b.option : f.kind === "checkbox" ? !!v : !!String(v ?? "").trim();
                      return (
                        <button
                          key={`${f.name}-${i}`}
                          type="button"
                          aria-label={`Jump to ${f.label}${b.option ? `: ${b.option}` : ""}`}
                          onClick={() => {
                            if (f.kind === "checkbox" && !f.readOnly) setValues((s) => ({ ...s, [f.name]: !s[f.name] }));
                            else if (f.kind === "radio" && b.option && !f.readOnly) setValues((s) => ({ ...s, [f.name]: b.option! }));
                            focusField(f);
                          }}
                          className={`absolute flex items-center overflow-hidden rounded-[2px] px-0.5 text-left text-[10px] leading-none text-neutral-900 ring-1 transition-colors sm:text-[11px] ${on ? "bg-primary/15 ring-primary" : "bg-primary/[0.06] ring-primary/50 hover:bg-primary/15"}`}
                          style={{ left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%` }}
                        >
                          {f.kind === "text" ? <span className="truncate">{String(v ?? "")}</span> : on && (f.kind === "checkbox" || f.kind === "radio") ? <span className="mx-auto font-bold">✓</span> : null}
                        </button>
                      );
                    })
                )}
            </div>
            <p className="text-[12px] text-muted-foreground">Tap a highlighted box on the page to jump to its field.</p>
          </div>

          <aside className="flex flex-col gap-3 lg:sticky lg:top-4 lg:self-start">
            <div className="flex max-h-none flex-col gap-3 rounded-xl border border-border bg-card p-4 lg:max-h-[60vh] lg:overflow-auto">
              {fields === null ? (
                <div className="h-40 animate-pulse rounded-lg bg-muted" />
              ) : (
                <>
                  <h3 className="text-[13px] font-semibold text-foreground">{doc.numPages > 1 ? `Fields on page ${pageIndex + 1}` : "Fields"}</h3>
                  {onPage.length === 0 && <p className="text-[13px] text-muted-foreground">No fields on this page.</p>}
                  {onPage.map((f) => (
                    <FieldInput key={f.name} f={f} value={values[f.name] ?? ""} onChange={(v) => setValues((s) => ({ ...s, [f.name]: v }))} />
                  ))}
                  {pageIndex === 0 &&
                    unplaced.map((f) => <FieldInput key={f.name} f={f} value={values[f.name] ?? ""} onChange={(v) => setValues((s) => ({ ...s, [f.name]: v }))} />)}
                </>
              )}
            </div>
            <label className="flex items-start gap-2.5 text-[13px] text-foreground">
              <input type="checkbox" checked={flatten} onChange={(e) => setFlatten(e.target.checked)} className="mt-0.5 size-4 accent-[var(--primary)]" />
              <span>
                Lock fields
                <span className="block text-[12px] text-muted-foreground">Turns answers into normal page content so they can&apos;t be changed.</span>
              </span>
            </label>
            <Button variant="primary" size="lg" onClick={() => void save()} disabled={saving || !fields?.length}>
              <Download className="size-4" aria-hidden="true" />
              {saving ? "Saving…" : "Download filled PDF"}
            </Button>
          </aside>
        </div>
      )}
    </div>
  );
}
