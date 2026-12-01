/**
 * INeedThis launch montage, v3: same edit as v2, but every surface is a real Paper Shaders render
 * (dithering, mesh/grain/warp/swirl gradients, and image shaders over the product screenshots),
 * with full-bleed product close-ups cut in. Deterministic: window.setT(t) renders time t.
 */
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import {
  Dithering,
  ImageDithering,
  HalftoneDots,
  FlutedGlass,
  MeshGradient,
  GrainGradient,
  Warp,
  Swirl,
} from "@paper-design/shaders-react";

const W = 1920, H = 1080;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const prog = (t, a, b) => clamp((t - a) / (b - a));
const outExpo = (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
const outCubic = (x) => 1 - Math.pow(1 - x, 3);
const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/* ---------- product screenshots (1920×1200, loaded before rendering) ---------- */
const IMG = {};
const SRC = { pdf: "shots/pdf-editor.png", qr: "shots/qr.png", ss: "shots/screenshot-editor.png", tti: "shots/text-to-image.png", home: "shots/home.png" };
// Where the interesting part of each screenshot is, as a fraction of the image.
const FOCUS = { pdf: [0.62, 0.52], qr: [0.84, 0.27], ss: [0.76, 0.62], tti: [0.77, 0.38], home: [0.62, 0.45] };

/* ---------- the edit (same cut points as v2, every cut on the 16th-note grid) ---------- */
const CUTS = [1.25, 2.25, 3.25, 3.75, 4.25, 4.75, 5.25, 5.75, 6.25, 6.75, 7.25, 7.75, 8.25, 8.75, 9.0, 9.5, 10.0, 10.5, 10.75, 11.0, 11.5, 11.75, 12.0, 12.5, 12.75, 13.0, 13.25, 13.5, 13.75, 14.0, 14.25, 14.5, 14.75, 15.0, 15.25, 15.5, 15.75, 16.0];
const WORDS = [
  { t0: 9.0, t1: 11.5, text: "Nothing" },
  { t0: 11.5, t1: 13.5, text: "leaves your" },
  { t0: 13.5, t1: 16.0, text: "device." },
];

// Brand-led palettes: cobalt, cream, ink, plus warm and mint accents.
const COBALT = "#2445e6", INK = "#07080c", CREAM = "#efe9dc", ORANGE = "#ff6a2b", MINT = "#8fe3c4";
const LOOKS = [
  { k: "dither", shape: "sphere", type: "8x8", size: 3, back: INK, front: COBALT, bg: "#efe9dc", ink: "#111" },
  { k: "shot", img: "pdf", zoom: 2.0 },
  { k: "mesh", colors: ["#0b1240", COBALT, "#8fc9b6", "#f0b25a"], bg: CREAM, ink: "#111" },
  { k: "imgdither", img: "qr", back: CREAM, front: INK, type: "4x4", size: 2, bg: ORANGE, ink: "#fff" },
  { k: "shot", img: "ss", zoom: 1.9 },
  { k: "dither", shape: "warp", type: "4x4", size: 4, back: "#141414", front: ORANGE, bg: CREAM, ink: "#111" },
  { k: "fluted", img: "tti", bg: INK, ink: "#f3f1ec" },
  { k: "shot", img: "qr", zoom: 2.3 },
  { k: "grain", back: "#000000", colors: ["#0b1240", "#1f35b8", "#4f6bff", ORANGE], shape: "wave", bg: "#0a0a0d", ink: "#f3f1ec" },
  { k: "halftone", img: "pdf", back: "#f2f1e8", front: "#1d2b8f", bg: COBALT, ink: "#fff" },
  { k: "shotdither", img: "tti", back: "#0b1240", front: "#dfe4ff", type: "2x2", size: 3 },
  { k: "dither", shape: "swirl", type: "2x2", size: 3, back: "#0c2c25", front: MINT, bg: "#ffd6e4", ink: "#111" },
  { k: "shot", img: "home", zoom: 1.5 },
  { k: "warp", colors: ["#0c2c25", "#1d6b57", MINT, COBALT], bg: "#f3efe4", ink: "#111" },
  { k: "dither", shape: "sphere", type: "8x8", size: 3, back: CREAM, front: COBALT, bg: INK, ink: "#f3f1ec" },
  { k: "imgdither", img: "pdf", back: "#111318", front: "#f3efe4", type: "8x8", size: 2, bg: "#d9d4ff", ink: "#111" },
  { k: "mesh", colors: ["#3b0a45", "#c2410c", "#f08a5d", "#f0b25a"], bg: "#120d16", ink: "#f8eee8" },
  { k: "shot", img: "qr", zoom: 1.6 },
  { k: "dither", shape: "ripple", type: "4x4", size: 3, back: "#0a0a0a", front: "#ffd166", bg: "#2b2bd6", ink: "#fff" },
  { k: "imgdither", img: "ss", back: "#1a0a14", front: "#ff8cc0", type: "4x4", size: 2, bg: CREAM, ink: "#111" },
  { k: "shot", img: "pdf", zoom: 1.7 },
  { k: "dither", shape: "wave", type: "8x8", size: 3, back: "#111", front: ORANGE, bg: "#f6f2ea", ink: "#111" },
  { k: "fluted", img: "home", bg: "#e7e3da", ink: "#111" },
  { k: "swirl", back: "#fff7ed", colors: ["#ffd6a5", "#fdffb6", "#caffbf", "#a0c4ff", "#bdb2ff"], bg: "#1a1222", ink: "#f3f0f7" },
  { k: "shot", img: "tti", zoom: 1.8 },
  { k: "dither", shape: "simplex", type: "4x4", size: 2, back: COBALT, front: CREAM, bg: "#0b0b0e", ink: "#f3f1ec" },
  { k: "imgdither", img: "qr", back: "#0b1240", front: MINT, type: "2x2", size: 2, bg: "#f3efe4", ink: "#111" },
  { k: "mesh", colors: ["#0b1240", COBALT, "#4f6bff", "#c3ccff"], bg: "#f0ece3", ink: "#111" },
  { k: "shotdither", img: "ss", back: "#140d02", front: "#ffb35c", type: "4x4", size: 2 },
  { k: "dither", shape: "sphere", type: "2x2", size: 4, back: "#101010", front: "#f3efe4", bg: ORANGE, ink: "#111" },
  { k: "grain", back: "#050508", colors: ["#3b0a45", "#ff5fa2", "#ffd166", "#7cd6ff"], shape: "blob", bg: "#efe9dc", ink: "#111" },
  { k: "shot", img: "ss", zoom: 2.2 },
  { k: "halftone", img: "tti", back: "#0a0a0a", front: "#8c9bff", bg: "#f2eee7", ink: "#111" },
  { k: "dither", shape: "warp", type: "8x8", size: 3, back: "#0c2c25", front: "#c8f5e3", bg: "#3b1452", ink: "#fff" },
  { k: "shot", img: "pdf", zoom: 2.4 },
  { k: "mesh", colors: ["#0b1240", "#2445e6", "#ff6a2b", "#ffd166"], bg: INK, ink: "#f3f1ec" },
  { k: "dither", shape: "sphere", type: "8x8", size: 4, back: INK, front: "#4f6bff", bg: CREAM, ink: "#111" },
];
const SHOTS = CUTS.slice(0, -1).map((t0, i) => {
  const r = rng(77 + i * 13);
  return { i, t0, t1: CUTS[i + 1], look: LOOKS[i % LOOKS.length], R: 1500 + r() * 1300, top: 460 + r() * 120, cx: 960 + (r() - 0.5) * 140, frame0: 2000 + r() * 40000 };
});

/* ---------- pieces ---------- */
const shaderBase = (frame) => ({ speed: 0, frame, minPixelRatio: 1, maxPixelCount: W * H, webGlContextAttributes: { preserveDrawingBuffer: true }, style: { position: "absolute", inset: 0, width: W, height: H } });

/** Zoom an image shader onto the interesting part of its screenshot. */
const focusSizing = () => ({});
/** Screenshots pre-cropped (16:9, ~1.8× zoom) around their focus point, for the image shaders. */
const CROP = {};

function Surface({ look, frame }) {
  const b = shaderBase(frame);
  switch (look.k) {
    case "dither": return <Dithering {...b} colorBack={look.back} colorFront={look.front} shape={look.shape} type={look.type} size={look.size} scale={look.shape === "sphere" ? 1.25 : 1.1} />;
    case "mesh": return <MeshGradient {...b} colors={look.colors} distortion={0.85} swirl={0.45} grainOverlay={0.12} />;
    case "grain": return <GrainGradient {...b} colorBack={look.back} colors={look.colors} shape={look.shape} softness={0.6} intensity={0.45} noise={0.35} />;
    case "warp": return <Warp {...b} colors={look.colors} proportion={0.45} softness={1} distortion={0.3} swirl={0.8} swirlIterations={10} shape="checks" shapeScale={0.12} />;
    case "swirl": return <Swirl {...b} colorBack={look.back} colors={look.colors} bandCount={4} twist={0.35} softness={0.5} noise={0.15} />;
    case "imgdither": return <ImageDithering {...b} image={CROP[look.img]} colorBack={look.back} colorFront={look.front} colorHighlight={look.front} type={look.type} size={look.size} colorSteps={2} originalColors={false} fit="cover" {...focusSizing(look.img)} />;
    case "halftone": return <HalftoneDots {...b} image={CROP[look.img]} colorBack={look.back} colorFront={look.front} size={0.45} radius={1.1} contrast={0.55} originalColors={false} fit="cover" {...focusSizing(look.img, 1.6)} />;
    case "fluted": return <FlutedGlass {...b} image={CROP[look.img]} fit="cover" size={0.45} distortion={0.5} {...focusSizing(look.img, 1.5)} />;
    default: return null;
  }
}

/** Serif words set along a circle concentric with the arc. */
function ArcWords({ text, cx, cy, r, color, alpha }) {
  const d = `M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`;
  return (
    <svg width={W} height={H} style={{ position: "absolute", inset: 0, opacity: alpha }}>
      <path id="wp" d={d} fill="none" />
      <text fill={color} style={{ font: '112px "Instrument Serif"' }}>
        <textPath href="#wp" startOffset="50%" textAnchor="middle">{text}</textPath>
      </text>
    </svg>
  );
}

function ArcShot({ s, t, word }) {
  const k = prog(t, s.t0, s.t1);
  const z = 1 + 0.04 * k;
  const cy = s.top + s.R;
  const frame = s.frame0 + (t - s.t0) * 1600;
  return (
    <div style={{ position: "absolute", inset: 0, background: s.look.bg }}>
      <div style={{ position: "absolute", inset: 0, transform: `scale(${z})`, transformOrigin: `${s.cx}px ${s.top}px` }}>
        <div style={{ position: "absolute", inset: 0, clipPath: `circle(${s.R}px at ${s.cx}px ${cy}px)` }}>
          <Surface key={s.i} look={s.look} frame={frame} />
          <div style={{ position: "absolute", inset: 0, background: `linear-gradient(180deg, rgba(0,0,0,0) ${s.top}px, rgba(0,0,0,0.38) ${H}px)` }} />
        </div>
        <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
          <circle cx={s.cx} cy={cy} r={s.R} fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="2.5" style={{ filter: "drop-shadow(0 0 8px rgba(255,255,255,0.35))" }} />
        </svg>
      </div>
      {word && <ArcWords text={word.text} cx={s.cx} cy={cy} r={s.R + 34} color={s.look.ink} alpha={outExpo(prog(t, word.t0, word.t0 + 0.18))} />}
    </div>
  );
}

/** Full-bleed product close-up: clean, or run through the dithering shader in a duotone. */
function ProductShot({ s, t, word }) {
  const k = prog(t, s.t0, s.t1);
  const [fx, fy] = FOCUS[s.look.img];
  const zoom = (s.look.zoom ?? 1.2) * (1 + 0.05 * k);
  const frame = s.frame0 + (t - s.t0) * 1600;
  return (
    <div style={{ position: "absolute", inset: 0, background: "#000", overflow: "hidden" }}>
      {s.look.k === "shotdither" ? (
        <ImageDithering key={s.i} {...shaderBase(frame)} image={CROP[s.look.img]} colorBack={s.look.back} colorFront={s.look.front} colorHighlight={s.look.front} type={s.look.type} size={s.look.size} colorSteps={2} originalColors={false} fit="cover" {...focusSizing(s.look.img, 1.5 * (1 + 0.05 * k))} />
      ) : (
        <img
          src={SRC[s.look.img]}
          style={{ position: "absolute", left: 0, top: -60, width: 1920, height: 1200, transformOrigin: `${fx * 1920}px ${fy * 1200}px`, transform: `scale(${zoom})` }}
        />
      )}
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(70% 70% at 50% 50%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.45) 100%)" }} />
      {word && <div style={{ position: "absolute", inset: 0, background: "radial-gradient(55% 40% at 50% 34%, rgba(0,0,0,0.62), rgba(0,0,0,0) 100%)" }} />}
      {word && (
        <div style={{ position: "absolute", left: 0, right: 0, top: 300, textAlign: "center", font: '112px "Instrument Serif"', color: "#fff", textShadow: "0 4px 40px rgba(0,0,0,0.8), 0 0 2px rgba(0,0,0,0.6)", opacity: outExpo(prog(t, word.t0, word.t0 + 0.18)) }}>
          {word.text}
        </div>
      )}
    </div>
  );
}

