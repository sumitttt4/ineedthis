import type { NextConfig } from "next";

import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

function buildId(): string {
  const ciSha = process.env.WORKERS_CI_COMMIT_SHA || process.env.GITHUB_SHA;
  if (ciSha) return ciSha.slice(0, 12);
  try {
    return execSync("git rev-parse --short=12 HEAD", { stdio: ["ignore", "pipe", "ignore"] })
      .toString()
      .trim();
  } catch {
    return Date.now().toString(36);
  }
}

/**
 * Where ffmpeg.wasm is loaded from. Self-hosted (/ffmpeg) everywhere except
 * Cloudflare (FFMPEG_FROM_CDN=1), whose 25 MiB per-asset cap is smaller than the
 * 32 MB core. The CDN URL is pinned to the exact installed @ffmpeg/core version.
 */
function ffmpegBaseUrl(): string {
  if (process.env.FFMPEG_FROM_CDN !== "1") return "/ffmpeg";
  const { version } = JSON.parse(
    readFileSync(join(process.cwd(), "node_modules/@ffmpeg/core/package.json"), "utf8")
  ) as { version: string };
  return `https://cdn.jsdelivr.net/npm/@ffmpeg/core@${version}/dist/esm`;
}

function installedVersion(pkg: string): string {
  return (JSON.parse(readFileSync(join(process.cwd(), "node_modules", pkg, "package.json"), "utf8")) as { version: string })
    .version;
}

const isDev = process.env.NODE_ENV !== "production";

/** Cloudflare Web Analytics: cookieless, no PII. Off unless a beacon token is configured. */
const CF_BEACON_TOKEN = process.env.NEXT_PUBLIC_CF_BEACON_TOKEN ?? "";
const ANALYTICS_SCRIPT = CF_BEACON_TOKEN ? ["https://static.cloudflareinsights.com"] : [];
const ANALYTICS_CONNECT = CF_BEACON_TOKEN ? ["https://cloudflareinsights.com"] : [];

/* ---- Third-party origins, each pinned to what the code actually loads ---------------- */

/** ffmpeg.wasm core: only off-origin on the Cloudflare build (see ffmpegBaseUrl). */
const FFMPEG_CONNECT = process.env.FFMPEG_FROM_CDN === "1" ? [`${ffmpegBaseUrl()}/`] : [];
/** onnxruntime-web glue + wasm, which transformers.js fetches from jsDelivr at this exact version. */
const ONNX_CDN = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${installedVersion("onnxruntime-web")}/dist/`;
/**
 * Model weights: the Hub redirects to its LFS / Xet storage hosts, whose names vary by region,
 * so those two storage domains are listed as subdomain wildcards.
 */
const HF_HOSTS = ["https://huggingface.co", "https://*.huggingface.co", "https://*.hf.co"];

/* ---- Routes, grouped by what they need --------------------------------------------- */

/** Tool pages that load ffmpeg.wasm. */
const FFMPEG_ROUTES = [
  "convert-to-mp4", "compress-video", "trim-video", "video-to-gif", "mp4-to-mp3", "increase-volume",
  "remove-audio-from-video", "audio-cutter", "change-video-speed", "rotate-video", "voice-recorder",
  "transcribe-audio-to-text", "subtitle-generator", "merge-videos",
];
/** Tool pages that download an AI model. */
const AI_ROUTES = ["remove-background", "transcribe-audio-to-text", "subtitle-generator"];
/** Heavy WASM pages that benefit from SharedArrayBuffer (cross-origin isolation). */
const ISOLATED_ROUTES = [
  "compress-video", "convert-to-mp4", "trim-video", "video-to-gif", "transcribe-audio-to-text",
  "subtitle-generator", "remove-background", "merge-videos",
];
/** OCR: tesseract.js worker, WebAssembly core and language data from jsDelivr at pinned versions. */
const OCR_ROUTES = ["ocr-pdf"];
const OCR_CDN = [
  "https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/",
  "https://cdn.jsdelivr.net/npm/tesseract.js-core@7.0.0/",
  "https://cdn.jsdelivr.net/npm/@tesseract.js-data/",
];
/** Gemini tools: with a visitor's own key, the browser talks to Google's API directly. */
const GEMINI_ROUTES = ["ocr-pdf-and-image", "ai-pdf-assistant"];
const GEMINI_API = ["https://generativelanguage.googleapis.com"];
const VIDEO_DOWNLOADER_ROUTE = "video-downloader";
const P2P_ROUTE = "send-files-p2p";

/**
 * The P2P pairing room's WebSocket. 'self' already covers same-origin wss: in current browsers;
 * the explicit origin is for older Safari. In dev it can point at a separate `wrangler dev`.
 */
function p2pSignalOrigins(): string[] {
  const site = new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://ineedthis.site");
  const out = [`wss://${site.host}`];
  const override = process.env.NEXT_PUBLIC_P2P_SIGNAL_URL;
  if (override) out.push(new URL(override).origin);
  return out;
}

