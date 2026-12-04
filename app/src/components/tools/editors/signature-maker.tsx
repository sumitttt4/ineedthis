"use client";

/**
 * Make a signature (or initials) three ways: type it in a normal or handwriting style, draw it,
 * or upload a photo of one. The result is a tightly cropped, transparent canvas ready to place.
 */
import { useEffect, useRef, useState } from "react";
import "@fontsource/dancing-script/latin-600.css";
import "@fontsource/great-vibes/latin-400.css";
import "@fontsource/caveat/latin-600.css";
import "@fontsource/libre-baskerville/latin-400-italic.css";
import "@fontsource/sacramento/latin-400.css";
import "@fontsource/allura/latin-400.css";
import "@fontsource/alex-brush/latin-400.css";
import "@fontsource/satisfy/latin-400.css";
import "@fontsource/homemade-apple/latin-400.css";
import "@fontsource/mr-dafoe/latin-400.css";
import "@fontsource/la-belle-aurore/latin-400.css";
import "@fontsource/herr-von-muellerhoff/latin-400.css";
import "@fontsource/yellowtail/latin-400.css";
import "@fontsource/cedarville-cursive/latin-400.css";
import "@fontsource/kalam/latin-400.css";
import "@fontsource/kalam/devanagari-400.css";
import { Camera, Eraser, ImageUp, PenLine, Type } from "lucide-react";
import Button from "@/components/_ui/button";
import Dialog from "@/components/_ui/dialog";
import { toast } from "@/components/_ui/toaster";

export type SignatureKind = "signature" | "initials";

/** Typed styles. Normal and Formal come first: plenty of people sign documents with plain type. */
export const SIGN_STYLES = [
  { id: "normal", label: "Normal", font: '"Manrope Variable", system-ui, sans-serif', weight: 600, italic: false },
  { id: "formal", label: "Formal", font: '"Libre Baskerville", Georgia, serif', weight: 400, italic: true },
  { id: "script", label: "Script", font: '"Dancing Script", cursive', weight: 600, italic: false },
  { id: "elegant", label: "Elegant", font: '"Great Vibes", cursive', weight: 400, italic: false },
  { id: "marker", label: "Marker", font: '"Caveat", cursive', weight: 600, italic: false },
  { id: "signature", label: "Signature", font: '"Herr Von Muellerhoff", cursive', weight: 400, italic: false, preview: 1.3 },
  { id: "flowing", label: "Flowing", font: '"Allura", cursive', weight: 400, italic: false },
  { id: "slim", label: "Slim", font: '"Sacramento", cursive', weight: 400, italic: false },
  { id: "brush", label: "Brush", font: '"Alex Brush", cursive', weight: 400, italic: false },
  { id: "sweep", label: "Bold sweep", font: '"Mr Dafoe", cursive', weight: 400, italic: false },
  { id: "quick", label: "Quick", font: '"La Belle Aurore", cursive', weight: 400, italic: false },
  { id: "pen", label: "Ink pen", font: '"Homemade Apple", cursive', weight: 400, italic: false, preview: 0.72 },
  { id: "casual", label: "Casual", font: '"Satisfy", cursive', weight: 400, italic: false },
  { id: "retro", label: "Retro", font: '"Yellowtail", cursive', weight: 400, italic: false },
  { id: "school", label: "Schoolbook", font: '"Cedarville Cursive", cursive', weight: 400, italic: false },
  { id: "hindi", label: "Hand · हिंदी", font: '"Kalam", cursive', weight: 400, italic: false },
] as const;
export type SignStyleId = (typeof SIGN_STYLES)[number]["id"];

/** Hindi names: put the style that has Devanagari letters first (the others fall back to plain type). */
const hasDevanagari = (t: string) => /[\u0900-\u097F]/.test(t);
const stylesFor = (t: string) => (hasDevanagari(t) ? [...SIGN_STYLES].sort((a, b) => Number(b.id === "hindi") - Number(a.id === "hindi")) : SIGN_STYLES);

export const INKS = [
  ["#111827", "Black"],
  ["#1d4ed8", "Blue"],
  ["#b91c1c", "Red"],
] as const;

type Mode = "type" | "draw" | "upload";

