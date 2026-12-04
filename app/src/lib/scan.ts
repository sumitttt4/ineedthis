/**
 * Image maths for Scan to PDF: perspective-correct a photographed page from four corners, and
 * clean it up so it looks like a scan (flat white paper, dark ink). Plain canvas, no libraries.
 */

export type Pt = { x: number; y: number };
/** Corners in the source image, as fractions: top-left, top-right, bottom-right, bottom-left. */
export type Quad = [Pt, Pt, Pt, Pt];
export type ScanFilter = "document" | "enhance" | "gray" | "original";

export const FULL_QUAD: Quad = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
];

/** Solves A·x = b (n×n) by Gaussian elimination with partial pivoting. */
function solve(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    const d = M[c][c] || 1e-12;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const k = M[r][c] / d;
      for (let j = c; j <= n; j++) M[r][j] -= k * M[c][j];
    }
  }
  return M.map((row, i) => row[n] / (row[i] || 1e-12));
}

/** Homography taking the unit square's corners (0,0),(1,0),(1,1),(0,1) to `q`. */
function squareTo(q: Pt[]): number[] {
  const src: Array<[number, number]> = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ];
  const A: number[][] = [];
  const b: number[] = [];
  src.forEach(([u, v], i) => {
    const { x, y } = q[i];
    A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]);
    b.push(x);
    A.push([0, 0, 0, u, v, 1, -u * y, -v * y]);
    b.push(y);
  });
  return [...solve(A, b), 1];
}

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

/** Output size for a quad: the page's average edge lengths, capped at `maxSide`. */
export function quadSize(src: { width: number; height: number }, q: Quad, maxSide: number) {
  const P = q.map((p) => ({ x: p.x * src.width, y: p.y * src.height }));
  let w = (dist(P[0], P[1]) + dist(P[3], P[2])) / 2;
  let h = (dist(P[0], P[3]) + dist(P[1], P[2])) / 2;
  const k = Math.min(1, maxSide / Math.max(w, h));
  w = Math.max(1, Math.round(w * k));
  h = Math.max(1, Math.round(h * k));
  return { w, h };
}

/** Warps the quad in `src` to an upright rectangle. */
export function warp(src: HTMLCanvasElement, q: Quad, maxSide: number): HTMLCanvasElement {
  const { w, h } = quadSize(src, q, maxSide);
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const isFull = q.every((p, i) => Math.abs(p.x - FULL_QUAD[i].x) < 1e-3 && Math.abs(p.y - FULL_QUAD[i].y) < 1e-3);
  if (isFull) {
    out.getContext("2d")!.drawImage(src, 0, 0, w, h);
    return out;
  }
  const S = src.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, src.width, src.height);
  const sd = S.data, SW = src.width, SH = src.height;
  const H = squareTo(q.map((p) => ({ x: p.x * SW, y: p.y * SH })));
  const ctx = out.getContext("2d")!;
  const O = ctx.createImageData(w, h);
  const od = O.data;
  for (let j = 0; j < h; j++) {
    const v = (j + 0.5) / h;
    for (let i = 0; i < w; i++) {
      const u = (i + 0.5) / w;
      const z = H[6] * u + H[7] * v + H[8];
      let x = (H[0] * u + H[1] * v + H[2]) / z - 0.5;
      let y = (H[3] * u + H[4] * v + H[5]) / z - 0.5;
      x = Math.min(SW - 1.001, Math.max(0, x));
      y = Math.min(SH - 1.001, Math.max(0, y));
      const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0;
      const a = (y0 * SW + x0) * 4, b = a + 4, c = a + SW * 4, d = c + 4;
      const o = (j * w + i) * 4;
      for (let k = 0; k < 3; k++) {
        const top = sd[a + k] + (sd[b + k] - sd[a + k]) * fx;
        const bot = sd[c + k] + (sd[d + k] - sd[c + k]) * fx;
        od[o + k] = top + (bot - top) * fy;
      }
      od[o + 3] = 255;
    }
  }
  ctx.putImageData(O, 0, 0);
  return out;
}

/** Rotates by a multiple of 90° clockwise. */
export function rotate(src: HTMLCanvasElement, quarterTurns: number): HTMLCanvasElement {
  const r = ((quarterTurns % 4) + 4) % 4;
  if (!r) return src;
  const out = document.createElement("canvas");
  out.width = r % 2 ? src.height : src.width;
  out.height = r % 2 ? src.width : src.height;
  const ctx = out.getContext("2d")!;
  ctx.translate(out.width / 2, out.height / 2);
  ctx.rotate((r * Math.PI) / 2);
  ctx.drawImage(src, -src.width / 2, -src.height / 2);
  return out;
}

