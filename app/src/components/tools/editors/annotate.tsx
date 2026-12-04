"use client";

/**
 * Shared annotation engine for the Screenshot Editor and the PDF Editor.
 *
 * Shapes are stored in normalized coordinates (0..1 of the page/image), so the same list
 * renders identically in the on-screen preview and in the full-resolution export.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowUpRight,
  Eraser,
  Grid3x3,
  Highlighter,
  ImagePlus,
  MousePointer2,
  PenLine,
  Redo2,
  Square,
  TextCursorInput,
  Trash2,
  Type,
  Undo2,
} from "lucide-react";
import Button from "@/components/_ui/button";

export type Tool = "select" | "arrow" | "rect" | "highlight" | "pen" | "text" | "pixelate" | "whiteout" | "image" | "edittext";
/** "replace" is an edit to text already on a PDF page: a cover in the page colour with the new words on it. */
export type ShapeKind = Exclude<Tool, "select" | "edittext"> | "replace";

export interface Shape {
  id: string;
  kind: ShapeKind;
  /** Top-left (or arrow start), normalized. */
  x: number;
  y: number;
  /** Size (or arrow vector), normalized. May be negative for arrows. */
  w: number;
  h: number;
  color: string;
  /** Stroke width as a fraction of the shorter side. */
  stroke: number;
  points?: Array<[number, number]>;
  text?: string;
  /** Text size as a fraction of the height. */
  size?: number;
  /** Image placed with the image tool. */
  img?: HTMLImageElement | ImageBitmap;
  /** Text without the contrasting outline (documents, where a halo would look wrong). */
  plain?: boolean;
  /** CSS font family and weight for text and replaced text; defaults to Manrope 600. */
  font?: string;
  weight?: number;
  /** Cover colour behind replaced text. */
  bg?: string;
  /** Which text run on the page a "replace" edit belongs to. */
  ref?: string;
}

export const COLORS = ["#e11d48", "#f59e0b", "#16a34a", "#2563eb", "#111827", "#ffffff"];
export const STROKES: Array<[number, string]> = [
  [0.003, "Thin"],
  [0.006, "Medium"],
  [0.012, "Thick"],
];

const newId = () => Math.random().toString(36).slice(2, 10);
const FONT = '"Manrope Variable", system-ui, -apple-system, "Segoe UI", sans-serif';

/** Width of a text shape, normalized, measured with the same font the renderer uses. */
export function measureText(text: string, size: number, W: number, H: number, font = FONT, weight = 600): number {
  const c = document.createElement("canvas").getContext("2d")!;
  c.font = `${weight} ${size * H}px ${font}`;
  const widest = Math.max(...text.split("\n").map((l) => c.measureText(l).width));
  return widest / W;
}

function pixelateRegion(ctx: CanvasRenderingContext2D, src: CanvasImageSource, x: number, y: number, w: number, h: number, block: number) {
  if (w < 1 || h < 1) return;
  const sw = Math.max(1, Math.round(w / block));
  const sh = Math.max(1, Math.round(h / block));
  const tmp = document.createElement("canvas");
  tmp.width = sw;
  tmp.height = sh;
  tmp.getContext("2d")!.drawImage(src, x, y, w, h, 0, 0, sw, sh);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tmp, 0, 0, sw, sh, x, y, w, h);
  ctx.restore();
}

/**
 * Draws shapes onto a W×H context. `pixelSource` is the untouched background at the same size,
 * needed for pixelate; without one (PDF overlays) pixelate falls back to a solid box.
 */
