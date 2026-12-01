/**
 * INeedThis launch montage, v4.
 * Background: horizon arcs rendered with Paper Shaders (dithering + gradients), cutting fast.
 * Foreground: real screenshots of the site in a browser card, changing on every cut.
 * One typeface: Manrope. Deterministic: window.setT(t) renders time t.
 */
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { Dithering, MeshGradient, GrainGradient, Warp, Swirl } from "@paper-design/shaders-react";

const W = 1080, H = 1920;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const prog = (t, a, b) => clamp((t - a) / (b - a));
const outExpo = (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
const outCubic = (x) => 1 - Math.pow(1 - x, 3);
const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const FONT = '"Manrope", system-ui, sans-serif';

/* ---------- real screenshots of the site (tool panels at 2x) ---------- */
// [file, URL shown in the card, object-position focusing the interesting part]
const DIMS = {};
const UI = [
  ["pdf-editor", "ineedthis.site/pdf-editor", "50% 12%"],
  ["qr", "ineedthis.site/qr-code-generator", "88% 50%"],
  ["screenshot-editor", "ineedthis.site/screenshot-editor", "50% 62%"],
  ["text-to-image", "ineedthis.site/text-to-image", "86% 14%"],
  ["compress-50kb", "ineedthis.site/compress-image-to-50kb", "50% 44%"],
  ["photo-editor", "ineedthis.site/photo-editor", "50% 50%"],
  ["merge-pdf", "ineedthis.site/merge-pdf", "50% 42%"],
  ["password", "ineedthis.site/password-generator", "50% 50%"],
  ["json", "ineedthis.site/json-formatter", "50% 30%"],
  ["blur", "ineedthis.site/blur-image", "50% 36%"],
  ["regex", "ineedthis.site/regex-tester", "50% 62%"],
  ["contrast", "ineedthis.site/color-contrast-checker", "50% 50%"],
  ["home", "ineedthis.site", "64% 50%"],
];

/* ---------- the edit: same cut points and words as before ---------- */
const CUTS = [1.25, 2.25, 3.25, 3.75, 4.25, 4.75, 5.25, 5.75, 6.25, 6.75, 7.25, 7.75, 8.25, 8.75, 9.0, 9.5, 10.0, 10.5, 10.75, 11.0, 11.5, 11.75, 12.0, 12.5, 12.75, 13.0, 13.25, 13.5, 13.75, 14.0, 14.25, 14.5, 14.75, 15.0, 15.25, 15.5, 15.75, 16.0];
const WORDS = [
  { t0: 9.0, t1: 11.5, text: "Nothing" },
  { t0: 11.5, t1: 13.5, text: "leaves your" },
  { t0: 13.5, t1: 16.0, text: "device." },
];

const COBALT = "#2445e6", INK = "#07080c", CREAM = "#efe9dc", ORANGE = "#ff6a2b", MINT = "#8fe3c4";
const BG = [
  { k: "dither", shape: "sphere", type: "8x8", size: 3, back: INK, front: COBALT, bg: CREAM },
  { k: "mesh", colors: ["#0b1240", COBALT, "#8fc9b6", "#f0b25a"], bg: "#0b0b10" },
  { k: "dither", shape: "warp", type: "4x4", size: 4, back: "#141414", front: ORANGE, bg: CREAM },
  { k: "grain", back: "#000000", colors: ["#0b1240", "#1f35b8", "#4f6bff", ORANGE], shape: "wave", bg: "#0a0a0d" },
  { k: "dither", shape: "swirl", type: "2x2", size: 3, back: "#0c2c25", front: MINT, bg: "#ffd6e4" },
  { k: "warp", colors: ["#0c2c25", "#1d6b57", MINT, COBALT], bg: "#f3efe4" },
  { k: "dither", shape: "ripple", type: "4x4", size: 3, back: "#0a0a0a", front: "#ffd166", bg: "#2b2bd6" },
  { k: "mesh", colors: ["#3b0a45", "#c2410c", "#f08a5d", "#f0b25a"], bg: "#120d16" },
  { k: "dither", shape: "wave", type: "8x8", size: 3, back: "#111", front: ORANGE, bg: "#f6f2ea" },
  { k: "swirl", back: "#fff7ed", colors: ["#ffd6a5", "#fdffb6", "#caffbf", "#a0c4ff", "#bdb2ff"], bg: "#1a1222" },
  { k: "dither", shape: "simplex", type: "4x4", size: 2, back: COBALT, front: CREAM, bg: "#0b0b0e" },
  { k: "grain", back: "#050508", colors: ["#3b0a45", "#ff5fa2", "#ffd166", "#7cd6ff"], shape: "blob", bg: CREAM },
  { k: "dither", shape: "sphere", type: "2x2", size: 4, back: "#101010", front: "#f3efe4", bg: ORANGE },
  { k: "mesh", colors: ["#0b1240", COBALT, "#4f6bff", "#c3ccff"], bg: "#f0ece3" },
  { k: "dither", shape: "warp", type: "8x8", size: 3, back: "#0c2c25", front: "#c8f5e3", bg: "#3b1452" },
];
const SHOTS = CUTS.slice(0, -1).map((t0, i) => {
  const r = rng(91 + i * 17);
  return {
    i, t0, t1: CUTS[i + 1],
    bg: BG[(i * 4 + 1) % BG.length],
    ui: UI[(i * 5) % UI.length],
    R: 1100 + r() * 800, top: 1390 + r() * 70, cx: 540 + (r() - 0.5) * 80, frame0: 2000 + r() * 40000,
  };
});

/* ---------- pieces ---------- */
const shaderBase = (frame) => ({ speed: 0, frame, minPixelRatio: 1, maxPixelCount: W * H, webGlContextAttributes: { preserveDrawingBuffer: true }, style: { position: "absolute", inset: 0, width: W, height: H } });

function Surface({ look, frame }) {
  const b = shaderBase(frame);
  switch (look.k) {
    case "dither": return <Dithering {...b} colorBack={look.back} colorFront={look.front} shape={look.shape} type={look.type} size={look.size} scale={look.shape === "sphere" ? 1.25 : 1.1} />;
    case "mesh": return <MeshGradient {...b} colors={look.colors} distortion={0.85} swirl={0.45} grainOverlay={0.12} />;
    case "grain": return <GrainGradient {...b} colorBack={look.back} colors={look.colors} shape={look.shape} softness={0.6} intensity={0.45} noise={0.35} />;
    case "warp": return <Warp {...b} colors={look.colors} proportion={0.45} softness={1} distortion={0.3} swirl={0.8} swirlIterations={10} shape="checks" shapeScale={0.12} />;
    case "swirl": return <Swirl {...b} colorBack={look.back} colors={look.colors} bandCount={4} twist={0.35} softness={0.5} noise={0.15} />;
    default: return null;
  }
}

/** Words set on the planet's surface, following the curve of the horizon. */
function ArcWords({ text, cx, cy, r, alpha }) {
  const d = `M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`;
  return (
    <svg width={W} height={H} style={{ position: "absolute", inset: 0, opacity: alpha, overflow: "visible" }}>
      <defs>
        <filter id="ts" x="-20%" y="-50%" width="140%" height="200%"><feDropShadow dx="0" dy="3" stdDeviation="10" floodColor="#000" floodOpacity="0.75" /></filter>
      </defs>
      <path id="wp" d={d} fill="none" />
      <text fill="#ffffff" filter="url(#ts)" style={{ font: `700 104px ${FONT}`, letterSpacing: "-0.04em" }}>
        <textPath href="#wp" startOffset="50%" textAnchor="middle">{text}</textPath>
      </text>
    </svg>
  );
}

/** A real screenshot in a minimal browser card, popping in on each cut. */
function Card({ ui, t, s }) {
  const [file, url, pos] = ui;
  const pop = outExpo(prog(t, s.t0, s.t0 + 0.16));
  const drift = prog(t, s.t0, s.t1);
  // Fit the screenshot to the card width; only tall panels are cropped (around their focus).
  const [iw, ih] = DIMS[file] || [1792, 1200];
  const cw = 980, maxH = 1180, ch = Math.min(maxH, Math.round((cw * ih) / iw) + 42);
  const x = (W - cw) / 2, y = 150 + (maxH - ch) / 2;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: cw, height: ch, borderRadius: 22, overflow: "hidden", background: "#0b0c10",
      boxShadow: "0 0 0 1px rgba(255,255,255,0.12), 0 50px 120px -30px rgba(0,0,0,0.85), 0 24px 60px -20px rgba(0,0,0,0.6)",
      transform: `translateY(${(1 - pop) * 14}px) scale(${0.965 + 0.035 * pop + 0.012 * drift})`, transformOrigin: "50% 100%" }}>
      <div style={{ height: 42, display: "flex", alignItems: "center", gap: 8, padding: "0 18px", background: "#15161c", borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
        {[0, 1, 2].map((i) => <span key={i} style={{ width: 12, height: 12, borderRadius: 6, background: "#2c2e38" }} />)}
        <span style={{ marginLeft: 16, flex: 1, height: 26, borderRadius: 8, background: "#0b0c10", color: "#9aa0b0", font: `500 18px ${FONT}`, display: "flex", alignItems: "center", padding: "0 12px" }}>{url}</span>
      </div>
      <img src={`ui/${file}.png`} style={{ display: "block", width: cw, height: ch - 42, objectFit: "cover", objectPosition: pos }} />
    </div>
  );
}

