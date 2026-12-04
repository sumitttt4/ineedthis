"use client";

/**
 * Click-to-edit for text already on a PDF page. Each run of text gets an invisible hit area over
 * the rendered page; clicking one opens an input in place. Saving an edit adds a "replace" mark:
 * a cover in the page's colour with the new words in a matching size, font style and ink.
 */
import { useEffect, useRef, useState } from "react";
import { measureText, type Shape } from "./annotate";
import type { TextRun } from "./pdf-pages";

const hex = (r: number, g: number, b: number) => `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

/** The page colour around a run, and the darkest ink inside it. */
export function sampleColors(canvas: HTMLCanvasElement, run: TextRun): { bg: string; ink: string } {
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const W = canvas.width, H = canvas.height;
  const x = Math.max(0, Math.floor(run.x * W) - 3), y = Math.max(0, Math.floor(run.y * H) - 2);
  const w = Math.min(W - x, Math.ceil(run.w * W) + 6), h = Math.min(H - y, Math.ceil(run.h * H) + 4);
  if (w < 2 || h < 2) return { bg: "#ffffff", ink: "#111111" };
  const d = ctx.getImageData(x, y, w, h).data;
  // Background: the most common colour along the box's edge.
  const counts = new Map<string, number>();
  const edge = (px: number, py: number) => {
    const i = (py * w + px) * 4;
    // Bucket near-identical colours, but keep pure white white.
    const q = (v: number) => Math.min(255, Math.round(v / 6) * 6 + (v > 250 ? 255 : 0));
    const k = hex(q(d[i]), q(d[i + 1]), q(d[i + 2]));
    counts.set(k, (counts.get(k) ?? 0) + 1);
  };
  for (let i = 0; i < w; i++) {
    edge(i, 0);
    edge(i, h - 1);
  }
  for (let j = 0; j < h; j++) {
    edge(0, j);
    edge(w - 1, j);
  }
  const bg = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "#ffffff";
  const br = parseInt(bg.slice(1, 3), 16), bgG = parseInt(bg.slice(3, 5), 16), bb = parseInt(bg.slice(5, 7), 16);
  // Ink: the pixel that differs most from the background.
  let best = 0, ink = "#111111";
  for (let i = 0; i < d.length; i += 4) {
    const diff = Math.abs(d[i] - br) + Math.abs(d[i + 1] - bgG) + Math.abs(d[i + 2] - bb);
    if (diff > best) {
      best = diff;
      ink = hex(d[i], d[i + 1], d[i + 2]);
    }
  }
  return { bg, ink: best > 60 ? ink : "#111111" };
}

/** A "replace" mark for `run` showing `text`, sized to cover both the old and the new words. */
export function replaceShape(run: TextRun, text: string, canvas: HTMLCanvasElement): Shape {
  const { bg, ink } = sampleColors(canvas, run);
  const W = canvas.width, H = canvas.height;
  const neww = measureText(text, run.size, W, H, run.font, run.weight);
  const pad = run.size * 0.3 * (H / W);
  return {
    id: `replace-${run.id}`,
    ref: run.id,
    kind: "replace",
    x: run.x - pad,
    y: run.y,
    w: Math.max(run.w, neww) + pad * 2,
    h: run.h,
    color: ink,
    bg,
    stroke: 0,
    text,
    size: run.size,
    font: run.font,
    weight: run.weight,
  };
}

export function TextRunOverlay({
  runs,
  edits,
  onCommit,
}: {
  runs: TextRun[];
  /** Current text of runs that were already edited, by run id. */
  edits: Record<string, string>;
  onCommit: (run: TextRun, text: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  const [editing, setEditing] = useState<TextRun | null>(null);
  const [draft, setDraft] = useState("");

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setHeight(el.getBoundingClientRect().height));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const commit = () => {
    if (editing && draft !== (edits[editing.id] ?? editing.text)) onCommit(editing, draft);
    setEditing(null);
  };

  return (
    <div ref={box} className="pointer-events-none absolute inset-0">
      {runs.map((r) =>
        editing?.id === r.id ? null : (
          <button
            key={r.id}
            type="button"
            aria-label={`Edit text: ${edits[r.id] ?? r.text}`}
            onClick={() => {
              setEditing(r);
              setDraft(edits[r.id] ?? r.text);
            }}
            className="pointer-events-auto absolute cursor-text rounded-[2px] outline-none hover:bg-primary/10 hover:ring-1 hover:ring-primary/60 focus-visible:bg-primary/10 focus-visible:ring-2 focus-visible:ring-primary"
            style={{ left: `${r.x * 100}%`, top: `${r.y * 100}%`, width: `${r.w * 100}%`, height: `${r.h * 100}%` }}
          />
        )
      )}
      {editing && (
        <input
          autoFocus
          value={draft}
          aria-label="Edit text, then press Enter"
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit();
            if (e.key === "Escape") setEditing(null);
          }}
          className="pointer-events-auto absolute rounded-[2px] border-0 bg-white px-0 text-neutral-900 shadow-[0_0_0_2px_var(--primary)] outline-none"
          style={{
            left: `${editing.x * 100}%`,
            top: `${editing.y * 100}%`,
            minWidth: `${editing.w * 100}%`,
            width: `${Math.max(editing.w * 100, Math.min(100 - editing.x * 100, (draft.length / Math.max(1, editing.text.length)) * editing.w * 100 + 2))}%`,
            height: `${editing.h * 100}%`,
            fontSize: `${editing.size * height}px`,
            fontFamily: editing.font,
            fontWeight: editing.weight,
            lineHeight: 1,
          }}
        />
      )}
    </div>
  );
}
