"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Button from "@/components/_ui/button";
import { ErrorBanner, Field, Segmented, downloadBlob, fieldCls } from "./panel-shared";

/* ------------------------------------------------------------------ */
/* 1. Image Compare (Before / After Slider)                            */
/* ------------------------------------------------------------------ */

function ImageCompare() {
  const [urlA, setUrlA] = useState("");
  const [urlB, setUrlB] = useState("");
  const [split, setSplit] = useState(50);

  useEffect(() => () => {
    if (urlA) URL.revokeObjectURL(urlA);
    if (urlB) URL.revokeObjectURL(urlB);
  }, [urlA, urlB]);

  const pick = (setter: (u: string) => void, prev: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (prev) URL.revokeObjectURL(prev);
    setter(URL.createObjectURL(f));
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Before image (left)">
          <input type="file" accept="image/*" onChange={pick(setUrlA, urlA)} className="text-[12px] text-muted-foreground file:mr-2 file:rounded-md file:border file:border-border file:bg-secondary file:px-2.5 file:py-1 file:text-foreground" />
        </Field>
        <Field label="After image (right)">
          <input type="file" accept="image/*" onChange={pick(setUrlB, urlB)} className="text-[12px] text-muted-foreground file:mr-2 file:rounded-md file:border file:border-border file:bg-secondary file:px-2.5 file:py-1 file:text-foreground" />
        </Field>
      </div>

      {urlA && urlB ? (
        <>
          <div className="relative mx-auto w-full max-w-2xl overflow-hidden rounded-xl border border-border bg-secondary/30 select-none">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={urlB} alt="After" className="block max-h-[420px] w-full object-contain" />
            <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={urlA} alt="Before" className="block max-h-[420px] w-full object-contain" />
            </div>
            <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_8px_rgba(0,0,0,0.7)]" style={{ left: `${split}%` }} />
          </div>
          <Field label={`Split position: ${split}%`}>
            <input type="range" min={0} max={100} value={split} onChange={(e) => setSplit(Number(e.target.value))} className="w-full accent-[var(--primary)]" />
          </Field>
        </>
      ) : (
        <p className="rounded-xl border border-dashed border-border py-10 text-center text-[13px] text-muted-foreground">
          Choose two images above to drag and compare them side-by-side.
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. EXIF & Photo Metadata Viewer                                     */
/* ------------------------------------------------------------------ */

function dmsToDecimal(dms: Array<[number, number]>, ref: string): number | null {
  if (!Array.isArray(dms) || dms.length < 3) return null;
  const d = dms[0][0] / (dms[0][1] || 1);
  const m = dms[1][0] / (dms[1][1] || 1);
  const s = dms[2][0] / (dms[2][1] || 1);
  const val = d + m / 60 + s / 3600;
  return ref === "S" || ref === "W" ? -val : val;
}

async function analyzeExif(f: File): Promise<{ rows: Array<[string, string]>; gps: { lat: number; lng: number } | null }> {
  let gps: { lat: number; lng: number } | null = null;
  const out: Array<[string, string]> = [
    ["File name", f.name],
    ["Size", `${(f.size / 1024).toFixed(1)} KB`],
    ["MIME type", f.type || "unknown"],
  ];
  try {
    const bmp = await createImageBitmap(f);
    out.push(["Dimensions", `${bmp.width} × ${bmp.height} px`]);
    bmp.close();
  } catch {
    /* ignore */
  }
  try {
    const piexif = (await import("piexifjs")).default;
    const dataUrl = await new Promise<string>((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(String(r.result));
      r.onerror = () => rej(new Error("Read failed"));
      r.readAsDataURL(f);
    });
    const exif = piexif.load(dataUrl);
    const zeroth = exif["0th"] ?? {};
    const ex = exif.Exif ?? {};
    const gpsObj = exif.GPS ?? {};
    if (zeroth[piexif.ImageIFD.Make]) out.push(["Camera Make", String(zeroth[piexif.ImageIFD.Make])]);
    if (zeroth[piexif.ImageIFD.Model]) out.push(["Camera Model", String(zeroth[piexif.ImageIFD.Model])]);
    if (zeroth[piexif.ImageIFD.Software]) out.push(["Software", String(zeroth[piexif.ImageIFD.Software])]);
    if (zeroth[piexif.ImageIFD.DateTime]) out.push(["Date Taken", String(zeroth[piexif.ImageIFD.DateTime])]);
    if (ex[piexif.ExifIFD.ISOSpeedRatings]) out.push(["ISO", String(ex[piexif.ExifIFD.ISOSpeedRatings])]);
    if (ex[piexif.ExifIFD.LensModel]) out.push(["Lens", String(ex[piexif.ExifIFD.LensModel])]);
    if (gpsObj[piexif.GPSIFD.GPSLatitude] && gpsObj[piexif.GPSIFD.GPSLongitude]) {
      const lat = dmsToDecimal(gpsObj[piexif.GPSIFD.GPSLatitude], String(gpsObj[piexif.GPSIFD.GPSLatitudeRef] || "N"));
      const lng = dmsToDecimal(gpsObj[piexif.GPSIFD.GPSLongitude], String(gpsObj[piexif.GPSIFD.GPSLongitudeRef] || "E"));
      if (lat !== null && lng !== null) {
        gps = { lat, lng };
        out.push(["GPS Coordinates", `${lat.toFixed(6)}, ${lng.toFixed(6)}`]);
      }
    }
    if (out.length <= 4) out.push(["EXIF Tags", "No camera/GPS EXIF tags found in this JPEG."]);
  } catch {
    out.push(["EXIF Tags", "EXIF data is typically only embedded in JPEG photos."]);
  }
  return { rows: out, gps };
}

function ImageExifViewer({ initialFiles }: { initialFiles?: File[] }) {
  const [rows, setRows] = useState<Array<[string, string]>>([]);
  const [gps, setGps] = useState<{ lat: number; lng: number } | null>(null);
  const [err, setErr] = useState("");

  const inspect = async (f: File) => {
    setErr("");
    const res = await analyzeExif(f);
    setGps(res.gps);
    setRows(res.rows);
  };

  useEffect(() => {
    const f = initialFiles?.[0];
    if (!f) return;
    let live = true;
    analyzeExif(f).then((res) => {
      if (!live) return;
      setErr("");
      setGps(res.gps);
      setRows(res.rows);
    });
    return () => {
      live = false;
    };
  }, [initialFiles]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <input
          type="file"
          accept="image/*"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void inspect(f);
          }}
          className="text-[12px] text-muted-foreground file:mr-2 file:rounded-md file:border file:border-border file:bg-secondary file:px-3 file:py-1.5 file:text-foreground"
        />
        <Link href="/remove-exif-data" className="text-[12.5px] font-medium text-primary hover:underline">
          Strip EXIF & GPS data →
        </Link>
      </div>
      <ErrorBanner message={err} />
      {rows.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-left text-[12.5px]">
            <tbody className="divide-y divide-border">
              {rows.map(([k, v]) => (
                <tr key={k}>
                  <th className="w-32 bg-secondary/40 px-3 py-2 font-medium text-muted-foreground sm:w-40">{k}</th>
                  <td className="break-all px-3 py-2 font-mono text-foreground">{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {gps && (
        <p className="text-[12.5px] text-amber-600 dark:text-amber-400">
          Warning: This photo contains exact GPS location ({gps.lat.toFixed(5)}, {gps.lng.toFixed(5)}). Use our{" "}
          <Link href="/remove-exif-data" className="underline">EXIF Stripper</Link> before sharing online.
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Image Effects Lab (Pixelate, Duotone, Dither, Invert, Vignette)  */
/* ------------------------------------------------------------------ */

type FxMode = "pixelate" | "duotone" | "dither" | "vignette" | "invert" | "sepia" | "grayscale";

function ImageEffectsLab({ initialFiles }: { initialFiles?: File[] }) {
  const [file, setFile] = useState<File | null>(initialFiles?.[0] ?? null);
  const [fx, setFx] = useState<FxMode>("duotone");
  const [intensity, setIntensity] = useState(50);
  const [colorA, setColorA] = useState("#1e1b4b");
  const [colorB, setColorB] = useState("#38bdf8");
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!file || !canvasRef.current) return;
    let live = true;
    createImageBitmap(file).then((bmp) => {
      if (!live || !canvasRef.current) return;
      const c = canvasRef.current;
      const max = 1200;
      const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
      const w = Math.max(1, Math.round(bmp.width * s));
      const h = Math.max(1, Math.round(bmp.height * s));
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d")!;
      ctx.drawImage(bmp, 0, 0, w, h);

      if (fx === "pixelate") {
        const block = Math.max(2, Math.round((intensity / 100) * 32));
        const tmp = document.createElement("canvas");
        tmp.width = Math.max(1, Math.round(w / block));
        tmp.height = Math.max(1, Math.round(h / block));
        tmp.getContext("2d")!.drawImage(c, 0, 0, tmp.width, tmp.height);
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(tmp, 0, 0, w, h);
        ctx.imageSmoothingEnabled = true;
      } else if (fx === "vignette") {
        const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.hypot(w, h) * 0.55);
        g.addColorStop(0, "rgba(0,0,0,0)");
        g.addColorStop(1, `rgba(0,0,0,${(intensity / 100) * 0.9})`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      } else {
        const img = ctx.getImageData(0, 0, w, h);
        const d = img.data;
        const parse = (hex: string) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
        const [r1, g1, b1] = parse(colorA);
        const [r2, g2, b2] = parse(colorB);
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i], g = d[i + 1], b = d[i + 2];
          const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          if (fx === "duotone") {
            d[i] = r1 + (r2 - r1) * lum;
            d[i + 1] = g1 + (g2 - g1) * lum;
            d[i + 2] = b1 + (b2 - b1) * lum;
          } else if (fx === "invert") {
            d[i] = 255 - r;
            d[i + 1] = 255 - g;
            d[i + 2] = 255 - b;
          } else if (fx === "grayscale") {
            const v = lum * 255;
            d[i] = d[i + 1] = d[i + 2] = v;
          } else if (fx === "sepia") {
            d[i] = Math.min(255, r * 0.393 + g * 0.769 + b * 0.189);
            d[i + 1] = Math.min(255, r * 0.349 + g * 0.686 + b * 0.168);
            d[i + 2] = Math.min(255, r * 0.272 + g * 0.534 + b * 0.131);
          } else if (fx === "dither") {
            const v = lum * 255 > (intensity * 2.55) ? 255 : 0;
            d[i] = d[i + 1] = d[i + 2] = v;
          }
        }
        ctx.putImageData(img, 0, 0);
      }
      bmp.close();
    });
    return () => {
      live = false;
    };
  }, [file, fx, intensity, colorA, colorB]);

  return (
    <div className="flex flex-col gap-4">
      <input
        type="file"
        accept="image/*"
        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        className="text-[12px] text-muted-foreground file:mr-2 file:rounded-md file:border file:border-border file:bg-secondary file:px-3 file:py-1.5 file:text-foreground"
      />
      <Segmented
        label="Effect"
        value={fx}
        onChange={setFx}
        options={[
          { value: "duotone", label: "Duotone" },
          { value: "pixelate", label: "Pixelate" },
          { value: "dither", label: "B&W Threshold" },
          { value: "vignette", label: "Vignette" },
          { value: "sepia", label: "Sepia" },
          { value: "grayscale", label: "Grayscale" },
          { value: "invert", label: "Invert" },
        ]}
      />
      <div className="flex flex-wrap items-center gap-4">
        {(fx === "pixelate" || fx === "vignette" || fx === "dither") && (
          <Field label={`Intensity: ${intensity}%`}>
            <input type="range" min={5} max={100} value={intensity} onChange={(e) => setIntensity(Number(e.target.value))} className="w-48 accent-[var(--primary)]" />
          </Field>
        )}
        {fx === "duotone" && (
          <div className="flex items-center gap-3 text-[12px]">
            <label className="flex items-center gap-1.5">Shadows <input type="color" value={colorA} onChange={(e) => setColorA(e.target.value)} /></label>
            <label className="flex items-center gap-1.5">Highlights <input type="color" value={colorB} onChange={(e) => setColorB(e.target.value)} /></label>
          </div>
        )}
      </div>

      <div className="flex min-h-[220px] items-center justify-center rounded-xl border border-border bg-secondary/30 p-3">
        {file ? <canvas ref={canvasRef} className="max-h-80 max-w-full rounded-lg" /> : <p className="text-[13px] text-muted-foreground">Choose an image to apply instant canvas effects.</p>}
      </div>

      <div className="flex justify-end">
        <Button size="sm" variant="primary" disabled={!file} onClick={() => canvasRef.current?.toBlob((b) => b && downloadBlob(b, `effect-${fx}.png`), "image/png")}>
          Download PNG
        </Button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 4. SVG to PNG / JPG Converter                                       */
/* ------------------------------------------------------------------ */

function SvgToPng() {
  const [svgText, setSvgText] = useState("");
  const [scale, setScale] = useState(2);
  const [format, setFormat] = useState<"png" | "jpeg">("png");
  const [bg, setBg] = useState("#ffffff");
  const [err, setErr] = useState("");

  const convert = async () => {
    setErr("");
    if (!svgText.trim()) return;
    try {
      const blob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      await new Promise<void>((res, rej) => {
        img.onload = () => res();
        img.onerror = () => rej(new Error("Invalid SVG image."));
        img.src = url;
      });
      const w = Math.max(32, (img.naturalWidth || 512) * scale);
      const h = Math.max(32, (img.naturalHeight || 512) * scale);
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d")!;
      if (format === "jpeg") {
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      c.toBlob((b) => b && downloadBlob(b, `converted-${w}x${h}.${format === "png" ? "png" : "jpg"}`), `image/${format}`, 0.94);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Conversion failed.");
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="file"
          accept=".svg,image/svg+xml"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (f) setSvgText(await f.text());
          }}
          className="text-[12px] text-muted-foreground file:mr-2 file:rounded-md file:border file:border-border file:bg-secondary file:px-3 file:py-1.5 file:text-foreground"
        />
        <Segmented
          label="Format"
          value={format}
          onChange={setFormat}
          options={[
            { value: "png", label: "PNG (transparent)" },
            { value: "jpeg", label: "JPG (solid bg)" },
          ]}
        />
        <select value={scale} onChange={(e) => setScale(Number(e.target.value))} className={`${fieldCls} w-24`}>
          <option value={1}>1×</option>
          <option value={2}>2×</option>
          <option value={4}>4×</option>
        </select>
        {format === "jpeg" && <input type="color" value={bg} onChange={(e) => setBg(e.target.value)} className="size-8 cursor-pointer rounded border border-border" />}
      </div>
      <Field label="Or paste SVG code">
        <textarea rows={6} value={svgText} onChange={(e) => setSvgText(e.target.value)} placeholder="<svg xmlns='http://www.w3.org/2000/svg' ...>" className={`${fieldCls} font-mono text-[12px]`} />
      </Field>
      <ErrorBanner message={err} />
      <div className="flex justify-end">
        <Button size="sm" variant="primary" disabled={!svgText.trim()} onClick={convert}>
          Convert & Download {format.toUpperCase()}
        </Button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 5. Audio Effects Studio (Reverse, Speed, Fade, Mono, Normalize WAV) */
/* ------------------------------------------------------------------ */

function encodeWav(buffer: AudioBuffer): Blob {
  const numCh = buffer.numberOfChannels;
  const len = buffer.length * numCh * 2 + 44;
  const arr = new ArrayBuffer(len);
  const view = new DataView(arr);
  const writeStr = (o: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(o + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, len - 8, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numCh, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * numCh * 2, true);
  view.setUint16(32, numCh * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, len - 44, true);
  let pos = 44;
  for (let i = 0; i < buffer.length; i++) {
    for (let ch = 0; ch < numCh; ch++) {
      const s = Math.max(-1, Math.min(1, buffer.getChannelData(ch)[i]));
      view.setInt16(pos, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      pos += 2;
    }
  }
  return new Blob([arr], { type: "audio/wav" });
}

function AudioEffectsStudio({ initialFiles }: { initialFiles?: File[] }) {
  const [file, setFile] = useState<File | null>(initialFiles?.[0] ?? null);
  const [reverse, setReverse] = useState(false);
  const [mono, setMono] = useState(false);
  const [normalize, setNormalize] = useState(true);
  const [fadeSec, setFadeSec] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [outUrl, setOutUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => () => {
    if (outUrl) URL.revokeObjectURL(outUrl);
  }, [outUrl]);

  const processAudio = async () => {
    if (!file) return;
    setBusy(true);
    setErr("");
    try {
      const ctx = new AudioContext();
      const decoded = await ctx.decodeAudioData(await file.arrayBuffer());
      const outCh = mono ? 1 : decoded.numberOfChannels;
      const outLen = Math.max(1, Math.floor(decoded.length / speed));
      const outBuf = ctx.createBuffer(outCh, outLen, decoded.sampleRate);

      let peak = 0;
      for (let ch = 0; ch < outCh; ch++) {
        const dst = outBuf.getChannelData(ch);
        for (let i = 0; i < outLen; i++) {
          const srcIdx = Math.min(decoded.length - 1, Math.floor((reverse ? outLen - 1 - i : i) * speed));
          let sample = 0;
          if (mono && decoded.numberOfChannels > 1) {
            for (let c = 0; c < decoded.numberOfChannels; c++) sample += decoded.getChannelData(c)[srcIdx];
            sample /= decoded.numberOfChannels;
          } else {
            sample = decoded.getChannelData(Math.min(ch, decoded.numberOfChannels - 1))[srcIdx];
          }
          if (fadeSec > 0) {
            const fadeSamples = Math.min(outLen / 2, fadeSec * decoded.sampleRate);
            if (i < fadeSamples) sample *= i / fadeSamples;
            if (i > outLen - fadeSamples) sample *= (outLen - i) / fadeSamples;
          }
          dst[i] = sample;
          peak = Math.max(peak, Math.abs(sample));
        }
      }
      if (normalize && peak > 0.001) {
        const gain = 0.96 / peak;
        for (let ch = 0; ch < outCh; ch++) {
          const dst = outBuf.getChannelData(ch);
          for (let i = 0; i < outLen; i++) dst[i] *= gain;
        }
      }

      const wav = encodeWav(outBuf);
      await ctx.close();
      if (outUrl) URL.revokeObjectURL(outUrl);
      setOutUrl(URL.createObjectURL(wav));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not decode this audio file.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <input
        type="file"
        accept="audio/*,video/*"
        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        className="text-[12px] text-muted-foreground file:mr-2 file:rounded-md file:border file:border-border file:bg-secondary file:px-3 file:py-1.5 file:text-foreground"
      />
      <div className="flex flex-wrap gap-2">
        <Button size="xs" variant={reverse ? "primary" : "secondary"} onClick={() => setReverse(!reverse)}>Reverse audio: {reverse ? "On" : "Off"}</Button>
        <Button size="xs" variant={mono ? "primary" : "secondary"} onClick={() => setMono(!mono)}>Stereo → Mono: {mono ? "On" : "Off"}</Button>
        <Button size="xs" variant={normalize ? "primary" : "secondary"} onClick={() => setNormalize(!normalize)}>Normalize loudness: {normalize ? "On" : "Off"}</Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={`Speed / Pitch: ${speed.toFixed(2)}×`}>
          <input type="range" min={0.5} max={2} step={0.05} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="accent-[var(--primary)]" />
        </Field>
        <Field label={`Fade in & out: ${fadeSec}s`}>
          <input type="range" min={0} max={5} step={0.5} value={fadeSec} onChange={(e) => setFadeSec(Number(e.target.value))} className="accent-[var(--primary)]" />
        </Field>
      </div>
      <ErrorBanner message={err} />
      <div className="flex items-center gap-2">
        <Button size="sm" variant="primary" disabled={!file || busy} onClick={processAudio}>
          {busy ? "Processing…" : "Apply Effects (Instant Web Audio)"}
        </Button>
      </div>
      {outUrl && (
        <div className="flex flex-col gap-2 rounded-xl border border-border bg-background p-3">
          <audio controls src={outUrl} className="w-full" />
          <div className="flex justify-end">
            <a href={outUrl} download={`${(file?.name || "audio").replace(/\.[^.]+$/, "")}-fx.wav`} className="text-[13px] font-medium text-primary hover:underline">
              Download WAV
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 6. Tone Generator & Metronome                                       */
/* ------------------------------------------------------------------ */

function ToneMetronomeTool() {
  const [tab, setTab] = useState<"tone" | "metronome">("tone");
  const [freq, setFreq] = useState(440);
  const [wave, setWave] = useState<OscillatorType>("sine");
  const [playing, setPlaying] = useState(false);
  const [bpm, setBpm] = useState(120);
  const [metroOn, setMetroOn] = useState(false);
  const oscRef = useRef<{ ctx: AudioContext; osc: OscillatorNode; gain: GainNode } | null>(null);
  const metroRef = useRef<number | null>(null);

  const stopTone = () => {
    if (oscRef.current) {
      try {
        oscRef.current.osc.stop();
        void oscRef.current.ctx.close();
      } catch {
        /* ignore */
      }
      oscRef.current = null;
    }
    setPlaying(false);
  };

  useEffect(() => () => {
    stopTone();
    if (metroRef.current) clearInterval(metroRef.current);
  }, []);

  useEffect(() => {
    if (oscRef.current) {
      oscRef.current.osc.frequency.value = freq;
      oscRef.current.osc.type = wave;
    }
  }, [freq, wave]);

  const toggleTone = () => {
    if (playing) return stopTone();
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.value = freq;
    gain.gain.value = 0.2;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    oscRef.current = { ctx, osc, gain };
    setPlaying(true);
  };

  useEffect(() => {
    if (!metroOn) {
      if (metroRef.current) clearInterval(metroRef.current);
      return;
    }
    const click = () => {
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 1000;
      gain.gain.setValueAtTime(0.25, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.04);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.05);
      setTimeout(() => void ctx.close(), 100);
    };
    click();
    metroRef.current = window.setInterval(click, (60 / bpm) * 1000);
    return () => {
      if (metroRef.current) clearInterval(metroRef.current);
    };
  }, [metroOn, bpm]);

  return (
    <div className="flex flex-col gap-4">
      <Segmented
        label="Tool"
        value={tab}
        onChange={(next) => {
          stopTone();
          setMetroOn(false);
          setTab(next);
        }}
        options={[
          { value: "tone", label: "Tone / Frequency Generator" },
          { value: "metronome", label: "BPM Metronome" },
        ]}
      />
      {tab === "tone" ? (
        <>
          <div className="flex flex-wrap gap-1.5">
            {[["C4 (261.6 Hz)", 262], ["A4 (440 Hz)", 440], ["528 Hz", 528], ["1 kHz Test", 1000]].map(([lbl, hz]) => (
              <Button key={String(lbl)} size="xs" variant="secondary" onClick={() => setFreq(Number(hz))}>
                {lbl}
              </Button>
            ))}
          </div>
          <Field label={`Frequency: ${freq} Hz`}>
            <input type="range" min={40} max={4000} value={freq} onChange={(e) => setFreq(Number(e.target.value))} className="w-full accent-[var(--primary)]" />
          </Field>
          <Segmented
            label="Waveform"
            value={wave}
            onChange={(v) => setWave(v as OscillatorType)}
            options={[
              { value: "sine", label: "Sine" },
              { value: "square", label: "Square" },
              { value: "triangle", label: "Triangle" },
              { value: "sawtooth", label: "Sawtooth" },
            ]}
          />
          <div>
            <Button size="sm" variant={playing ? "danger" : "primary"} onClick={toggleTone}>
              {playing ? "Stop Tone" : "Play Tone"}
            </Button>
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center gap-4 py-2">
          <div className="font-mono text-[44px] font-bold tabular-nums text-foreground">{bpm} BPM</div>
          <input type="range" min={40} max={240} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} className="w-full max-w-sm accent-[var(--primary)]" />
          <Button size="sm" variant={metroOn ? "danger" : "primary"} onClick={() => setMetroOn(!metroOn)}>
            {metroOn ? "Stop Metronome" : "Start Metronome"}
          </Button>
        </div>
      )}
    </div>
  );
}

export const MEDIA_IMAGE_MORE_PANEL_TOOLS = {
  "image-compare": ImageCompare,
  "image-exif-viewer": ImageExifViewer,
  "image-filters-effects": ImageEffectsLab,
  "svg-to-png": SvgToPng,
  "audio-effects": AudioEffectsStudio,
  "metronome-tone-generator": ToneMetronomeTool,
};