/** Crop a canvas to its non-transparent pixels, with a little padding. */
function trim(c: HTMLCanvasElement, pad = 8): HTMLCanvasElement | null {
  const ctx = c.getContext("2d")!;
  const { data, width, height } = ctx.getImageData(0, 0, c.width, c.height);
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 8) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return null;
  x0 = Math.max(0, x0 - pad);
  y0 = Math.max(0, y0 - pad);
  x1 = Math.min(width - 1, x1 + pad);
  y1 = Math.min(height - 1, y1 + pad);
  const out = document.createElement("canvas");
  out.width = x1 - x0 + 1;
  out.height = y1 - y0 + 1;
  out.getContext("2d")!.drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

/** Render typed text as a high-resolution signature. */
export async function typedSignature(text: string, styleId: SignStyleId, ink: string, slant = 0): Promise<HTMLCanvasElement | null> {
  const style = SIGN_STYLES.find((s) => s.id === styleId) ?? SIGN_STYLES[0];
  const px = 160;
  const spec = `${style.italic ? "italic " : ""}${style.weight} ${px}px ${style.font}`;
  try {
    await document.fonts.load(spec, text);
  } catch {
    // Falls back to the next font in the stack.
  }
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d")!;
  ctx.font = spec;
  ctx.textBaseline = "alphabetic";
  // Handwriting fonts swash past their advance width, so size the canvas from the real ink bounds.
  const m = ctx.measureText(text);
  const left = Math.max(m.actualBoundingBoxLeft || 0, 0);
  const right = Math.max(m.actualBoundingBoxRight || 0, m.width);
  const up = Math.max(m.actualBoundingBoxAscent || 0, px);
  const down = Math.max(m.actualBoundingBoxDescent || 0, px * 0.4);
  const pad = px * 0.3;
  // A forward lean: shear the text right by tan(slant) per unit of height above the baseline.
  const k = Math.tan((slant * Math.PI) / 180);
  const lean = Math.abs(k) * (up + down);
  c.width = Math.ceil(left + right + pad * 2 + lean);
  c.height = Math.ceil(up + down + pad * 2);
  ctx.font = spec;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = ink;
  // Room on the left for whatever the shear pushes left: descenders leaning forward, ascenders leaning back.
  const bx = pad + left + (k > 0 ? k * down : -k * up), by = pad + up;
  ctx.setTransform(1, 0, -k, 1, k * by, 0);
  ctx.fillText(text, bx, by);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return trim(c, 12);
}

/**
 * A photo or scan of a signature: the paper (even with shadows across it) turns transparent, ink
 * keeps its colour (or takes `ink`), and dark blobs at the photo's edge, like a table, are removed.
 */
async function uploadedSignature(file: File, recolor: string | null): Promise<HTMLCanvasElement | null> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  const { background } = await import("@/lib/scan");
  const paper = background(c);
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  const W = c.width, H = c.height;
  const rgb = recolor ? [parseInt(recolor.slice(1, 3), 16), parseInt(recolor.slice(3, 5), 16), parseInt(recolor.slice(5, 7), 16)] : null;
  for (let p = 0, i = 0; i < d.length; p++, i += 4) {
    const bg = Math.max(60, paper[p]);
    const r = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / bg;
    // Lighting evened out: paper ≈ 1, ink well below. A soft ramp keeps stroke edges smooth.
    const alpha = Math.max(0, Math.min(1, (0.8 - r) / 0.28));
    // Faint tints (a blurred table edge, paper texture) aren't ink.
    d[i + 3] = alpha < 0.22 ? 0 : Math.round(d[i + 3] * alpha);
    if (rgb) [d[i], d[i + 1], d[i + 2]] = rgb;
    else
      for (let j = 0; j < 3; j++) {
        // Deepen the ink a little so a pale biro photo still reads as ink.
        const v = d[i + j] / bg;
        d[i + j] = Math.max(0, Math.min(255, (v - 0.12) * 255 * 0.8));
      }
  }
  // Remove solid shapes touching the photo's edge (a table, a shadow, a finger): signatures are thin
  // strokes, so anything that fills much of its own box isn't one.
  const seen = new Uint8Array(W * H);
  const stack: number[] = [];
  const visit = (start: number) => {
    if (seen[start] || d[start * 4 + 3] < 40) return;
    const pix: number[] = [];
    let x0 = W, y0 = H, x1 = 0, y1 = 0;
    stack.push(start);
    seen[start] = 1;
    while (stack.length) {
      const q = stack.pop()!;
      pix.push(q);
      const x = q % W, y = (q / W) | 0;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      const nb = [x > 0 ? q - 1 : -1, x < W - 1 ? q + 1 : -1, y > 0 ? q - W : -1, y < H - 1 ? q + W : -1];
      for (const n of nb) {
        if (n >= 0 && !seen[n] && d[n * 4 + 3] >= 40) {
          seen[n] = 1;
          stack.push(n);
        }
      }
    }
    const density = pix.length / ((x1 - x0 + 1) * (y1 - y0 + 1));
    if (density > 0.3 && pix.length > W * H * 0.002) for (const q of pix) d[q * 4 + 3] = 0;
  };
  for (let x = 0; x < W; x++) {
    visit(x);
    visit((H - 1) * W + x);
  }
  for (let y = 0; y < H; y++) {
    visit(y * W);
    visit(y * W + W - 1);
  }
  ctx.putImageData(img, 0, 0);
  return trim(c, 10);
}

