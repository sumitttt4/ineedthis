/**
 * Finds the places on a PDF page where something should be signed or filled in: labels like
 * "Signature", "Sign here", "Date:", "Name:" or "Initials", and the blank line (_____ or ......)
 * next to them. Works from the page's text layer, so scans have none.
 */
import type { PdfDoc } from "./pdf-pages";

export type SpotKind = "signature" | "initials" | "name" | "date";

export interface SignSpot {
  id: string;
  page: number;
  kind: SpotKind;
  /** Left edge and baseline of the place to write, and the room available, as page fractions. */
  x: number;
  baseline: number;
  w: number;
  /** Height of the label's text, as a page fraction: a sense of scale for what goes there. */
  lineH: number;
  /** Page width ÷ height, to size images placed here. */
  aspect: number;
}

const LABELS: Array<[RegExp, SpotKind]> = [
  [/\b(signature|sign here|signed by|signed|sign|authori[sz]ed signatory)\b|हस्ताक्षर/i, "signature"],
  [/\binitials?\b/i, "initials"],
  [/\bdate\b|दिनांक|तारीख/i, "date"],
  [/\b(full name|name|printed name|print name)\b|नाम/i, "name"],
];
const BLANK = /_{3,}|\.{5,}|…{2,}/;

interface Run {
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

type TextPage = {
  getViewport: (o: { scale: number }) => { width: number; height: number; transform: number[] };
  getTextContent: () => Promise<{ items: Array<{ str?: string; transform: number[]; width: number }> }>;
};

const mul = (m: number[], n: number[]) => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];

async function runsOf(doc: PdfDoc, index: number): Promise<{ runs: Run[]; aspect: number }> {
  const page = (await doc.getPage(index + 1)) as TextPage;
  const vp = page.getViewport({ scale: 1 });
  const content = await page.getTextContent();
  const out: Run[] = [];
  for (const it of content.items) {
    const text = it.str ?? "";
    if (!text.trim()) continue;
    const t = mul(vp.transform, it.transform);
    if (Math.abs(t[1]) > 0.01 || Math.abs(t[2]) > 0.01 || t[0] <= 0) continue;
    const fontPx = Math.hypot(t[2], t[3]);
    out.push({ text, x: t[4] / vp.width, y: (t[5] - fontPx) / vp.height, w: it.width / vp.width, h: (fontPx * 1.3) / vp.height });
  }
  return { runs: out, aspect: vp.width / vp.height };
}

/** Where a character index falls along a run (assumes roughly even character widths). */
const at = (r: Run, i: number) => r.x + (r.w * i) / Math.max(1, r.text.length);
const baselineOf = (r: Run) => r.y + r.h * 0.77;
const sameLine = (a: Run, b: Run) => Math.abs(baselineOf(a) - baselineOf(b)) < Math.max(a.h, b.h) * 0.5;

function spotsInRuns(runs: Run[], page: number, aspect: number): SignSpot[] {
  const spots: SignSpot[] = [];
  runs.forEach((r, ri) => {
    for (const [re, kind] of LABELS) {
      const m = re.exec(r.text);
      if (!m) continue;
      const end = m.index + m[0].length;
      const rest = r.text.slice(end);
      const blankHere = BLANK.exec(rest);
      const short = r.text.trim().length <= 32;
      let x0: number, x1: number, baseline: number;
      if (blankHere) {
        // "Signature: __________" in one piece of text.
        x0 = at(r, end + blankHere.index);
        x1 = at(r, end + blankHere.index + blankHere[0].length);
        baseline = baselineOf(r);
      } else {
        // A blank line as its own piece of text further along the same line.
        const blank = runs.find((o, oi) => oi !== ri && o.x >= r.x + r.w - 0.01 && o.x - (r.x + r.w) < 0.35 && sameLine(o, r) && BLANK.test(o.text) && o.text.replace(/[_.…\s]/g, "").length <= 2);
        if (blank) {
          x0 = blank.x;
          x1 = blank.x + blank.w;
          baseline = baselineOf(blank);
        } else if (!short) {
          // Prose that happens to mention "date" or "sign": not a field.
          continue;
        } else if (/^\s*[:：-]?\s*$/.test(rest) && /[:：]/.test(rest)) {
          // "Date:" with the space after it left empty.
          x0 = r.x + r.w + 0.01;
          x1 = Math.min(0.96, x0 + 0.28);
          baseline = baselineOf(r);
        } else if (!rest.trim()) {
          // A label under the line it belongs to ("________ / Signature"): write just above it.
          x0 = r.x;
          x1 = Math.min(0.96, r.x + Math.max(r.w, 0.22));
          baseline = r.y - r.h * 0.12;
        } else continue;
      }
      if (x1 - x0 < 0.03) x1 = Math.min(0.97, x0 + 0.2);
      spots.push({ id: `${page}:${ri}:${kind}`, page, kind, x: x0, baseline, w: x1 - x0, lineH: r.h, aspect });
      break;
    }
  });
  // Drop near-duplicates (the same blank found from two labels).
  return spots.filter((s, i) => !spots.slice(0, i).some((o) => Math.abs(o.x - s.x) < 0.03 && Math.abs(o.baseline - s.baseline) < 0.01));
}

/** Every spot in the document, page by page. Stops quietly on pages without text. */
export async function findSignSpots(doc: PdfDoc, maxPages = 60): Promise<SignSpot[]> {
  const all: SignSpot[] = [];
  for (let i = 0; i < Math.min(doc.numPages, maxPages); i++) {
    try {
      const { runs, aspect } = await runsOf(doc, i);
      const found = spotsInRuns(runs, i, aspect);
      // A page with dozens of matches is a text-heavy page, not a form: keep only those with blanks.
      all.push(...(found.length > 12 ? found.filter((s) => s.w < 0.5).slice(0, 12) : found));
    } catch {
      // No text layer on this page.
    }
  }
  return all;
}
