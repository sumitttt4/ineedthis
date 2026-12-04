"use client";

/**
 * Rubber stamps ("Approved", "Paid", …) and a round company seal, drawn on a canvas so they can
 * be placed on a page like a signature. Optional rubber texture makes them look inked.
 */
import { useEffect, useMemo, useState } from "react";
import Button from "@/components/_ui/button";
import Dialog from "@/components/_ui/dialog";

export const STAMP_WORDS = ["Approved", "Paid", "Received", "Verified", "Copy", "Original", "Confidential", "Draft", "Rejected", "Urgent"] as const;

export const STAMP_INKS = [
  ["#c62828", "Red"],
  ["#1e40af", "Blue"],
  ["#5b21b6", "Violet"],
  ["#166534", "Green"],
] as const;

const FONT = '"Manrope Variable", "Arial Black", Arial, sans-serif';

/** Speckles of missing ink, like a real rubber stamp. Seeded so a preview and its result match. */
function rubber(c: HTMLCanvasElement, seed = 7) {
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  // Low-frequency patches plus fine grain.
  const cell = Math.max(8, Math.round(c.width / 28));
  const cols = Math.ceil(c.width / cell) + 1;
  const rows = Math.ceil(c.height / cell) + 1;
  const patch = Array.from({ length: cols * rows }, () => rnd());
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++) {
      const i = (y * c.width + x) * 4;
      if (!d[i + 3]) continue;
      // Smooth value noise: blend the four surrounding cells so worn patches have soft, round edges.
      const gx = x / cell, gy = y / cell;
      const cx0 = gx | 0, cy0 = gy | 0, fx = gx - cx0, fy = gy - cy0;
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const v = (cxx: number, cyy: number) => patch[cyy * cols + cxx];
      const top = v(cx0, cy0) + (v(cx0 + 1, cy0) - v(cx0, cy0)) * sx;
      const bot = v(cx0, cy0 + 1) + (v(cx0 + 1, cy0 + 1) - v(cx0, cy0 + 1)) * sx;
      const p = top + (bot - top) * sy;
      const grain = rnd();
      const keep = p < 0.22 ? 0.35 + (p / 0.22) * 0.65 : 1;
      d[i + 3] = Math.round(d[i + 3] * keep * (grain < 0.06 ? 0.25 : 0.85 + grain * 0.15));
    }
  ctx.putImageData(img, 0, 0);
}