function Shot({ s, t, word }) {
  const k = prog(t, s.t0, s.t1);
  const cy = s.top + s.R;
  const frame = s.frame0 + (t - s.t0) * 1600;
  return (
    <div style={{ position: "absolute", inset: 0, background: s.bg.bg }}>
      <div style={{ position: "absolute", inset: 0, transform: `scale(${1 + 0.04 * k})`, transformOrigin: `${s.cx}px ${s.top}px` }}>
        <div style={{ position: "absolute", inset: 0, clipPath: `circle(${s.R}px at ${s.cx}px ${cy}px)` }}>
          <Surface key={s.i} look={s.bg} frame={frame} />
          <div style={{ position: "absolute", inset: 0, background: `linear-gradient(180deg, rgba(0,0,0,0) ${s.top}px, rgba(0,0,0,0.45) ${H}px)` }} />
        </div>
        <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
          <circle cx={s.cx} cy={cy} r={s.R} fill="none" stroke="rgba(255,255,255,0.32)" strokeWidth="2.5" style={{ filter: "drop-shadow(0 0 8px rgba(255,255,255,0.35))" }} />
        </svg>
      </div>
      <Card ui={s.ui} t={t} s={s} />
      {word && <ArcWords text={word.text} cx={s.cx} cy={cy} r={s.R - 190} alpha={outExpo(prog(t, word.t0, word.t0 + 0.18))} />}
    </div>
  );
}