/** The paper's brightness at every pixel: a heavy blur that keeps lighting but loses the ink. */
export function background(src: HTMLCanvasElement): Uint8ClampedArray {
  const small = document.createElement("canvas");
  const k = 48 / Math.max(src.width, src.height);
  small.width = Math.max(2, Math.round(src.width * k));
  small.height = Math.max(2, Math.round(src.height * k));
  const sctx = small.getContext("2d", { willReadFrequently: true })!;
  sctx.drawImage(src, 0, 0, small.width, small.height);
  // Max filter on the small copy: ink is darker than paper, so the local maximum is the paper.
  const d = sctx.getImageData(0, 0, small.width, small.height);
  const g = new Float32Array(small.width * small.height);
  for (let i = 0; i < g.length; i++) g[i] = 0.299 * d.data[i * 4] + 0.587 * d.data[i * 4 + 1] + 0.114 * d.data[i * 4 + 2];
  const m = new Float32Array(g.length);
  for (let y = 0; y < small.height; y++)
    for (let x = 0; x < small.width; x++) {
      let best = 0;
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) {
          const xx = Math.min(small.width - 1, Math.max(0, x + dx)), yy = Math.min(small.height - 1, Math.max(0, y + dy));
          best = Math.max(best, g[yy * small.width + xx]);
        }
      m[y * small.width + x] = best;
    }
  for (let i = 0; i < m.length; i++) d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = m[i];
  sctx.putImageData(d, 0, 0);
  const big = document.createElement("canvas");
  big.width = src.width;
  big.height = src.height;
  const bctx = big.getContext("2d", { willReadFrequently: true })!;
  bctx.imageSmoothingQuality = "high";
  bctx.filter = "blur(2px)";
  bctx.drawImage(small, 0, 0, src.width, src.height);
  const bd = bctx.getImageData(0, 0, src.width, src.height).data;
  const out = new Uint8ClampedArray(src.width * src.height);
  for (let i = 0; i < out.length; i++) out[i] = bd[i * 4];
  return out;
}

/** Applies a scan filter in place and returns the same canvas. */
export function applyFilter(c: HTMLCanvasElement, f: ScanFilter): HTMLCanvasElement {
  if (f === "original") return c;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  if (f === "gray") {
    for (let i = 0; i < d.length; i += 4) {
      const g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      d[i] = d[i + 1] = d[i + 2] = Math.min(255, Math.max(0, (g - 128) * 1.15 + 140));
    }
  } else {
    const bg = background(c);
    for (let p = 0, i = 0; i < d.length; p++, i += 4) {
      const paper = Math.max(40, bg[p]);
      if (f === "document") {
        const g = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / paper;
        // Paper → white, ink → near black, soft in between so thin strokes keep their edges.
        const t = Math.min(1, Math.max(0, (g - 0.55) / 0.33));
        d[i] = d[i + 1] = d[i + 2] = 255 * t * t * (3 - 2 * t);
      } else {
        // Enhance: even out the lighting, keep colour, lift contrast.
        for (let k = 0; k < 3; k++) {
          const v = d[i + k] / paper;
          d[i + k] = Math.min(255, Math.max(0, ((v - 0.5) * 1.35 + 0.55) * 255));
        }
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/** Loads a photo (EXIF orientation applied) into a canvas no bigger than `maxSide`. */
export async function loadPhoto(file: File, maxSide: number): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c;
}

/**
 * Best guess at the page's corners: the bright paper against a darker surface. Thresholds the
 * brightness on a small copy, takes the largest bright region, and picks its extreme corners.
 * Returns the full frame when nothing convincing is found.
 */
export function detectPage(src: HTMLCanvasElement): Quad {
  const k = 160 / Math.max(src.width, src.height);
  const w = Math.max(8, Math.round(src.width * k)), h = Math.max(8, Math.round(src.height * k));
  const s = document.createElement("canvas");
  s.width = w;
  s.height = h;
  const ctx = s.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(src, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  const g = new Float32Array(w * h);
  const hist = new Array(256).fill(0);
  for (let i = 0; i < g.length; i++) {
    g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
    hist[g[i] | 0]++;
  }
  // Otsu threshold.
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sumB = 0, wB = 0, best = 0, thr = 128;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (!wB) continue;
    const wF = g.length - wB;
    if (!wF) break;
    sumB += t * hist[t];
    const mB = sumB / wB, mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) ** 2;
    if (between > best) {
      best = between;
      thr = t;
    }
  }
  // Largest bright 4-connected region.
  const label = new Int32Array(w * h).fill(-1);
  let bestId = -1, bestSize = 0;
  const stack: number[] = [];
  for (let i = 0; i < g.length; i++) {
    if (g[i] <= thr || label[i] !== -1) continue;
    let size = 0;
    stack.push(i);
    label[i] = i;
    while (stack.length) {
      const p = stack.pop()!;
      size++;
      const x = p % w, y = (p / w) | 0;
      const nb = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1];
      for (const n of nb) if (n >= 0 && label[n] === -1 && g[n] > thr) {
          label[n] = i;
          stack.push(n);
        }
    }
    if (size > bestSize) {
      bestSize = size;
      bestId = i;
    }
  }
  const area = bestSize / g.length;
  if (bestId < 0 || area < 0.15 || area > 0.97) return FULL_QUAD;
  // Extreme points along the diagonals give the four corners.
  let tl = 0, tr = 0, br = 0, bl = 0;
  let vtl = Infinity, vtr = -Infinity, vbr = -Infinity, vbl = Infinity;
  for (let i = 0; i < g.length; i++) {
    if (label[i] !== bestId) continue;
    const x = i % w, y = (i / w) | 0;
    if (x + y < vtl) [vtl, tl] = [x + y, i];
    if (x - y > vtr) [vtr, tr] = [x - y, i];
    if (x + y > vbr) [vbr, br] = [x + y, i];
    if (x - y < vbl) [vbl, bl] = [x - y, i];
  }
  const pt = (i: number): Pt => ({ x: Math.min(1, Math.max(0, ((i % w) + 0.5) / w)), y: Math.min(1, Math.max(0, (((i / w) | 0) + 0.5) / h)) });
  const q: Quad = [pt(tl), pt(tr), pt(br), pt(bl)];
  // Reject slivers: each side must be a reasonable share of the frame.
  const sides = [dist(q[0], q[1]), dist(q[1], q[2]), dist(q[2], q[3]), dist(q[3], q[0])];
  return Math.min(...sides) < 0.2 ? FULL_QUAD : q;
}
