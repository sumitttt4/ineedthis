"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Button from "@/components/_ui/button";
import { CopyButton, ErrorBanner, Field, Segmented, downloadBlob, downloadText, fieldCls, monoCls } from "./panel-shared";

/* ------------------------------------------------------------------ */
/* Color math helpers                                                  */
/* ------------------------------------------------------------------ */

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
}

function rgbToHex(r: number, g: number, b: number) {
  return (
    "#" +
    [r, g, b]
      .map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, Math.round(l * 100)];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [Math.round(h * 60), Math.round(s * 100), Math.round(l * 100)];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hn = (((h % 360) + 360) % 360) / 360;
  const sn = clamp(s, 0, 100) / 100;
  const ln = clamp(l, 0, 100) / 100;
  if (sn === 0) {
    const v = Math.round(ln * 255);
    return [v, v, v];
  }
  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;
  const hue = (t: number) => {
    const u = t < 0 ? t + 1 : t > 1 ? t - 1 : t;
    if (u < 1 / 6) return p + (q - p) * 6 * u;
    if (u < 1 / 2) return q;
    if (u < 2 / 3) return p + (q - p) * (2 / 3 - u) * 6;
    return p;
  };
  return [Math.round(hue(hn + 1 / 3) * 255), Math.round(hue(hn) * 255), Math.round(hue(hn - 1 / 3) * 255)];
}

function rgbToCmyk(r: number, g: number, b: number): [number, number, number, number] {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const k = 1 - Math.max(rn, gn, bn);
  if (k === 1) return [0, 0, 0, 100];
  return [
    Math.round(((1 - rn - k) / (1 - k)) * 100),
    Math.round(((1 - gn - k) / (1 - k)) * 100),
    Math.round(((1 - bn - k) / (1 - k)) * 100),
    Math.round(k * 100),
  ];
}

function rgbToOklch(r: number, g: number, b: number): [number, number, number] {
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  const lr = lin(r), lg = lin(g), lb = lin(b);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const C = Math.hypot(A, B);
  const H = ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360;
  return [Number(L.toFixed(3)), Number(C.toFixed(3)), Math.round(H)];
}

/* ------------------------------------------------------------------ */
/* 1. CSS Gradient Generator                                           */
/* ------------------------------------------------------------------ */

type GradStop = { color: string; pos: number };
const GRAD_PRESETS: Array<{ name: string; type: "linear" | "radial" | "conic"; angle: number; stops: GradStop[] }> = [
  { name: "Cobalt Mesh", type: "linear", angle: 135, stops: [{ color: "#1d4ed8", pos: 0 }, { color: "#6366f1", pos: 50 }, { color: "#06b6d4", pos: 100 }] },
  { name: "Sunset Glow", type: "linear", angle: 120, stops: [{ color: "#f97316", pos: 0 }, { color: "#ec4899", pos: 55 }, { color: "#8b5cf6", pos: 100 }] },
  { name: "Mint Aurora", type: "linear", angle: 145, stops: [{ color: "#10b981", pos: 0 }, { color: "#0ea5e9", pos: 100 }] },
  { name: "Midnight Ink", type: "radial", angle: 0, stops: [{ color: "#312e81", pos: 0 }, { color: "#0f172a", pos: 100 }] },
  { name: "Prism Wheel", type: "conic", angle: 45, stops: [{ color: "#ef4444", pos: 0 }, { color: "#f59e0b", pos: 25 }, { color: "#10b981", pos: 50 }, { color: "#3b82f6", pos: 75 }, { color: "#ef4444", pos: 100 }] },
];