function DrawPad({ ink, onChange }: { ink: string; onChange: (c: HTMLCanvasElement | null) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const last = useRef<[number, number, number] | null>(null);
  const empty = useRef(true);

  /** Match the pad's pixel shape to its shape on screen (taller on phones) so strokes aren't stretched. */
  const fit = () => {
    const c = ref.current!;
    const r = c.getBoundingClientRect();
    c.width = 1200;
    c.height = Math.round(1200 * (r.height && r.width ? r.height / r.width : 1 / 3));
  };
  useEffect(fit, []);

  const point = (e: React.PointerEvent): [number, number, number] => {
    const c = ref.current!;
    const r = c.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * c.width, ((e.clientY - r.top) / r.height) * c.height, e.pressure || 0.5];
  };

  const line = (a: [number, number, number], b: [number, number, number]) => {
    const ctx = ref.current!.getContext("2d")!;
    // Faster strokes come out a little thinner, like a real pen.
    const speed = Math.hypot(b[0] - a[0], b[1] - a[1]);
    ctx.lineWidth = Math.max(3, Math.min(9, 9 - speed * 0.08)) * (0.6 + b[2] * 0.8);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = ink;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
  };

  const finish = () => {
    last.current = null;
    if (!empty.current) onChange(trim(ref.current!, 10));
  };

  const clear = () => {
    const c = ref.current!;
    c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    empty.current = true;
    onChange(null);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="relative rounded-xl border border-border bg-white">
        <canvas
          ref={ref}
          aria-label="Signature drawing pad. Draw with your mouse, finger or stylus."
          role="img"
          className="block aspect-[2/1] w-full touch-none cursor-crosshair rounded-xl sm:aspect-[3/1]"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            // It may have been hidden (zero size) when it mounted.
            if (empty.current) fit();
            last.current = point(e);
            const p = last.current;
            line(p, [p[0] + 0.1, p[1] + 0.1, p[2]]);
            empty.current = false;
          }}
          onPointerMove={(e) => {
            if (!last.current) return;
            const p = point(e);
            line(last.current, p);
            last.current = p;
          }}
          onPointerUp={finish}
          onPointerCancel={finish}
        />
        <span className="pointer-events-none absolute inset-x-8 bottom-[22%] border-b border-dashed border-neutral-300" aria-hidden="true" />
      </div>
      <div className="flex items-center justify-between text-[12px] text-muted-foreground">
        <span>Draw with a mouse, finger or stylus.</span>
        <Button size="xs" variant="ghost" onClick={clear}>
          <Eraser className="size-3.5" aria-hidden="true" />
          Clear
        </Button>
      </div>
    </div>
  );
}