/** Build a CSP. Every page starts from "nothing leaves this origin" and opts in per route. */
function csp({ connect = [] as string[], script = [] as string[], img = [] as string[] } = {}): string {
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    // Next.js inlines its bootstrap and the theme script, so 'unsafe-inline' is required without
    // nonces. 'wasm-unsafe-eval' lets WebAssembly compile; blob: covers ffmpeg's core, which is
    // turned into a blob: URL before it runs. Dev adds 'unsafe-eval' for webpack's eval source maps.
    "script-src": ["'self'", "'unsafe-inline'", "'wasm-unsafe-eval'", "blob:", ...(isDev ? ["'unsafe-eval'"] : []), ...ANALYTICS_SCRIPT, ...script],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", ...img],
    "font-src": ["'self'", "data:"],
    "media-src": ["'self'", "data:", "blob:"],
    // data:/blob: are local reads (QR PNG export, previews), not network traffic.
    "connect-src": ["'self'", "data:", "blob:", ...(isDev ? ["ws:"] : []), ...ANALYTICS_CONNECT, ...connect],
    "worker-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
    "object-src": ["'none'"],
    "frame-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  const out = Object.entries(directives).map(([k, v]) => `${k} ${[...new Set(v)].join(" ")}`);
  if (!isDev) out.push("upgrade-insecure-requests");
  return out.join("; ");
}

const CSP_LOCAL = csp();
const CSP_FFMPEG = csp({ connect: FFMPEG_CONNECT });
const CSP_AI = csp({ connect: [...FFMPEG_CONNECT, ONNX_CDN, ...HF_HOSTS], script: [ONNX_CDN] });
/** The video downloader talks to its own /api only; thumbnails come from the video's host. */
const CSP_VIDEO_DOWNLOADER = csp({ img: ["https:"] });
const CSP_P2P = csp({ connect: p2pSignalOrigins() });
/** The home page can open any tool in a dialog (drop a file → pick a tool), so it gets the union. */
const CSP_OCR = csp({ connect: OCR_CDN, script: OCR_CDN });
const CSP_GEMINI = csp({ connect: GEMINI_API });
const CSP_HOME = csp({ connect: [...FFMPEG_CONNECT, ONNX_CDN, ...HF_HOSTS, ...OCR_CDN, ...GEMINI_API], script: [ONNX_CDN, ...OCR_CDN], img: ["https:"] });

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self), display-capture=(self)" },
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]),
];

/**
 * Pages only. Worker scripts (/_next/static, /ffmpeg, /qpdf, pdf.worker) take the CSP of their own
 * response, so a page policy on them would block the speech model's downloads inside its worker.
 */
const PAGES = "((?!_next/|ffmpeg/|qpdf/|textures/|api/|sw\\.js|pdf\\.worker).*)";
const routeGroup = (slugs: string[]) => `/:slug(${slugs.join("|")})`;
const cspHeader = (value: string) => [{ key: "Content-Security-Policy", value }];

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_BUILD_ID: buildId(),
    NEXT_PUBLIC_FFMPEG_BASE_URL: ffmpegBaseUrl(),
  },
  poweredByHeader: false,
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.ineedthis.site" }],
        destination: "https://ineedthis.site/:path*",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Later entries override earlier ones for the same header key, most specific last.
      { source: `/:path${PAGES}`, headers: cspHeader(CSP_LOCAL) },
      { source: "/", headers: cspHeader(CSP_HOME) },
      { source: routeGroup(FFMPEG_ROUTES), headers: cspHeader(CSP_FFMPEG) },
      { source: routeGroup(AI_ROUTES), headers: cspHeader(CSP_AI) },
      { source: routeGroup(OCR_ROUTES), headers: cspHeader(CSP_OCR) },
      { source: routeGroup(GEMINI_ROUTES), headers: cspHeader(CSP_GEMINI) },
      { source: `/${VIDEO_DOWNLOADER_ROUTE}`, headers: cspHeader(CSP_VIDEO_DOWNLOADER) },
      { source: `/${P2P_ROUTE}`, headers: cspHeader(CSP_P2P) },
      {
        // SharedArrayBuffer for multi-threaded WASM. credentialless (not require-corp) so
        // cross-origin model/CDN fetches keep working without CORP headers on every response.
        source: routeGroup(ISOLATED_ROUTES),
        headers: [
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Embedder-Policy", value: "credentialless" },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      {
        source: "/ffmpeg/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      // Worker scripts must carry COEP themselves, or a cross-origin-isolated page can't start
      // them (Chrome blocks the script: ERR_BLOCKED_BY_RESPONSE). Harmless on other pages.
      // On Cloudflare, static assets skip these headers; public/_headers mirrors this rule.
      ...["/ffmpeg/:path*", "/_next/static/:path*", "/qpdf/:path*", "/pdf.worker.min.mjs"].map((source) => ({
        source,
        headers: [{ key: "Cross-Origin-Embedder-Policy", value: "credentialless" }],
      })),
    ];
  },
  serverExternalPackages: ["libheif-js"],
  webpack: (config, { isServer, webpack }) => {
    if (!isServer) {
      // transformers.js: never bundle its Node-only backends for the browser.
      config.resolve.alias = {
        ...config.resolve.alias,
        sharp$: false,
        "onnxruntime-node$": false,
      };
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        // 7z-wasm imports node:module only when it runs under Node.
        module: false,
        https: false,
        http: false,
        os: false,
        stream: false,
        crypto: false,
      };
      config.plugins.push(
        new webpack.NormalModuleReplacementPlugin(/^node:/, (resource: any) => {
          resource.request = resource.request.replace(/^node:/, "");
        })
      );
    }
    return config;
  },
};

export default nextConfig;