export function drawShapes(ctx: CanvasRenderingContext2D, shapes: Shape[], W: number, H: number, pixelSource?: CanvasImageSource) {
  const unit = Math.min(W, H);
  for (const s of shapes) {
    const x = s.x * W, y = s.y * H, w = s.w * W, h = s.h * H;
    const lw = Math.max(1, s.stroke * unit);
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = s.color;
    ctx.fillStyle = s.color;
    ctx.lineWidth = lw;
    switch (s.kind) {
      case "rect":
        ctx.strokeRect(x, y, w, h);
        break;
      case "highlight":
        ctx.globalAlpha = 0.35;
        ctx.globalCompositeOperation = "multiply";
        ctx.fillRect(x, y, w, h);
        break;
      case "whiteout":
        ctx.fillStyle = s.color;
        ctx.fillRect(x, y, w, h);
        break;
      case "pixelate":
        if (pixelSource) pixelateRegion(ctx, pixelSource, x, y, w, h, Math.max(4, unit / 60));
        else {
          ctx.fillStyle = "#000";
          ctx.fillRect(x, y, w, h);
        }
        break;
      case "arrow": {
        const x2 = x + w, y2 = y + h;
        const ang = Math.atan2(y2 - y, x2 - x);
        const head = Math.max(lw * 4, unit * 0.02);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x2 - Math.cos(ang) * head * 0.6, y2 - Math.sin(ang) * head * 0.6);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - head * Math.cos(ang - Math.PI / 7), y2 - head * Math.sin(ang - Math.PI / 7));
        ctx.lineTo(x2 - head * Math.cos(ang + Math.PI / 7), y2 - head * Math.sin(ang + Math.PI / 7));
        ctx.closePath();
        ctx.fill();
        break;
      }
      case "pen": {
        const pts = s.points ?? [];
        if (pts.length < 2) break;
        ctx.beginPath();
        ctx.moveTo(pts[0][0] * W, pts[0][1] * H);
        for (const [px, py] of pts.slice(1)) ctx.lineTo(px * W, py * H);
        ctx.stroke();
        break;
      }
      case "replace": {
        const size = (s.size ?? 0.02) * H;
        ctx.font = `${s.weight ?? 400} ${size}px ${s.font ?? FONT}`;
        ctx.fillStyle = s.bg ?? "#ffffff";
        // Whole pixels, so no half-covered edge of the old words shows through.
        const x0 = Math.floor(x) - 1, y0 = Math.floor(y) - 1;
        ctx.fillRect(x0, y0, Math.ceil(x + w) + 1 - x0, Math.ceil(y + h) + 1 - y0);
        ctx.fillStyle = s.color;
        ctx.textBaseline = "alphabetic";
        // Baseline sits where the original's did: 77% down the cover box (see renderPage).
        ctx.fillText(s.text ?? "", x + size * 0.02, y + h * (1 / 1.3));
        break;
      }
      case "text": {
        const size = (s.size ?? 0.04) * H;
        ctx.font = `${s.weight ?? 600} ${size}px ${s.font ?? FONT}`;
        ctx.textBaseline = "top";
        if (s.plain) {
          (s.text ?? "").split("\n").forEach((line, i) => ctx.fillText(line, x, y + i * size * 1.2));
          break;
        }
        // A thin contrasting outline keeps text readable on busy screenshots.
        const light = s.color === "#ffffff";
        ctx.lineWidth = Math.max(1, size * 0.12);
        ctx.strokeStyle = light ? "rgba(0,0,0,0.55)" : "rgba(255,255,255,0.85)";
        (s.text ?? "").split("\n").forEach((line, i) => {
          ctx.strokeText(line, x, y + i * size * 1.2);
          ctx.fillText(line, x, y + i * size * 1.2);
        });
        break;
      }
      case "image":
        if (s.img) ctx.drawImage(s.img, x, y, w, h);
        break;
    }
    ctx.restore();
  }
}

/** Normalized bounding box of a shape. */
export function boundsOf(s: Shape): { x: number; y: number; w: number; h: number } {
  if (s.kind === "pen" && s.points?.length) {
    const xs = s.points.map((p) => p[0]), ys = s.points.map((p) => p[1]);
    return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  }
  return { x: Math.min(s.x, s.x + s.w), y: Math.min(s.y, s.y + s.h), w: Math.abs(s.w), h: Math.abs(s.h) };
}

function hit(s: Shape, px: number, py: number, pad: number) {
  const b = boundsOf(s);
  return px >= b.x - pad && px <= b.x + b.w + pad && py >= b.y - pad && py <= b.y + b.h + pad;
}