export default function SignatureMaker({
  open,
  kind,
  defaultName,
  onClose,
  onDone,
}: {
  open: boolean;
  kind: SignatureKind;
  /** Name typed last time, so initials can be suggested from it. */
  defaultName: string;
  onClose: () => void;
  onDone: (result: { canvas: HTMLCanvasElement; name: string }) => void;
}) {
  const [mode, setMode] = useState<Mode>("type");
  const [name, setName] = useState("");
  const [style, setStyle] = useState<SignStyleId>("normal");
  const [slant, setSlant] = useState(0);
  const cameraInput = useRef<HTMLInputElement>(null);
  const [ink, setInk] = useState<string>(INKS[0][0]);
  const [drawn, setDrawn] = useState<HTMLCanvasElement | null>(null);
  const [uploaded, setUploaded] = useState<HTMLCanvasElement | null>(null);
  const [keepColour, setKeepColour] = useState(true);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const isInitials = kind === "initials";

  // Suggest the name (or its initials) each time the dialog opens.
  useEffect(() => {
    if (!open) return;
    const initials = defaultName
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => w[0]!.toUpperCase())
      .join("");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setName(isInitials ? initials : defaultName);
  }, [open, isInitials, defaultName]);

  useEffect(() => {
    if (!uploadFile) return;
    let live = true;
    uploadedSignature(uploadFile, keepColour ? null : ink)
      .then((c) => {
        if (!live) return;
        if (!c) toast("No signature found in that image. Try a photo of dark ink on light paper.", { type: "error" });
        setUploaded(c);
      })
      .catch(() => live && toast("That image couldn't be opened.", { type: "error" }));
    return () => {
      live = false;
    };
  }, [uploadFile, keepColour, ink]);

  const done = async () => {
    let canvas: HTMLCanvasElement | null = null;
    if (mode === "type") canvas = name.trim() ? await typedSignature(name.trim(), style, ink, slant) : null;
    else if (mode === "draw") canvas = drawn;
    else canvas = uploaded;
    if (!canvas) {
      toast(mode === "type" ? `Type your ${isInitials ? "initials" : "name"} first.` : mode === "draw" ? "Draw your signature first." : "Choose an image first.", { type: "info" });
      return;
    }
    onDone({ canvas, name: mode === "type" && !isInitials ? name.trim() : defaultName });
  };

  const tabs: Array<[Mode, string, React.ReactNode]> = [
    ["type", "Type", <Type key="t" className="size-4" aria-hidden="true" />],
    ["draw", "Draw", <PenLine key="d" className="size-4" aria-hidden="true" />],
    ["upload", "Upload", <ImageUp key="u" className="size-4" aria-hidden="true" />],
  ];

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isInitials ? "Your initials" : "Your signature"}
      description="Made on this device. It isn't uploaded or saved anywhere."
      maxWidth="sm:max-w-[600px]"
      footer={
        <div className="flex justify-end gap-2">
          <Button size="md" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button size="md" variant="primary" onClick={done}>
            Use {isInitials ? "initials" : "signature"}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div role="tablist" aria-label="How to make it" className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
          {tabs.map(([id, label, icon]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={mode === id}
              onClick={() => setMode(id)}
              className={`flex h-8 items-center justify-center gap-1.5 rounded-lg text-[13px] font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring/60 ${
                mode === id ? "bg-card text-foreground shadow-control" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {icon}
              {label}
            </button>
          ))}
        </div>

        {mode === "type" && (
          <div className="flex flex-col gap-3">
            <label className="flex flex-col gap-1.5 text-[12px] font-medium text-muted-foreground">
              {isInitials ? "Initials" : "Full name"}
              <input
                data-autofocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={isInitials ? 6 : 60}
                placeholder={isInitials ? "e.g. AK" : "e.g. Asha Kapoor"}
                className="h-10 rounded-lg border border-input bg-background px-3 text-[15px] text-foreground outline-none focus:ring-2 focus:ring-primary/40"
              />
            </label>
            <div role="radiogroup" aria-label="Style" className="-mx-1 grid max-h-[46vh] grid-cols-2 gap-2 overflow-y-auto overscroll-contain px-1 py-1 sm:max-h-[360px]">
              {stylesFor(name).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="radio"
                  aria-checked={style === s.id}
                  onClick={() => setStyle(s.id)}
                  className={`flex min-h-16 flex-col items-start justify-center gap-0.5 overflow-hidden rounded-xl border bg-white px-3 py-2 text-left outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring/60 ${
                    style === s.id ? "border-primary ring-2 ring-primary/30" : "border-border hover:border-foreground/30"
                  }`}
                >
                  <span
                    className="max-w-full truncate py-1 pr-2 text-[calc(22px*var(--k,1))] leading-normal sm:text-[calc(26px*var(--k,1))]"
                    style={{ fontFamily: s.font, fontWeight: s.weight, fontStyle: s.italic ? "italic" : "normal", color: ink, ["--k" as string]: "preview" in s ? s.preview : 1, transform: slant ? `skewX(${-slant}deg)` : undefined, transformOrigin: "left bottom" }}
                  >
                    {name.trim() || (isInitials ? "AK" : "Your name")}
                  </span>
                  <span className="text-[11px] font-medium text-neutral-500">{s.label}</span>
                </button>
              ))}
            </div>
            <label className="flex items-center gap-3 text-[12px] font-medium text-muted-foreground">
              <span className="shrink-0">Lean</span>
              <input
                type="range"
                min={-10}
                max={25}
                step={1}
                value={slant}
                onChange={(e) => setSlant(Number(e.target.value))}
                aria-valuetext={slant ? `${slant} degrees ${slant > 0 ? "forward" : "back"}` : "Upright"}
                className="h-6 flex-1 accent-[var(--primary)]"
              />
              <button type="button" onClick={() => setSlant(0)} className="w-14 shrink-0 text-right tabular-nums text-muted-foreground hover:text-foreground">
                {slant ? `${slant}°` : "Upright"}
              </button>
            </label>
          </div>
        )}

        {/* Kept mounted so a drawing survives switching tabs. */}
        <div hidden={mode !== "draw"}>
          <DrawPad ink={ink} onChange={setDrawn} />
        </div>

        {mode === "upload" && (
          <div className="flex flex-col gap-3">
            <input
              ref={cameraInput}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setUploadFile(f);
                e.target.value = "";
              }}
            />
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setUploadFile(f);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              className="flex min-h-32 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-white p-4 text-center outline-none hover:border-foreground/30 focus-visible:ring-2 focus-visible:ring-ring/60"
            >
              {uploaded ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={uploaded.toDataURL()} alt="Your uploaded signature" className="max-h-28 max-w-full object-contain" />
              ) : (
                <>
                  <ImageUp className="size-5 text-neutral-500" aria-hidden="true" />
                  <span className="text-[13px] font-medium text-neutral-700">Choose a photo or scan of your signature</span>
                  <span className="text-[12px] text-neutral-500">Sign on plain paper and photograph it. Shadows and the paper are removed for you.</span>
                </>
              )}
            </button>
            <div className="grid grid-cols-2 gap-2">
              <Button size="lg" variant="secondary" onClick={() => cameraInput.current?.click()}>
                <Camera className="size-4" aria-hidden="true" />
                Take a photo
              </Button>
              <Button size="lg" variant="secondary" onClick={() => fileInput.current?.click()}>
                <ImageUp className="size-4" aria-hidden="true" />
                Choose image
              </Button>
            </div>
            <label className="flex items-center gap-2 text-[13px] text-foreground">
              <input type="checkbox" checked={keepColour} onChange={(e) => setKeepColour(e.target.checked)} className="size-4 accent-[var(--primary)]" />
              Keep the original ink colour
            </label>
          </div>
        )}

        {!(mode === "upload" && keepColour) && (
          <div role="radiogroup" aria-label="Ink colour" className="flex items-center gap-2">
            <span className="text-[12px] font-medium text-muted-foreground">Ink</span>
            {INKS.map(([c, label]) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={ink === c}
                aria-label={label}
                title={label}
                onClick={() => setInk(c)}
                className={`size-7 rounded-full border outline-none transition-transform duration-150 focus-visible:ring-2 focus-visible:ring-ring/60 ${
                  ink === c ? "scale-110 border-foreground ring-2 ring-primary/40" : "border-border"
                }`}
                style={{ background: c }}
              />
            ))}
          </div>
        )}
      </div>
    </Dialog>
  );
}
