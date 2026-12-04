"use client";

/**
 * Offline readiness for the tool on screen.
 *
 * Next.js loads each tool's engine (pdf.js, pdf-lib, qpdf, ffmpeg's wrapper, …) only when the tool
 * is first used. That's good for page weight, but it means "open a tool, go offline, use it" would
 * fail. So once a tool page is controlled by the service worker, we load that tool's engine code
 * in idle time; the service worker caches it (and the page itself), and the tool then works
 * without a connection.
 *
 * Deliberately not warmed: ffmpeg's ~31 MB core (video/audio tools) and AI models. Those download
 * on first use and are cached from then on, so those tools work offline after one online run.
 * Nothing is warmed when the browser asks to save data.
 */

type Loader = () => Promise<unknown>;

const PDF: Loader[] = [
  () => import("@/lib/pdfjs").then((m) => m.loadPdfJs()),
  () => import("pdf-lib"),
  () => import("@/engines/pdf/pdf-engine"),
  () => fetch("/pdf.worker.min.mjs"),
  () => import("@/lib/qpdf"),
  () => fetch("/qpdf/qpdf.wasm"),
  () => import("@/lib/run-engine").then((m) => m.warmEngineWorker()),
];
const IMAGE: Loader[] = [
  () => import("@/engines/image/image-engine"),
  () => import("piexifjs"),
  () => import("jszip"),
  () => import("pdf-lib"),
  () => import("@/lib/run-engine").then((m) => m.warmEngineWorker()),
];
const MEDIA: Loader[] = [
  () => import("@/engines/media/media-engine"),
  () => import("@ffmpeg/ffmpeg"),
  () => import("@ffmpeg/util"),
  () => fetch("/ffmpeg/class/worker.js"),
  () => fetch("/ffmpeg/class/const.js"),
  () => fetch("/ffmpeg/class/errors.js"),
];
const DATA: Loader[] = [
  () => import("@/engines/data/data-engine"),
  () => import("jszip"),
  () => import("fflate"),
  () => import("@/engines/data/md5"),
  () => import("@/lib/run-engine").then((m) => m.warmEngineWorker()),
];

/** Extra libraries particular tools need on top of their category's. */
const EXTRA: Record<string, Loader[]> = {
  "docx-to-pdf": [() => import("mammoth"), () => import("@/engines/pdf/document-engine")],
  "pdf-to-docx": [() => import("jszip"), () => import("@/engines/pdf/document-engine")],
  "xlsx-to-pdf": [() => import("xlsx"), () => import("@/engines/pdf/document-engine")],
  "pdf-to-excel": [() => import("xlsx")],
  "pdf-ocr": [() => import("tesseract.js")],
  "md-to-pdf": [() => import("marked"), () => import("@/engines/pdf/document-engine")],
  "pdf-to-pptx": [() => import("pptxgenjs"), () => import("@/engines/pdf/document-engine")],
  "image-heic": [() => import("libheif-js")],
  "data-convert": [() => import("xlsx")],
  "qr-studio": [() => import("qrcode")],
  "markdown-to-html": [() => import("marked")],
  "text-diff": [() => import("diff")],
  "hash-generator": [() => import("@/engines/data/md5")],
};

const BY_CATEGORY: Record<string, Loader[]> = { pdf: PDF, image: IMAGE, media: MEDIA, data: DATA };

/** Resolves once a service worker controls this page (or gives up after `ms`). */
function controlled(ms = 15000): Promise<boolean> {
  if (!("serviceWorker" in navigator)) return Promise.resolve(false);
  if (navigator.serviceWorker.controller) return Promise.resolve(true);
  return new Promise((resolve) => {
    const done = () => resolve(!!navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener("controllerchange", done, { once: true });
    setTimeout(done, ms);
  });
}

const idle = () =>
  new Promise<void>((r) => ("requestIdleCallback" in window ? window.requestIdleCallback(() => r(), { timeout: 4000 }) : setTimeout(r, 1500)));

/** Ask the service worker to cache this page and everything it has loaded so far. */
export function cacheLoadedResources() {
  const sw = navigator.serviceWorker?.controller;
  if (!sw) return;
  const urls = [location.href, ...performance.getEntriesByType("resource").map((e) => e.name)];
  sw.postMessage({ type: "cache-urls", urls });
}

let started = false;

export async function warmForOffline(toolId: string, category: string) {
  if (started) return;
  started = true;
  const conn = (navigator as unknown as { connection?: { saveData?: boolean } }).connection;
  if (conn?.saveData) return;
  if (!(await controlled())) return;
  await idle();
  const loaders = [...(BY_CATEGORY[category] ?? []), ...(EXTRA[toolId] ?? [])];
  await Promise.allSettled(loaders.map((load) => load()));
  cacheLoadedResources();
}