/** Corner-handle radius as a fraction of the canvas width: about 11 CSS pixels (16 for fingers) whatever the zoom. */
function handleRadius(c: HTMLCanvasElement) {
  const px = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches ? 16 : 11;
  return px / (c.getBoundingClientRect().width || c.width || 1);
}

/** Shapes that get a corner handle to resize them when selected. */
const resizable = (s: Shape) => s.kind !== "pen" && s.kind !== "arrow" && s.kind !== "replace";

/** `base` resized so its bottom-right corner follows (px, py). Images and text keep their proportions. */
function resized(base: Shape, px: number, py: number): Shape {
  const min = 0.01;
  const w = Math.max(min, px - base.x);
  const h = Math.max(min, py - base.y);
  if (base.kind === "image" || base.kind === "text") {
    const k = Math.max(w / Math.abs(base.w || min), 0.1);
    return { ...base, w: base.w * k, h: base.h * k, size: base.size ? base.size * k : base.size };
  }
  return { ...base, w, h };
}

function moved(s: Shape, dx: number, dy: number): Shape {
  return { ...s, x: s.x + dx, y: s.y + dy, points: s.points?.map(([px, py]) => [px + dx, py + dy] as [number, number]) };
}

/* ------------------------------------------------------------------ */
/* History                                                             */
/* ------------------------------------------------------------------ */

export function useHistory<T>(initial: T) {
  const [state, setState] = useState({ past: [] as T[], present: initial, future: [] as T[] });
  const set = useCallback((next: T) => setState((s) => ({ past: [...s.past.slice(-99), s.present], present: next, future: [] })), []);
  const undo = useCallback(() => setState((s) => (s.past.length ? { past: s.past.slice(0, -1), present: s.past[s.past.length - 1], future: [s.present, ...s.future] } : s)), []);
  const redo = useCallback(() => setState((s) => (s.future.length ? { past: [...s.past, s.present], present: s.future[0], future: s.future.slice(1) } : s)), []);
  const reset = useCallback((value: T) => setState({ past: [], present: value, future: [] }), []);
  return { value: state.present, set, undo, redo, reset, canUndo: state.past.length > 0, canRedo: state.future.length > 0 };
}

/* ------------------------------------------------------------------ */
/* Toolbar                                                             */
/* ------------------------------------------------------------------ */

export interface ToolSettings {
  tool: Tool;
  color: string;
  stroke: number;
  text: string;
  textSize: number;
  /** Image to place with the image tool, and its width as a fraction of the page. */
  image?: HTMLImageElement | ImageBitmap | null;
  imageWidth: number;
}

const TOOL_META: Record<Tool, { label: string; icon: ReactNode; hint: string }> = {
  select: { label: "Select", icon: <MousePointer2 className="size-4" />, hint: "Click a mark to select it; drag to move. Delete removes it." },
  arrow: { label: "Arrow", icon: <ArrowUpRight className="size-4" />, hint: "Drag from the tail to where the arrow should point." },
  rect: { label: "Box", icon: <Square className="size-4" />, hint: "Drag to draw a box around something." },
  highlight: { label: "Highlight", icon: <Highlighter className="size-4" />, hint: "Drag over text to highlight it." },
  pen: { label: "Pen", icon: <PenLine className="size-4" />, hint: "Draw freehand." },
  text: { label: "Text", icon: <Type className="size-4" />, hint: "Type your text below, then click where it should go." },
  pixelate: { label: "Pixelate", icon: <Grid3x3 className="size-4" />, hint: "Drag over anything private to pixelate it." },
  whiteout: { label: "White-out", icon: <Eraser className="size-4" />, hint: "Drag to cover something with a solid box in the chosen colour." },
  image: { label: "Image", icon: <ImagePlus className="size-4" />, hint: "Choose an image (a signature, logo or stamp), then click where it goes." },
  edittext: { label: "Edit text", icon: <TextCursorInput className="size-4" />, hint: "Click any text on the page to change it. Press Enter to keep the change." },
};