/* ---------- sky (opening, line, end card) ---------- */
function Sky({ t, top, glow, children }) {
  const R = 2600, cx = 960, cy = top + R;
  const layers = [[150, `rgba(40,90,190,${0.32 * glow})`, 60], [60, `rgba(120,160,220,${0.35 * glow})`, 30], [26, `rgba(255,120,50,${0.85 * glow})`, 16], [5, `rgba(255,214,170,${glow})`, 5]];
  return (
    <div style={{ position: "absolute", inset: 0, background: "#07080c" }}>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <defs>
          {layers.map(([, , blur], i) => (
            <filter key={i} id={`b${i}`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation={blur / 2} /></filter>
          ))}
          <linearGradient id="pl" x1="0" y1={top} x2="0" y2={H} gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#151b28" /><stop offset="0.25" stopColor="#0a0d14" /><stop offset="1" stopColor="#05060a" /></linearGradient>
        </defs>
        {layers.map(([lw, col], i) => (<circle key={i} cx={cx} cy={cy} r={R} fill="none" stroke={col} strokeWidth={lw} filter={`url(#b${i})`} />))}
        <circle cx={cx} cy={cy} r={R - 2} fill="url(#pl)" />
      </svg>
      {children}
    </div>
  );
}

/* ---------- film grain + vignette ---------- */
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
    scene = <Sky t={t} top={820 - 60 * k} glow={0.35 + 0.65 * k} />;
  } else if (s) {
    scene = s.look.k === "shot" || s.look.k === "shotdither" ? <ProductShot s={s} t={t} word={word} /> : <ArcShot s={s} t={t} word={word} />;
  } else if (t < 17.75) {
    const a = outCubic(prog(t, 16.0, 16.35));
    scene = (
      <Sky t={t} top={760} glow={1}>
        <div style={{ position: "absolute", left: 0, right: 0, top: 380, textAlign: "center", font: '104px "Instrument Serif"', color: "#f3f1ec", opacity: a, transform: `translateY(${(1 - a) * 12}px)` }}>Every file tool you need.</div>
      </Sky>
    );
  } else {
    const k = prog(t, 17.75, 20);
    const a = outCubic(prog(t, 17.75, 18.15)), b = outCubic(prog(t, 18.45, 18.9));
    scene = (
      <Sky t={t} top={930 - 40 * outCubic(k)} glow={1}>
        <div style={{ position: "absolute", left: 0, right: 0, top: 455, display: "flex", justifyContent: "center", alignItems: "center", gap: 22, opacity: a }}>
          <img src="file:///home/user/ineedthis/app/public/icon.svg" width={78} height={78} />
          <span style={{ font: '600 76px "Manrope"', color: "#f6f6f8", letterSpacing: "-0.03em" }}>INeedThis</span>
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, top: 572, textAlign: "center", font: '40px "Instrument Serif"', color: "#b9bdc9", opacity: b }}>ineedthis.site · free, no uploads</div>
      </Sky>
    );
  }
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
      {scene}
      <div style={{ position: "absolute", inset: 0, backgroundImage: `url(${GRAIN_URL})`, backgroundPosition: `${(Math.floor(t * 24) * 137) % 512}px ${(Math.floor(t * 24) * 71) % 512}px`, mixBlendMode: "overlay", opacity: 0.1, pointerEvents: "none" }} />
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(60% 65% at 50% 50%, rgba(0,0,0,0) 60%, rgba(0,0,0,0.35) 100%)" }} />
      <div style={{ position: "absolute", inset: 0, background: "#000", opacity: outCubic(prog(t, 19.55, 20.0)) }} />
    </div>
  );
}