/* ---------- sky (opening, line, end card) ---------- */
function Sky({ top, glow, children }) {
  const R = 1900, cx = 540, cy = top + R;
  const layers = [[150, `rgba(40,90,190,${0.32 * glow})`, 60], [60, `rgba(120,160,220,${0.35 * glow})`, 30], [26, `rgba(255,120,50,${0.85 * glow})`, 16], [5, `rgba(255,214,170,${glow})`, 5]];
  return (
    <div style={{ position: "absolute", inset: 0, background: "#07080c" }}>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <defs>
          {layers.map(([, , blur], i) => (<filter key={i} id={`b${i}`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation={blur / 2} /></filter>))}
          <linearGradient id="pl" x1="0" y1={top} x2="0" y2={H} gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#151b28" /><stop offset="0.25" stopColor="#0a0d14" /><stop offset="1" stopColor="#05060a" /></linearGradient>
        </defs>
        {layers.map(([lw, col], i) => (<circle key={i} cx={cx} cy={cy} r={R} fill="none" stroke={col} strokeWidth={lw} filter={`url(#b${i})`} />))}
        <circle cx={cx} cy={cy} r={R - 2} fill="url(#pl)" />
      </svg>
      {children}
    </div>
  );
}

const GRAIN_URL = (() => {
  const c = document.createElement("canvas"); c.width = 512; c.height = 512; const g = c.getContext("2d"); const img = g.createImageData(512, 512); const r = rng(5);
  for (let p = 0; p < img.data.length; p += 4) { const v = r() * 255; img.data[p] = img.data[p + 1] = img.data[p + 2] = v; img.data[p + 3] = 255; }
  g.putImageData(img, 0, 0); return c.toDataURL();
})();

function App({ t }) {
  const s = SHOTS.find((x) => t >= x.t0 && t < x.t1);
  const word = WORDS.find((w) => t >= w.t0 && t < w.t1);
  let scene;
  if (t < CUTS[0]) {
    const k = outCubic(prog(t, 0, 1.25));
    scene = <Sky top={1500 - 80 * k} glow={0.35 + 0.65 * k} />;
  } else if (s) {
    scene = <Shot s={s} t={t} word={word} />;
  } else if (t < 17.75) {
    const a = outCubic(prog(t, 16.0, 16.35));
    scene = (
      <Sky top={1380} glow={1}>
        <div style={{ position: "absolute", left: 60, right: 60, top: 640, textAlign: "center", font: `700 104px ${FONT}`, lineHeight: 1.05, letterSpacing: "-0.045em", color: "#f3f1ec", opacity: a, transform: `translateY(${(1 - a) * 12}px)` }}>Every file tool<br />you need.</div>
      </Sky>
    );
  } else {
    const k = prog(t, 17.75, 20);
    const a = outCubic(prog(t, 17.75, 18.15)), b = outCubic(prog(t, 18.45, 18.9));
    scene = (
      <Sky top={1640 - 60 * outCubic(k)} glow={1}>
        <div style={{ position: "absolute", left: 0, right: 0, top: 820, display: "flex", justifyContent: "center", alignItems: "center", gap: 22, opacity: a }}>
          <img src="file:///home/user/ineedthis/app/public/icon.svg" width={78} height={78} />
          <span style={{ font: `700 76px ${FONT}`, color: "#f6f6f8", letterSpacing: "-0.04em" }}>INeedThis</span>
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, top: 950, textAlign: "center", font: `500 38px ${FONT}`, color: "#b9bdc9", letterSpacing: "-0.01em", opacity: b }}>ineedthis.site<br />free, no uploads</div>
      </Sky>
    );
  }
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
      {scene}
      <div style={{ position: "absolute", inset: 0, backgroundImage: `url(${GRAIN_URL})`, backgroundPosition: `${(Math.floor(t * 24) * 137) % 512}px ${(Math.floor(t * 24) * 71) % 512}px`, mixBlendMode: "overlay", opacity: 0.08, pointerEvents: "none" }} />
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(75% 60% at 50% 50%, rgba(0,0,0,0) 62%, rgba(0,0,0,0.3) 100%)" }} />
      <div style={{ position: "absolute", inset: 0, background: "#000", opacity: outCubic(prog(t, 19.55, 20.0)) }} />
    </div>
  );
}

const root = createRoot(document.getElementById("root"));
window.setT = (t) => flushSync(() => root.render(<App t={t} />));
window.shotIndex = (t) => { const s = SHOTS.find((x) => t >= x.t0 && t < x.t1); return s ? s.i : -1; };
window.ready = (async () => {
  await Promise.all(UI.map(([f]) => new Promise((res) => { const i = new Image(); i.onload = () => { DIMS[f] = [i.naturalWidth, i.naturalHeight]; res(); }; i.onerror = res; i.src = `ui/${f}.png`; })));
  await document.fonts.load(`700 92px "Manrope"`);
  await document.fonts.load(`500 34px "Manrope"`);
  await document.fonts.ready;
})();