export function Toolbar({
  tools,
  settings,
  onChange,
  history,
  hasSelection,
  onDelete,
  extra,
}: {
  tools: Tool[];
  settings: ToolSettings;
  onChange: (s: ToolSettings) => void;
  history: { undo: () => void; redo: () => void; canUndo: boolean; canRedo: boolean };
  hasSelection: boolean;
  onDelete: () => void;
  extra?: ReactNode;
}) {
  const imgInput = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<ToolSettings>) => {
    const next = { ...settings, ...patch };
    // White-out starts white; leaving it goes back to a visible ink colour.
    if (patch.tool && patch.tool !== settings.tool) {
      if (patch.tool === "whiteout") next.color = "#ffffff";
      else if (settings.tool === "whiteout" && next.color === "#ffffff") next.color = "#e11d48";
    }
    onChange(next);
  };
  const t = settings.tool;
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-2">
      <div className="flex flex-wrap items-center gap-1">
        <div role="radiogroup" aria-label="Tool" className="flex flex-wrap gap-1">
          {tools.map((id) => (
            <Button
              key={id}
              role="radio"
              aria-checked={t === id}
              aria-label={TOOL_META[id].label}
              title={TOOL_META[id].label}
              size="sm"
              variant={t === id ? "primary" : "secondary"}
              onClick={() => set({ tool: id })}
            >
              {TOOL_META[id].icon}
              <span className="hidden lg:inline">{TOOL_META[id].label}</span>
            </Button>
          ))}
        </div>
        <span className="mx-1 hidden h-6 w-px bg-border sm:block" aria-hidden="true" />
        <Button size="icon-sm" variant="ghost" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!history.canUndo} onClick={history.undo}>
          <Undo2 className="size-4" />
        </Button>
        <Button size="icon-sm" variant="ghost" aria-label="Redo" title="Redo (Ctrl+Shift+Z)" disabled={!history.canRedo} onClick={history.redo}>
          <Redo2 className="size-4" />
        </Button>
        <Button size="icon-sm" variant="ghost" aria-label="Delete selected" title="Delete selected (Del)" disabled={!hasSelection} onClick={onDelete}>
          <Trash2 className="size-4" />
        </Button>
        {extra && <div className="ml-auto flex items-center gap-1.5">{extra}</div>}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-1 pb-1">
        {t !== "pixelate" && t !== "image" && t !== "select" && t !== "edittext" && (
          <div role="radiogroup" aria-label="Colour" className="flex items-center gap-1">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={settings.color === c}
                aria-label={`Colour ${c}`}
                onClick={() => set({ color: c })}
                className={`size-6 rounded-full border outline-none transition-transform focus-visible:ring-2 focus-visible:ring-ring/60 ${
                  settings.color === c ? "scale-110 border-foreground ring-2 ring-primary/50" : "border-border"
                }`}
                style={{ background: c }}
              />
            ))}
          </div>
        )}
        {(t === "arrow" || t === "rect" || t === "pen") && (
          <div role="radiogroup" aria-label="Line width" className="flex gap-1">
            {STROKES.map(([v, l]) => (
              <Button key={l} role="radio" aria-checked={settings.stroke === v} size="xs" variant={settings.stroke === v ? "primary" : "secondary"} onClick={() => set({ stroke: v })}>
                {l}
              </Button>
            ))}
          </div>
        )}
        {t === "text" && (
          <>
            <label className="flex min-w-0 flex-1 items-center gap-2 text-[12px] text-muted-foreground">
              Text
              <input
                data-annotate-text
                value={settings.text}
                onChange={(e) => set({ text: e.target.value })}
                placeholder="Type, then click on the page"
                className="h-8 min-w-0 flex-1 rounded-lg border border-input bg-background px-2.5 text-[13px] text-foreground outline-none focus:ring-2 focus:ring-primary/40"
              />
            </label>
            <div role="radiogroup" aria-label="Text size" className="flex gap-1">
              {([[0.025, "S"], [0.04, "M"], [0.06, "L"]] as Array<[number, string]>).map(([v, l]) => (
                <Button key={l} role="radio" aria-checked={settings.textSize === v} size="xs" variant={settings.textSize === v ? "primary" : "secondary"} onClick={() => set({ textSize: v })}>
                  {l}
                </Button>
              ))}
            </div>
          </>
        )}
        {t === "image" && (
          <>
            <input
              ref={imgInput}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) set({ image: await createImageBitmap(f) });
              }}
            />
            <Button size="xs" variant="secondary" onClick={() => imgInput.current?.click()}>
              {settings.image ? "Change image" : "Choose image"}
            </Button>
            <div role="radiogroup" aria-label="Image width" className="flex gap-1">
              {([[0.15, "Small"], [0.25, "Medium"], [0.4, "Large"]] as Array<[number, string]>).map(([v, l]) => (
                <Button key={l} role="radio" aria-checked={settings.imageWidth === v} size="xs" variant={settings.imageWidth === v ? "primary" : "secondary"} onClick={() => set({ imageWidth: v })}>
                  {l}
                </Button>
              ))}
            </div>
          </>
        )}
        <p className="text-[12px] text-muted-foreground">{TOOL_META[t].hint}</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Stage: the drawing surface                                          */