/** A rectangular stamp: double border, the word, and an optional date line. */
export function drawStamp(word: string, ink: string, opts: { date?: string; texture?: boolean }): HTMLCanvasElement {
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d")!;
  const size = 120;
  const spaced = (px: number) => {
    if ("letterSpacing" in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${px}px`;
  };
  ctx.font = `800 ${size}px ${FONT}`;
  spaced(size * 0.04);
  const text = word.toUpperCase();
  const tw = ctx.measureText(text).width;
  const padX = size * 0.45, padY = size * 0.3;
  const dateH = opts.date ? size * 0.42 : 0;
  c.width = Math.ceil(tw + padX * 2);
  c.height = Math.ceil(size + padY * 2 + dateH);
  ctx.strokeStyle = ctx.fillStyle = ink;
  const r = size * 0.18;
  const box = (inset: number, lw: number) => {
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.roundRect(inset, inset, c.width - inset * 2, c.height - inset * 2, Math.max(2, r - inset / 2));
    ctx.stroke();
  };
  box(size * 0.06, size * 0.09);
  box(size * 0.17, size * 0.03);
  ctx.font = `800 ${size}px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  spaced(size * 0.04);
  ctx.fillText(text, c.width / 2, padY + size * 0.55);
  if (opts.date) {
    ctx.font = `700 ${size * 0.3}px ${FONT}`;
    spaced(0);
    ctx.fillText(opts.date, c.width / 2, padY + size + dateH * 0.45);
  }
  if (opts.texture) rubber(c, text.length * 131 + 7);
  return c;
}

/** Text set along a circle. `top` text reads left-to-right over the top, the other along the bottom. */
function arcText(ctx: CanvasRenderingContext2D, text: string, cx: number, cy: number, radius: number, top: boolean, maxAngle: number) {
  const chars = [...text];
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const spacing = ctx.measureText(" ").width * 0.25;
  const total = widths.reduce((a, b) => a + b + spacing, -spacing);
  // Shrink the font if the text would wrap too far round.
  const angle = Math.min(maxAngle, total / radius);
  const k = angle / (total / radius);
  let a = top ? -Math.PI / 2 - angle / 2 : Math.PI / 2 + angle / 2;
  for (let i = 0; i < chars.length; i++) {
    const w = (widths[i] + spacing) * k;
    const step = w / radius;
    const mid = top ? a + step / 2 : a - step / 2;
    ctx.save();
    ctx.translate(cx + Math.cos(mid) * radius, cy + Math.sin(mid) * radius);
    ctx.rotate(top ? mid + Math.PI / 2 : mid - Math.PI / 2);
    ctx.scale(k, 1);
    ctx.fillText(chars[i], 0, 0);
    ctx.restore();
    a = top ? a + step : a - step;
  }
}

/** A round company seal: name over the top, place along the bottom, a line of text in the middle. */
export function drawSeal(name: string, place: string, middle: string, ink: string, texture: boolean): HTMLCanvasElement {
  const S = 600;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const ctx = c.getContext("2d")!;
  const cx = S / 2, cy = S / 2;
  ctx.strokeStyle = ctx.fillStyle = ink;
  const ring = (r: number, lw: number) => {
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  };
  ring(S * 0.47, S * 0.022);
  ring(S * 0.44, S * 0.006);
  ring(S * 0.3, S * 0.008);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `800 ${S * 0.075}px ${FONT}`;
  const outer = (name.trim() || "Company name").toUpperCase();
  arcText(ctx, outer, cx, cy, S * 0.37, true, place.trim() ? Math.PI * 1.15 : Math.PI * 1.7);
  if (place.trim()) {
    ctx.font = `700 ${S * 0.065}px ${FONT}`;
    arcText(ctx, place.trim().toUpperCase(), cx, cy, S * 0.37, false, Math.PI * 0.6);
    // Stars between the top and bottom text.
    ctx.font = `700 ${S * 0.05}px ${FONT}`;
    for (const side of [-1, 1]) ctx.fillText("★", cx + side * S * 0.37, cy + S * 0.01);
  }
  const mid = middle.trim();
  if (mid) {
    const words = mid.toUpperCase().split(/\s+/);
    // Up to three lines, sized to fit inside the inner ring.
    const lines: string[] = [];
    for (const w of words) {
      const last = lines[lines.length - 1];
      if (last && (last + " " + w).length <= 12) lines[lines.length - 1] = last + " " + w;
      else lines.push(w);
    }
    const shown = lines.slice(0, 3);
    let size = S * 0.07;
    ctx.font = `800 ${size}px ${FONT}`;
    const widest = Math.max(...shown.map((l) => ctx.measureText(l).width));
    size = Math.min(size, (size * S * 0.48) / widest);
    ctx.font = `800 ${size}px ${FONT}`;
    shown.forEach((l, i) => ctx.fillText(l, cx, cy + (i - (shown.length - 1) / 2) * size * 1.15));
  } else {
    ctx.font = `700 ${S * 0.14}px ${FONT}`;
    ctx.fillText("★", cx, cy);
  }
  if (texture) rubber(c, outer.length * 97 + 3);
  return c;
}

type Tab = "stamp" | "seal";

export default function StampMaker({
  open,
  onClose,
  onDone,
  date,
}: {
  open: boolean;
  onClose: () => void;
  onDone: (canvas: HTMLCanvasElement, kind: Tab) => void;
  /** Today's date as the user formats it, for "Received 4 Dec 2026". */
  date: string;
}) {
  const [tab, setTab] = useState<Tab>("stamp");
  const [word, setWord] = useState<string>(STAMP_WORDS[0]);
  const [custom, setCustom] = useState("");
  const [withDate, setWithDate] = useState(true);
  const [ink, setInk] = useState<string>(STAMP_INKS[0][0]);
  const [texture, setTexture] = useState(true);
  const [company, setCompany] = useState("");
  const [place, setPlace] = useState("");
  const [middle, setMiddle] = useState("");

  // The seal is usually blue or violet; switch ink once when the tab first changes.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (tab === "seal" && ink === STAMP_INKS[0][0]) setInk(STAMP_INKS[1][0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const make = () =>
    tab === "stamp" ? drawStamp(custom.trim() || word, ink, { date: withDate ? date : undefined, texture }) : drawSeal(company, place, middle, ink, texture);

  const preview = useMemo(() => (open ? make().toDataURL("image/png") : ""), [open, tab, word, custom, withDate, ink, texture, company, place, middle, date]); // eslint-disable-line react-hooks/exhaustive-deps

  const input = "h-10 w-full rounded-lg border border-input bg-background px-3 text-[15px] text-foreground outline-none focus:ring-2 focus:ring-primary/40";

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Stamp or seal"
      description="Made on this device. Place it like a signature, then drag or resize it."
      maxWidth="sm:max-w-[600px]"
      footer={
        <div className="flex justify-end gap-2">
          <Button size="md" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button size="md" variant="primary" onClick={() => onDone(make(), tab)}>
            Use {tab === "stamp" ? "stamp" : "seal"}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div role="tablist" aria-label="Kind" className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
          {(
            [
              ["stamp", "Stamp"],
              ["seal", "Company seal"],
            ] as const
          ).map(([t, l]) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`h-9 rounded-lg text-[14px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/60 ${tab === t ? "bg-card text-foreground shadow-control" : "text-muted-foreground hover:text-foreground"}`}
            >
              {l}
            </button>
          ))}
        </div>

        <div className="flex h-36 items-center justify-center rounded-xl border border-border bg-white p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {preview && <img src={preview} alt="Preview" className="max-h-full max-w-full object-contain" />}
        </div>

        {tab === "stamp" ? (
          <>
            <div role="radiogroup" aria-label="Word" className="flex flex-wrap gap-1.5">
              {STAMP_WORDS.map((w) => (
                <Button
                  key={w}
                  role="radio"
                  aria-checked={!custom.trim() && word === w}
                  size="md"
                  variant={!custom.trim() && word === w ? "primary" : "secondary"}
                  onClick={() => {
                    setWord(w);
                    setCustom("");
                  }}
                >
                  {w}
                </Button>
              ))}
            </div>
            <label className="flex flex-col gap-1.5 text-[12px] font-medium text-muted-foreground">
              Or your own words
              <input value={custom} onChange={(e) => setCustom(e.target.value)} maxLength={24} placeholder="e.g. Checked by accounts" className={input} />
            </label>
            <label className="flex items-center gap-2 text-[13px] text-foreground">
              <input type="checkbox" checked={withDate} onChange={(e) => setWithDate(e.target.checked)} className="size-4 accent-[var(--primary)]" />
              Add today&apos;s date ({date})
            </label>
          </>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-[12px] font-medium text-muted-foreground sm:col-span-2">
              Company name
              <input data-autofocus value={company} onChange={(e) => setCompany(e.target.value)} maxLength={40} placeholder="e.g. Sharma Traders Pvt Ltd" className={input} />
            </label>
            <label className="flex flex-col gap-1.5 text-[12px] font-medium text-muted-foreground">
              City or place (bottom)
              <input value={place} onChange={(e) => setPlace(e.target.value)} maxLength={24} placeholder="e.g. New Delhi" className={input} />
            </label>
            <label className="flex flex-col gap-1.5 text-[12px] font-medium text-muted-foreground">
              Middle text
              <input value={middle} onChange={(e) => setMiddle(e.target.value)} maxLength={36} placeholder="e.g. Authorised Signatory" className={input} />
            </label>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div role="radiogroup" aria-label="Ink colour" className="flex items-center gap-2">
            <span className="text-[12px] font-medium text-muted-foreground">Ink</span>
            {STAMP_INKS.map(([c, label]) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={ink === c}
                aria-label={label}
                title={label}
                onClick={() => setInk(c)}
                className={`size-7 rounded-full border outline-none transition-transform duration-150 focus-visible:ring-2 focus-visible:ring-ring/60 ${ink === c ? "scale-110 border-foreground ring-2 ring-primary/40" : "border-border"}`}
                style={{ background: c }}
              />
            ))}
          </div>
          <label className="flex items-center gap-2 text-[13px] text-foreground">
            <input type="checkbox" checked={texture} onChange={(e) => setTexture(e.target.checked)} className="size-4 accent-[var(--primary)]" />
            Rubber stamp look
          </label>
        </div>
      </div>
    </Dialog>
  );
}