const root = createRoot(document.getElementById("root"));
window.setT = (t) => flushSync(() => root.render(<App t={t} />));
window.shotIndex = (t) => { const s = SHOTS.find((x) => t >= x.t0 && t < x.t1); return s ? s.i : -1; };
window.ready = (async () => {
  await Promise.all(Object.entries(SRC).map(([k, src]) => new Promise((res) => { const i = new Image(); i.onload = () => { IMG[k] = i; res(); }; i.onerror = res; i.src = src; })));
  for (const [k, img] of Object.entries(IMG)) {
    const [fx, fy] = FOCUS[k];
    const cw = Math.round(img.width / 1.8), ch = Math.round((cw * 9) / 16);
    const x = Math.round(Math.min(img.width - cw, Math.max(0, fx * img.width - cw / 2)));
    const y = Math.round(Math.min(img.height - ch, Math.max(0, fy * img.height - ch / 2)));
    const c = document.createElement("canvas"); c.width = cw; c.height = ch;
    c.getContext("2d").drawImage(img, x, y, cw, ch, 0, 0, cw, ch);
    const out = new Image(); out.src = c.toDataURL("image/png"); await out.decode(); CROP[k] = out;
  }
  await document.fonts.load('112px "Instrument Serif"');
  await document.fonts.load('600 76px "Manrope"');
  await document.fonts.ready;
})();