function CssGradientGenerator() {
  const [type, setType] = useState<"linear" | "radial" | "conic">("linear");
  const [angle, setAngle] = useState(135);
  const [stops, setStops] = useState<GradStop[]>(GRAD_PRESETS[0].stops);

  const cssVal = useMemo(() => {
    const s = [...stops].sort((a, b) => a.pos - b.pos).map((x) => `${x.color} ${x.pos}%`).join(", ");
    if (type === "linear") return `linear-gradient(${angle}deg, ${s})`;
    if (type === "radial") return `radial-gradient(circle at center, ${s})`;
    return `conic-gradient(from ${angle}deg at 50% 50%, ${s})`;
  }, [type, angle, stops]);

  const cssRule = `background: ${cssVal};`;
  const twClass = `bg-[${cssVal.replace(/\s+/g, "_")}]`;

  const updateStop = (idx: number, patch: Partial<GradStop>) =>
    setStops((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));

  return (
    <div className="flex flex-col gap-4">
      <div className="h-44 w-full rounded-2xl border border-border shadow-inner" style={{ background: cssVal }} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Segmented
          label="Gradient type"
          value={type}
          onChange={setType}
          options={[
            { value: "linear", label: "Linear" },
            { value: "radial", label: "Radial" },
            { value: "conic", label: "Conic" },
          ]}
        />
        <div className="flex flex-wrap gap-1.5">
          {GRAD_PRESETS.map((p) => (
            <Button
              key={p.name}
              size="xs"
              variant="secondary"
              onClick={() => {
                setType(p.type);
                setAngle(p.angle);
                setStops(p.stops);
              }}
            >
              {p.name}
            </Button>
          ))}
        </div>
      </div>

      {type !== "radial" && (
        <Field label={`Angle: ${angle}°`}>
          <input type="range" min={0} max={360} value={angle} onChange={(e) => setAngle(Number(e.target.value))} className="w-full accent-[var(--primary)]" />
        </Field>
      )}

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-medium text-muted-foreground">Color stops</span>
          <Button
            size="xs"
            variant="secondary"
            disabled={stops.length >= 6}
            onClick={() => setStops((s) => [...s, { color: "#a855f7", pos: 50 }])}
          >
            + Add stop
          </Button>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {stops.map((st, idx) => (
            <div key={idx} className="flex items-center gap-2 rounded-lg border border-border bg-background p-2">
              <input
                type="color"
                value={st.color}
                onChange={(e) => updateStop(idx, { color: e.target.value })}
                aria-label={`Stop ${idx + 1} color`}
                className="size-8 cursor-pointer rounded border border-border bg-transparent"
              />
              <input
                value={st.color}
                onChange={(e) => updateStop(idx, { color: e.target.value })}
                className="w-24 rounded border border-input bg-card px-2 py-1 font-mono text-[12px]"
              />
              <input
                type="range"
                min={0}
                max={100}
                value={st.pos}
                onChange={(e) => updateStop(idx, { pos: Number(e.target.value) })}
                className="min-w-0 flex-1 accent-[var(--primary)]"
              />
              <span className="w-9 text-right text-[11px] tabular-nums text-muted-foreground">{st.pos}%</span>
              {stops.length > 2 && (
                <Button size="xs" variant="ghost" onClick={() => setStops((s) => s.filter((_, i) => i !== idx))}>
                  ×
                </Button>
              )}
            </div>
          ))}
        </div>
      </div>

      <Field label="CSS" aside={<CopyButton text={cssRule} label="Copy CSS" />}>
        <pre className={`${monoCls} overflow-x-auto whitespace-pre-wrap`}>{cssRule}</pre>
      </Field>
      <Field label="Tailwind arbitrary class" aside={<CopyButton text={twClass} label="Copy Tailwind" />}>
        <pre className={`${monoCls} overflow-x-auto whitespace-pre-wrap`}>{twClass}</pre>
      </Field>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Box Shadow Generator                                             */
/* ------------------------------------------------------------------ */

type ShadowLayer = { x: number; y: number; blur: number; spread: number; color: string; opacity: number; inset: boolean };

function rgbaOf(hex: string, opacity: number) {
  const rgb = hexToRgb(hex) ?? [0, 0, 0];
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${opacity.toFixed(2)})`;
}

function CssShadowGenerator() {
  const [layers, setLayers] = useState<ShadowLayer[]>([
    { x: 0, y: 12, blur: 32, spread: -6, color: "#0f172a", opacity: 0.2, inset: false },
    { x: 0, y: 4, blur: 10, spread: -2, color: "#0f172a", opacity: 0.1, inset: false },
  ]);
  const [active, setActive] = useState(0);

  const shadowValue = layers
    .map((l) => `${l.inset ? "inset " : ""}${l.x}px ${l.y}px ${l.blur}px ${l.spread}px ${rgbaOf(l.color, l.opacity)}`)
    .join(",\n  ");
  const cssCode = `box-shadow:\n  ${shadowValue};`;
  const cur = layers[Math.min(active, layers.length - 1)];

  const patch = (p: Partial<ShadowLayer>) =>
    setLayers((prev) => prev.map((l, i) => (i === active ? { ...l, ...p } : l)));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex h-52 items-center justify-center rounded-2xl border border-border bg-secondary/40 p-6">
        <div
          className="flex h-28 w-52 items-center justify-center rounded-2xl border border-border/60 bg-card text-[13px] font-medium text-foreground"
          style={{ boxShadow: layers.map((l) => `${l.inset ? "inset " : ""}${l.x}px ${l.y}px ${l.blur}px ${l.spread}px ${rgbaOf(l.color, l.opacity)}`).join(", ") }}
        >
          Shadow preview
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {layers.map((_, i) => (
          <Button key={i} size="xs" variant={active === i ? "primary" : "secondary"} onClick={() => setActive(i)}>
            Layer {i + 1}
          </Button>
        ))}
        <Button
          size="xs"
          variant="secondary"
          disabled={layers.length >= 5}
          onClick={() => {
            setLayers((prev) => [...prev, { x: 0, y: 20, blur: 40, spread: -10, color: "#000000", opacity: 0.15, inset: false }]);
            setActive(layers.length);
          }}
        >
          + Add layer
        </Button>
        {layers.length > 1 && (
          <Button
            size="xs"
            variant="ghost"
            onClick={() => {
              setLayers((prev) => prev.filter((_, i) => i !== active));
              setActive(0);
            }}
          >
            Remove layer
          </Button>
        )}
      </div>

      {cur && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={`Offset X: ${cur.x}px`}>
            <input type="range" min={-60} max={60} value={cur.x} onChange={(e) => patch({ x: Number(e.target.value) })} className="accent-[var(--primary)]" />
          </Field>
          <Field label={`Offset Y: ${cur.y}px`}>
            <input type="range" min={-60} max={60} value={cur.y} onChange={(e) => patch({ y: Number(e.target.value) })} className="accent-[var(--primary)]" />
          </Field>
          <Field label={`Blur: ${cur.blur}px`}>
            <input type="range" min={0} max={120} value={cur.blur} onChange={(e) => patch({ blur: Number(e.target.value) })} className="accent-[var(--primary)]" />
          </Field>
          <Field label={`Spread: ${cur.spread}px`}>
            <input type="range" min={-40} max={40} value={cur.spread} onChange={(e) => patch({ spread: Number(e.target.value) })} className="accent-[var(--primary)]" />
          </Field>
          <Field label={`Opacity: ${Math.round(cur.opacity * 100)}%`}>
            <input type="range" min={0} max={1} step={0.01} value={cur.opacity} onChange={(e) => patch({ opacity: Number(e.target.value) })} className="accent-[var(--primary)]" />
          </Field>
          <div className="flex items-end gap-2">
            <input type="color" value={cur.color} onChange={(e) => patch({ color: e.target.value })} className="size-9 cursor-pointer rounded border border-border" />
            <Button size="xs" variant={cur.inset ? "primary" : "secondary"} onClick={() => patch({ inset: !cur.inset })}>
              Inset: {cur.inset ? "On" : "Off"}
            </Button>
          </div>
        </div>
      )}

      <Field label="CSS" aside={<CopyButton text={cssCode} label="Copy CSS" />}>
        <pre className={`${monoCls} overflow-x-auto whitespace-pre-wrap`}>{cssCode}</pre>
      </Field>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Color Picker & Converter                                         */
/* ------------------------------------------------------------------ */

function ColorConverter() {
  const [hex, setHex] = useState("#2563EB");
  const rgb = hexToRgb(hex) ?? [37, 99, 235];
  const [h, s, l] = rgbToHsl(rgb[0], rgb[1], rgb[2]);
  const [c, m, y, k] = rgbToCmyk(rgb[0], rgb[1], rgb[2]);
  const [okL, okC, okH] = rgbToOklch(rgb[0], rgb[1], rgb[2]);

  const formats = [
    ["HEX", rgbToHex(rgb[0], rgb[1], rgb[2])],
    ["RGB", `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`],
    ["HSL", `hsl(${h}, ${s}%, ${l}%)`],
    ["OKLCH", `oklch(${okL} ${okC} ${okH})`],
    ["CMYK", `cmyk(${c}%, ${m}%, ${y}%, ${k}%)`],
  ];

  const scale = [95, 86, 75, 62, 50, 40, 32, 24, 17, 11].map((lightness) => {
    const [r, g, b] = hslToRgb(h, s, lightness);
    return rgbToHex(r, g, b);
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="color"
          value={rgbToHex(rgb[0], rgb[1], rgb[2])}
          onChange={(e) => setHex(e.target.value.toUpperCase())}
          aria-label="Pick color"
          className="h-14 w-20 cursor-pointer rounded-xl border border-border bg-transparent"
        />
        <div className="min-w-0 flex-1">
          <Field label="HEX color">
            <input value={hex} onChange={(e) => setHex(e.target.value)} className={monoCls} placeholder="#2563EB" />
          </Field>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {formats.map(([label, val]) => (
          <div key={label} className="flex items-center justify-between gap-2 overflow-hidden rounded-xl border border-border bg-background px-3 py-2">
            <div className="min-w-0 flex-1">
              <span className="block text-[11px] font-medium text-muted-foreground">{label}</span>
              <code className="block truncate font-mono text-[13px] text-foreground" title={val}>{val}</code>
            </div>
            <div className="shrink-0">
              <CopyButton text={val} />
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-[12px] font-medium text-muted-foreground">Shades & tints (click to select)</span>
        <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
          {scale.map((sw, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setHex(sw)}
              className="group flex flex-col overflow-hidden rounded-lg border border-border text-left"
              title={sw}
            >
              <span className="h-10 w-full" style={{ background: sw }} />
              <span className="px-1 py-1 text-center font-mono text-[10px] text-muted-foreground group-hover:text-foreground">
                {sw.slice(1)}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 4. Color Palette Generator                                          */
/* ------------------------------------------------------------------ */

type Harmony = "analogous" | "complementary" | "triadic" | "split" | "monochromatic";

function makeHarmony(baseHex: string, mode: Harmony): string[] {
  const rgb = hexToRgb(baseHex) ?? [37, 99, 235];
  const [h, s, l] = rgbToHsl(rgb[0], rgb[1], rgb[2]);
  const at = (dh: number, ds = 0, dl = 0) => {
    const [r, g, b] = hslToRgb(h + dh, clamp(s + ds, 12, 96), clamp(l + dl, 12, 88));
    return rgbToHex(r, g, b);
  };
  switch (mode) {
    case "analogous":
      return [at(-36), at(-18), at(0), at(18), at(36)];
    case "complementary":
      return [at(0, -10, 18), at(0), at(0, 0, -16), at(180, 0, 10), at(180)];
    case "triadic":
      return [at(0), at(120), at(240), at(120, -15, 20), at(240, -15, -15)];
    case "split":
      return [at(0), at(150), at(210), at(0, -20, 22), at(180, -10, -18)];
    case "monochromatic":
      return [at(0, -15, 32), at(0, -8, 16), at(0), at(0, 6, -14), at(0, 10, -28)];
  }
}

function ColorPaletteGenerator() {
  const [base, setBase] = useState("#2563EB");
  const [mode, setMode] = useState<Harmony>("analogous");
  const [locked, setLocked] = useState<Record<number, string>>({});

  const generated = useMemo(() => makeHarmony(base, mode), [base, mode]);
  const colors = generated.map((c, i) => locked[i] ?? c);

  const randomize = () => {
    const h = Math.floor(Math.random() * 360);
    const s = 55 + Math.floor(Math.random() * 35);
    const l = 42 + Math.floor(Math.random() * 18);
    const [r, g, b] = hslToRgb(h, s, l);
    setBase(rgbToHex(r, g, b));
  };

  const cssVars = `:root {\n${colors.map((c, i) => `  --color-${i + 1}: ${c};`).join("\n")}\n}`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <input type="color" value={base} onChange={(e) => setBase(e.target.value.toUpperCase())} className="size-9 cursor-pointer rounded-lg border border-border" />
        <Segmented
          label="Harmony"
          value={mode}
          onChange={setMode}
          options={[
            { value: "analogous", label: "Analogous" },
            { value: "complementary", label: "Complementary" },
            { value: "triadic", label: "Triadic" },
            { value: "split", label: "Split" },
            { value: "monochromatic", label: "Mono" },
          ]}
        />
        <Button size="xs" variant="primary" onClick={randomize}>
          Randomize
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5">
        {colors.map((c, i) => {
          const isLocked = i in locked;
          return (
            <div key={i} className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card">
              <div className="h-28 w-full" style={{ background: c }} />
              <div className="flex flex-col gap-1.5 p-2.5">
                <code className="truncate font-mono text-[12.5px] font-semibold text-foreground">{c}</code>
                <div className="flex flex-wrap items-center gap-1">
                  <CopyButton text={c} />
                  <Button
                    size="xs"
                    variant={isLocked ? "primary" : "ghost"}
                    onClick={() =>
                      setLocked((prev) => {
                        const next = { ...prev };
                        if (isLocked) delete next[i];
                        else next[i] = c;
                        return next;
                      })
                    }
                  >
                    {isLocked ? "Locked" : "Lock"}
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <Field label="CSS Variables" aside={<CopyButton text={cssVars} label="Copy CSS" />}>
        <pre className={`${monoCls} overflow-x-auto`}>{cssVars}</pre>
      </Field>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 5. Border Radius & Blob Generator                                   */
/* ------------------------------------------------------------------ */

function BorderRadiusGenerator() {
  const [blob, setBlob] = useState(false);
  const [r, setR] = useState([24, 24, 24, 24, 50, 50, 50, 50]);
  const radiusCss = blob
    ? `${r[0]}% ${r[1]}% ${r[2]}% ${r[3]}% / ${r[4]}% ${r[5]}% ${r[6]}% ${r[7]}%`
    : `${r[0]}px ${r[1]}px ${r[2]}px ${r[3]}px`;

  const setAt = (idx: number, val: number) => setR((prev) => prev.map((x, i) => (i === idx ? val : x)));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <Segmented
          label="Mode"
          value={blob ? "blob" : "corners"}
          onChange={(v) => {
            const isBlob = v === "blob";
            setBlob(isBlob);
            setR(isBlob ? [62, 38, 46, 54, 58, 42, 65, 35] : [24, 24, 24, 24, 50, 50, 50, 50]);
          }}
          options={[
            { value: "corners", label: "4 Corners (px)" },
            { value: "blob", label: "Organic Blob (%)" },
          ]}
        />
        {blob && (
          <Button
            size="xs"
            variant="secondary"
            onClick={() => setR(Array.from({ length: 8 }, () => 25 + Math.floor(Math.random() * 55)))}
          >
            Random blob
          </Button>
        )}
      </div>

      <div className="flex h-52 items-center justify-center rounded-2xl border border-border bg-secondary/30 p-6">
        <div
          className="size-36 bg-gradient-to-br from-primary to-indigo-400 shadow-lg transition-[border-radius] duration-150"
          style={{ borderRadius: radiusCss }}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {(blob ? ["Top-left X", "Top-right X", "Bottom-right X", "Bottom-left X", "Top-left Y", "Top-right Y", "Bottom-right Y", "Bottom-left Y"] : ["Top-left", "Top-right", "Bottom-right", "Bottom-left"]).map((lbl, idx) => (
          <Field key={lbl} label={`${lbl}: ${r[idx]}${blob ? "%" : "px"}`}>
            <input
              type="range"
              min={0}
              max={blob ? 100 : 120}
              value={r[idx]}
              onChange={(e) => setAt(idx, Number(e.target.value))}
              className="accent-[var(--primary)]"
            />
          </Field>
        ))}
      </div>

      <Field label="CSS" aside={<CopyButton text={`border-radius: ${radiusCss};`} label="Copy CSS" />}>
        <pre className={`${monoCls} overflow-x-auto`}>{`border-radius: ${radiusCss};`}</pre>
      </Field>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 6. Typography Scale Generator                                       */
/* ------------------------------------------------------------------ */

const TYPE_RATIOS = [
  { name: "Minor Second", val: 1.067 },
  { name: "Major Second", val: 1.125 },
  { name: "Minor Third", val: 1.2 },
  { name: "Major Third", val: 1.25 },
  { name: "Perfect Fourth", val: 1.333 },
  { name: "Golden Ratio", val: 1.618 },
];

function TypeScaleGenerator() {
  const [basePx, setBasePx] = useState(16);
  const [ratio, setRatio] = useState(1.25);
  const [sample, setSample] = useState("Fast, private tools right in your browser.");

  const steps = useMemo(() => {
    const names = ["xs", "sm", "base", "lg", "xl", "2xl", "3xl", "4xl"];
    return names.map((name, idx) => {
      const power = idx - 2;
      const px = basePx * Math.pow(ratio, power);
      return { name, px: Number(px.toFixed(2)), rem: Number((px / 16).toFixed(3)) };
    });
  }, [basePx, ratio]);

  const cssOut = `:root {\n${steps.map((s) => `  --text-${s.name}: ${s.rem}rem; /* ${s.px}px */`).join("\n")}\n}`;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={`Base size: ${basePx}px`}>
          <input type="range" min={12} max={24} value={basePx} onChange={(e) => setBasePx(Number(e.target.value))} className="accent-[var(--primary)]" />
        </Field>
        <Field label="Scale ratio">
          <select value={ratio} onChange={(e) => setRatio(Number(e.target.value))} className={fieldCls}>
            {TYPE_RATIOS.map((r) => (
              <option key={r.name} value={r.val}>
                {r.name} ({r.val})
              </option>
            ))}
          </select>
        </Field>
        <Field label="Preview text">
          <input value={sample} onChange={(e) => setSample(e.target.value)} className={fieldCls} />
        </Field>
      </div>

      <div className="flex flex-col divide-y divide-border overflow-hidden rounded-xl border border-border bg-background">
        {[...steps].reverse().map((st) => (
          <div key={st.name} className="flex items-baseline gap-4 px-4 py-2.5">
            <span className="w-24 shrink-0 font-mono text-[11px] text-muted-foreground">
              {st.name} · {st.px}px
            </span>
            <p className="min-w-0 truncate font-semibold tracking-tight text-foreground" style={{ fontSize: `${Math.min(st.px, 64)}px`, lineHeight: 1.2 }}>
              {sample || "Sample text"}
            </p>
          </div>
        ))}
      </div>

      <Field label="CSS Custom Properties" aside={<CopyButton text={cssOut} label="Copy CSS" />}>
        <pre className={`${monoCls} overflow-x-auto`}>{cssOut}</pre>
      </Field>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 7. SVG Viewer & Optimizer                                           */
/* ------------------------------------------------------------------ */

const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
  <!-- Sample icon -->
  <rect x="10" y="10" width="100" height="100" rx="24" fill="#2563eb" />
  <path d="M40 62 L54 76 L82 44" fill="none" stroke="#ffffff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" />
</svg>`;

function optimizeSvgString(raw: string): string {
  return raw
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\?xml[\s\S]*?\?>/gi, "")
    .replace(/<!DOCTYPE[\s\S]*?>/gi, "")
    .replace(/\s+(xmlns:(inkscape|sodipodi|sketch|xlink)="[^"]*")/gi, "")
    .replace(/\s+/g, " ")
    .replace(/>\s+</g, "><")
    .trim();
}

function SvgViewerOptimizer() {
  const [svg, setSvg] = useState(SAMPLE_SVG);
  const [bg, setBg] = useState<"checker" | "light" | "dark">("checker");
  const [scale, setScale] = useState(2);
  const [err, setErr] = useState("");

  const optimized = useMemo(() => optimizeSvgString(svg), [svg]);
  const savedPct = svg.length ? Math.max(0, Math.round(((svg.length - optimized.length) / svg.length) * 100)) : 0;
  const dataUri = useMemo(() => `data:image/svg+xml;utf8,${encodeURIComponent(optimized)}`, [optimized]);

  const exportPng = async () => {
    setErr("");
    try {
      const blob = new Blob([optimized], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      await new Promise<void>((res, rej) => {
        img.onload = () => res();
        img.onerror = () => rej(new Error("Could not render this SVG. Ensure it has valid <svg> markup and xmlns."));
        img.src = url;
      });
      const w = Math.max(16, (img.naturalWidth || 512) * scale);
      const h = Math.max(16, (img.naturalHeight || 512) * scale);
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d")!;
      ctx.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      c.toBlob((b) => b && downloadBlob(b, `icon-${w}x${h}.png`), "image/png");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "SVG export failed.");
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <input
          type="file"
          accept=".svg,image/svg+xml"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (f) setSvg(await f.text());
          }}
          className="text-[12px] text-muted-foreground file:mr-2 file:rounded-md file:border file:border-border file:bg-secondary file:px-2.5 file:py-1 file:text-foreground"
        />
        <Segmented
          label="Canvas background"
          value={bg}
          onChange={setBg}
          options={[
            { value: "checker", label: "Checker" },
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
          ]}
        />
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <Field label="SVG markup">
          <textarea value={svg} onChange={(e) => setSvg(e.target.value)} rows={10} spellCheck={false} className={monoCls} />
        </Field>
        <div
          className={`flex min-h-[220px] items-center justify-center overflow-hidden rounded-xl border border-border p-6 ${
            bg === "light"
              ? "bg-white"
              : bg === "dark"
                ? "bg-zinc-950"
                : "bg-[repeating-conic-gradient(var(--muted)_0_25%,transparent_0_50%)] bg-[length:16px_16px]"
          }`}
        >
          {/* Render via data URI in <img> so scripts inside untrusted SVGs can never execute */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={dataUri} alt="SVG preview" className="max-h-52 max-w-full object-contain" />
        </div>
      </div>

      <ErrorBanner message={err} />

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-secondary/30 px-3 py-2 text-[12px]">
        <span className="tabular-nums text-muted-foreground">
          Original: {svg.length} B → Optimized: {optimized.length} B ({savedPct}% smaller)
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          <CopyButton text={optimized} label="Copy optimized SVG" />
          <CopyButton text={dataUri} label="Copy Data URI" />
          <Button size="xs" variant="secondary" onClick={() => downloadText(optimized, "optimized.svg", "image/svg+xml")}>
            Download SVG
          </Button>
          <select value={scale} onChange={(e) => setScale(Number(e.target.value))} className="h-7 rounded-md border border-input bg-background px-1.5 text-[12px]">
            <option value={1}>1×</option>
            <option value={2}>2×</option>
            <option value={4}>4×</option>
          </select>
          <Button size="xs" variant="primary" onClick={exportPng}>
            Export PNG
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 8. Social Media Image Resizer                                       */
/* ------------------------------------------------------------------ */

const SOCIAL_PRESETS = [
  { id: "ig-post", label: "Instagram Post", w: 1080, h: 1080 },
  { id: "ig-portrait", label: "Instagram Portrait", w: 1080, h: 1350 },
  { id: "ig-story", label: "Instagram / TikTok Story", w: 1080, h: 1920 },
  { id: "x-post", label: "X / Twitter Post", w: 1600, h: 900 },
  { id: "x-header", label: "X / Twitter Header", w: 1500, h: 500 },
  { id: "li-post", label: "LinkedIn Post", w: 1200, h: 627 },
  { id: "li-banner", label: "LinkedIn Banner", w: 1584, h: 396 },
  { id: "yt-thumb", label: "YouTube Thumbnail", w: 1280, h: 720 },
  { id: "og-card", label: "Open Graph (OG) Card", w: 1200, h: 630 },
];

function SocialImageResizer({ initialFiles }: { initialFiles?: File[] }) {
  const [file, setFile] = useState<File | null>(initialFiles?.[0] ?? null);
  const [presetId, setPresetId] = useState("ig-post");
  const [fit, setFit] = useState<"cover" | "contain" | "blur">("blur");
  const [bgColor, setBgColor] = useState("#0f172a");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const preset = SOCIAL_PRESETS.find((p) => p.id === presetId) ?? SOCIAL_PRESETS[0];

  useEffect(() => {
    if (!file || !canvasRef.current) return;
    let live = true;
    createImageBitmap(file).then((bmp) => {
      if (!live || !canvasRef.current) return;
      const c = canvasRef.current;
      c.width = preset.w;
      c.height = preset.h;
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, c.width, c.height);

      if (fit === "blur") {
        const sCover = Math.max(c.width / bmp.width, c.height / bmp.height);
        ctx.save();
        ctx.filter = "blur(28px) brightness(0.85)";
        ctx.drawImage(bmp, (c.width - bmp.width * sCover) / 2, (c.height - bmp.height * sCover) / 2, bmp.width * sCover, bmp.height * sCover);
        ctx.restore();
      }
      const s = fit === "cover" ? Math.max(c.width / bmp.width, c.height / bmp.height) : Math.min(c.width / bmp.width, c.height / bmp.height);
      const dw = bmp.width * s;
      const dh = bmp.height * s;
      ctx.drawImage(bmp, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh);
      bmp.close();
    });
    return () => {
      live = false;
    };
  }, [file, preset, fit, bgColor]);

  const save = (mime: "image/png" | "image/jpeg") => {
    canvasRef.current?.toBlob(
      (b) => b && downloadBlob(b, `${preset.id}-${preset.w}x${preset.h}.${mime === "image/png" ? "png" : "jpg"}`),
      mime,
      0.92
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="file"
          accept="image/*"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="text-[12px] text-muted-foreground file:mr-2 file:rounded-md file:border file:border-border file:bg-secondary file:px-2.5 file:py-1 file:text-foreground"
        />
        <Segmented
          label="Fit mode"
          value={fit}
          onChange={setFit}
          options={[
            { value: "blur", label: "Blur fill" },
            { value: "cover", label: "Fill & crop" },
            { value: "contain", label: "Fit with color" },
          ]}
        />
        {fit === "contain" && (
          <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="size-8 cursor-pointer rounded border border-border" />
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {SOCIAL_PRESETS.map((p) => (
          <Button key={p.id} size="xs" variant={presetId === p.id ? "primary" : "secondary"} onClick={() => setPresetId(p.id)}>
            {p.label} ({p.w}×{p.h})
          </Button>
        ))}
      </div>

      <div className="flex min-h-[220px] items-center justify-center rounded-xl border border-border bg-secondary/30 p-4">
        {file ? (
          <canvas ref={canvasRef} className="max-h-80 max-w-full rounded-lg shadow-md" />
        ) : (
          <p className="text-[13px] text-muted-foreground">Choose an image above to resize it for {preset.label} ({preset.w}×{preset.h}px).</p>
        )}
      </div>

      <div className="flex justify-end gap-2">
        <Button size="sm" variant="secondary" disabled={!file} onClick={() => save("image/jpeg")}>
          Download JPG
        </Button>
        <Button size="sm" variant="primary" disabled={!file} onClick={() => save("image/png")}>
          Download PNG
        </Button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 9. Code to Image Studio                                             */
/* ------------------------------------------------------------------ */

const CODE_THEMES: Record<string, { bg: [string, string]; card: string; text: string; kw: string; str: string; num: string; comment: string }> = {
  cobalt: { bg: ["#1d4ed8", "#06b6d4"], card: "#0b1120", text: "#e2e8f0", kw: "#60a5fa", str: "#34d399", num: "#fbbf24", comment: "#64748b" },
  sunset: { bg: ["#f97316", "#db2777"], card: "#18181b", text: "#f4f4f5", kw: "#f472b6", str: "#a3e635", num: "#fb923c", comment: "#71717a" },
  emerald: { bg: ["#059669", "#0f766e"], card: "#090d16", text: "#ecfdf5", kw: "#34d399", str: "#fde047", num: "#38bdf8", comment: "#6b7280" },
  paper: { bg: ["#e2e8f0", "#cbd5e1"], card: "#ffffff", text: "#0f172a", kw: "#2563eb", str: "#059669", num: "#d97706", comment: "#94a3b8" },
};

const KW_RE = /\b(const|let|var|function|return|async|await|import|from|export|default|if|else|for|while|class|interface|type|def|SELECT|FROM|WHERE|JOIN|ORDER|BY|true|false|null|undefined)\b/g;

function tokenizeLine(line: string): Array<{ text: string; kind: "text" | "kw" | "str" | "num" | "comment" }> {
  const commentIdx = line.indexOf("//");
  const codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line;
  const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : "";
  const out: Array<{ text: string; kind: "text" | "kw" | "str" | "num" | "comment" }> = [];
  const regex = /("[^"]*"|'[^']*'|`[^`]*`|\b\d+(?:\.\d+)?\b|\b(?:const|let|var|function|return|async|await|import|from|export|default|if|else|for|while|class|interface|type|def|SELECT|FROM|WHERE|JOIN|true|false|null)\b)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(codePart)) !== null) {
    if (m.index > last) out.push({ text: codePart.slice(last, m.index), kind: "text" });
    const tok = m[0];
    const kind = /^["'`]/.test(tok) ? "str" : /^\d/.test(tok) ? "num" : KW_RE.test(tok) ? "kw" : "text";
    KW_RE.lastIndex = 0;
    out.push({ text: tok, kind });
    last = m.index + tok.length;
  }
  if (last < codePart.length) out.push({ text: codePart.slice(last), kind: "text" });
  if (commentPart) out.push({ text: commentPart, kind: "comment" });
  return out;
}

function CodeToImage() {
  const [code, setCode] = useState(`// Zero-upload local file hashing\nexport async function sha256(file: File) {\n  const buf = await file.arrayBuffer();\n  const hash = await crypto.subtle.digest("SHA-256", buf);\n  return [...new Uint8Array(hash)]\n    .map((b) => b.toString(16).padStart(2, "0"))\n    .join("");\n}`);
  const [title, setTitle] = useState("hash.ts");
  const [themeKey, setThemeKey] = useState<keyof typeof CODE_THEMES>("cobalt");
  const [padding, setPadding] = useState(48);
  const [fontSize, setFontSize] = useState(15);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const theme = CODE_THEMES[themeKey];
    const lines = code.replace(/\t/g, "  ").split("\n");
    const scale = 2;
    const lineH = Math.round(fontSize * 1.6);
    const ctx = c.getContext("2d")!;
    ctx.font = `500 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    const maxLineW = Math.max(320, ...lines.map((l) => ctx.measureText(l).width));
    const cardW = Math.ceil(maxLineW + 72);
    const headerH = 42;
    const cardH = headerH + lines.length * lineH + 28;
    const W = cardW + padding * 2;
    const H = cardH + padding * 2;

    c.width = W * scale;
    c.height = H * scale;
    ctx.scale(scale, scale);

    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, theme.bg[0]);
    grad.addColorStop(1, theme.bg[1]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.35)";
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 14;
    ctx.beginPath();
    ctx.roundRect(padding, padding, cardW, cardH, 16);
    ctx.fillStyle = theme.card;
    ctx.fill();
    ctx.restore();

    // Window dots
    const dotY = padding + 21;
    ["#ef4444", "#f59e0b", "#22c55e"].forEach((col, i) => {
      ctx.beginPath();
      ctx.arc(padding + 22 + i * 18, dotY, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
    });

    if (title.trim()) {
      ctx.font = "500 12px system-ui, sans-serif";
      ctx.fillStyle = theme.comment;
      ctx.textAlign = "center";
      ctx.fillText(title, padding + cardW / 2, dotY + 4);
      ctx.textAlign = "left";
    }

    ctx.font = `500 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    lines.forEach((line, idx) => {
      let x = padding + 28;
      const y = padding + headerH + 14 + idx * lineH;
      for (const tok of tokenizeLine(line)) {
        ctx.fillStyle = theme[tok.kind];
        ctx.fillText(tok.text, x, y);
        x += ctx.measureText(tok.text).width;
      }
    });
  }, [code, title, themeKey, padding, fontSize]);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Window title">
          <input value={title} onChange={(e) => setTitle(e.target.value)} className={fieldCls} />
        </Field>
        <Field label={`Padding: ${padding}px`}>
          <input type="range" min={16} max={96} value={padding} onChange={(e) => setPadding(Number(e.target.value))} className="accent-[var(--primary)]" />
        </Field>
        <Field label={`Font size: ${fontSize}px`}>
          <input type="range" min={12} max={22} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} className="accent-[var(--primary)]" />
        </Field>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Segmented
          label="Theme"
          value={themeKey}
          onChange={setThemeKey}
          options={Object.keys(CODE_THEMES).map((k) => ({ value: k as keyof typeof CODE_THEMES, label: k[0].toUpperCase() + k.slice(1) }))}
        />
        <Button
          size="xs"
          variant="primary"
          onClick={() => canvasRef.current?.toBlob((b) => b && downloadBlob(b, `${(title || "code").replace(/\W+/g, "-")}.png`), "image/png")}
        >
          Download PNG (2×)
        </Button>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <Field label="Code">
          <textarea value={code} onChange={(e) => setCode(e.target.value)} rows={10} spellCheck={false} className={monoCls} />
        </Field>
        <div className="flex items-center justify-center overflow-auto rounded-xl border border-border bg-secondary/30 p-3">
          <canvas ref={canvasRef} className="max-h-80 max-w-full rounded-lg" />
        </div>
      </div>
    </div>
  );
}

export const DESIGN_PANEL_TOOLS = {
  "css-gradient-generator": CssGradientGenerator,
  "css-shadow-generator": CssShadowGenerator,
  "color-converter": ColorConverter,
  "color-palette-generator": ColorPaletteGenerator,
  "border-radius-generator": BorderRadiusGenerator,
  "type-scale-generator": TypeScaleGenerator,
  "svg-viewer-optimizer": SvgViewerOptimizer,
  "social-image-resizer": SocialImageResizer,
  "code-to-image": CodeToImage,
};