/* ------------------------------------------------------------------ */

export function Stage({
  background,
  shapes,
  onChange,
  settings,
  selected,
  onSelect,
  label,
  onNeedText,
  onPlaced,
  textStyle,
}: {
  /** Image or rendered page shown under the marks. */
  background: HTMLCanvasElement | ImageBitmap;
  shapes: Shape[];
  onChange: (next: Shape[]) => void;
  settings: ToolSettings;
  selected: string | null;
  onSelect: (id: string | null) => void;
  label: string;
  /** Called when the text tool is used with no text typed. */
  onNeedText?: () => void;
  /** Called after a text or image is placed with a click. */
  onPlaced?: (s: Shape) => void;
  /** Extra style for new text marks (e.g. plain text on documents). */
  textStyle?: Pick<Shape, "plain" | "font" | "weight">;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [draft, setDraft] = useState<Shape | null>(null);
  const drag = useRef<{ mode: "draw" | "move" | "resize"; start: [number, number]; base?: Shape } | null>(null);
  const [preview, setPreview] = useState<Shape[] | null>(null);

  const bw = background.width, bh = background.height;

  // Render background + marks at the canvas's own resolution.
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    c.width = bw;
    c.height = bh;
    const ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, bw, bh);
    ctx.drawImage(background, 0, 0);
    const list = [...(preview ?? shapes), ...(draft ? [draft] : [])];
    drawShapes(ctx, list, bw, bh, background);
    const sel = list.find((s) => s.id === selected);
    if (sel) {
      const b = boundsOf(sel);
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = Math.max(1.5, Math.min(bw, bh) / 500);
      ctx.strokeStyle = "#4f6bff";
      const pad = 4;
      ctx.strokeRect(b.x * bw - pad, b.y * bh - pad, b.w * bw + pad * 2, b.h * bh + pad * 2);
      if (resizable(sel)) {
        // Corner handle: drag it to resize.
        const r = handleRadius(c) * bw;
        ctx.setLineDash([]);
        ctx.fillStyle = "#4f6bff";
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = Math.max(1.5, r * 0.25);
        ctx.beginPath();
        ctx.arc((b.x + b.w) * bw, (b.y + b.h) * bh, r * 0.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }, [background, bw, bh, shapes, preview, draft, selected]);


  const pos = (e: React.PointerEvent): [number, number] => {
    const r = canvasRef.current!.getBoundingClientRect();
    return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))];
  };

  const onDown = (e: React.PointerEvent) => {
    const p = pos(e);
    const { tool } = settings;
    // The selected mark can be resized by its corner or dragged, whichever tool is active.
    const current = shapes.find((s) => s.id === selected);
    if (current) {
      const b = boundsOf(current);
      const r = handleRadius(canvasRef.current!);
      const aspect = bw / bh;
      if (resizable(current) && Math.hypot(p[0] - (b.x + b.w), (p[1] - (b.y + b.h)) / aspect) <= r * 1.4) {
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { mode: "resize", start: p, base: { ...current, ...b } };
        return;
      }
      if (tool !== "select" && tool !== "pen" && hit(current, p[0], p[1], 0.005)) {
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { mode: "move", start: p, base: current };
        return;
      }
    }
    if (tool === "edittext") return;
    if (tool === "select") {
      const target = [...shapes].reverse().find((s) => hit(s, p[0], p[1], 0.01));
      onSelect(target?.id ?? null);
      if (target) {
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { mode: "move", start: p, base: target };
      }
      return;
    }
    if (tool === "text") {
      const text = settings.text.trim();
      if (!text) {
        onNeedText?.();
        return;
      }
      const lines = text.split("\n").length;
      const font = textStyle?.font, weight = textStyle?.weight;
      const w = measureText(text, settings.textSize, bw, bh, font, weight);
      const s: Shape = { id: newId(), kind: "text", x: p[0], y: p[1], w, h: settings.textSize * 1.2 * lines, color: settings.color, stroke: 0, text, size: settings.textSize, ...textStyle };
      onChange([...shapes, s]);
      onSelect(s.id);
      onPlaced?.(s);
      return;
    }
    if (tool === "image") {
      const img = settings.image;
      if (!img) return;
      const w = settings.imageWidth;
      const h = (w * bw * (img.height / img.width)) / bh;
      const s: Shape = { id: newId(), kind: "image", x: p[0] - w / 2, y: p[1] - h / 2, w, h, color: "#000", stroke: 0, img };
      onChange([...shapes, s]);
      onSelect(s.id);
      onPlaced?.(s);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { mode: "draw", start: p };
    setDraft({
      id: newId(),
      kind: tool,
      x: p[0],
      y: p[1],
      w: 0,
      h: 0,
      color: tool === "highlight" && settings.color === "#111827" ? "#f59e0b" : settings.color,
      stroke: settings.stroke,
      points: tool === "pen" ? [p] : undefined,
    });
  };

  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const p = pos(e);
    if (d.mode === "resize" && d.base) {
      setPreview(shapes.map((s) => (s.id === d.base!.id ? resized(d.base!, p[0], p[1]) : s)));
      return;
    }
    if (d.mode === "move" && d.base) {
      const dx = p[0] - d.start[0], dy = p[1] - d.start[1];
      setPreview(shapes.map((s) => (s.id === d.base!.id ? moved(d.base!, dx, dy) : s)));
      return;
    }
    setDraft((cur) => {
      if (!cur) return cur;
      if (cur.kind === "pen") return { ...cur, points: [...(cur.points ?? []), p] };
      return { ...cur, w: p[0] - d.start[0], h: p[1] - d.start[1] };
    });
  };

  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.mode === "move" || d.mode === "resize") {
      if (preview) onChange(preview);
      setPreview(null);
      return;
    }
    const cur = draft;
    setDraft(null);
    if (!cur) return;
    if (cur.kind === "pen") {
      if ((cur.points?.length ?? 0) > 1) onChange([...shapes, cur]);
      return;
    }
    if (Math.abs(cur.w) < 0.005 && Math.abs(cur.h) < 0.005) return;
    // Arrows keep their direction; boxes are stored with positive size.
    const s = cur.kind === "arrow" ? cur : { ...cur, ...boundsOf(cur) };
    onChange([...shapes, s]);
  };

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={label}
      // A finger only scrolls the page when it can't be drawing or dragging a mark.
      className={`block h-auto max-w-full ${(settings.tool === "select" || settings.tool === "edittext") && !selected ? "touch-pan-y" : "touch-none"} ${settings.tool === "select" ? "cursor-default" : "cursor-crosshair"}`}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={() => {
        drag.current = null;
        setDraft(null);
        setPreview(null);
      }}
    />
  );
}

/** Ctrl/Cmd+Z, Ctrl+Shift+Z / Ctrl+Y, and Delete — skipped while typing in a field. */
export function useEditorKeys(handlers: { undo: () => void; redo: () => void; del: () => void }) {
  const ref = useRef(handlers);
  useEffect(() => {
    ref.current = handlers;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName))) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) ref.current.redo();
        else ref.current.undo();
      } else if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        ref.current.redo();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        ref.current.del();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

export const DEFAULT_SETTINGS: ToolSettings = {
  tool: "arrow",
  color: "#e11d48",
  stroke: 0.006,
  text: "",
  textSize: 0.04,
  image: null,
  imageWidth: 0.25,
};
