// INeedThis service worker.
// Cache name is versioned by the build id passed in the registration URL
// (/sw.js?v=<build>), so every deploy gets a fresh cache and old ones are purged.
const VERSION = new URL(self.location.href).searchParams.get("v") || "dev";
const CACHE = `ineedthis-${VERSION}`;
const SHELL = ["/", "/offline", "/manifest.webmanifest", "/icon.svg"];

// Version-pinned runtimes on jsDelivr: immutable, so cache them forever.
const CDN_PREFIXES = [
  "/npm/@ffmpeg/core@",
  "/npm/onnxruntime-web@",
  "/npm/@huggingface/transformers@",
  "/npm/tesseract.js@",
  "/npm/tesseract.js-core@",
  "/npm/@tesseract.js-data/",
];
const isPinnedCdn = (url) =>
  url.hostname === "cdn.jsdelivr.net" && CDN_PREFIXES.some((p) => url.pathname.startsWith(p));

/** URLs the service worker may store when a page asks (see "cache-urls" below). */
function cacheable(url) {
  if (isPinnedCdn(url)) return true;
  if (url.origin !== self.location.origin) return false;
  return !url.pathname.startsWith("/api/");
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then(async (cache) => {
        await cache.addAll(SHELL);
        // The offline page must run without a network, so keep the scripts and styles it uses too.
        const html = await (await cache.match("/offline")).text();
        const assets = [...new Set(html.match(/\/_next\/static\/[^"'\s)\\]+/g) || [])];
        await Promise.all(assets.map((u) => cache.add(u).catch(() => {})));
      })
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("ineedthis-") || k.startsWith("file-studio-"))
            .filter((k) => k !== CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

async function putInCache(request, response) {
  if (response && response.ok && (response.type === "basic" || response.type === "cors")) {
    const cache = await caches.open(CACHE);
    await cache.put(request, response.clone());
  }
  return response;
}

// Network first: HTML navigations, so new deploys show up immediately.
async function networkFirst(request) {
  try {
    return await putInCache(request, await fetch(request));
  } catch {
    // Offline: the page as last seen, else a page listing the tools that are saved for offline use.
    // Never the home page in its place: a tool's URL showing home looks like a broken link.
    return (
      (await caches.match(request, { ignoreSearch: true, ignoreVary: true })) ||
      (await caches.match("/offline")) ||
      Response.error()
    );
  }
}

// Cache first: content-hashed bundles and the heavy WASM / worker runtimes.
async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  return putInCache(request, await fetch(request));
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  if (isPinnedCdn(url)) {
    event.respondWith(cacheFirst(request));
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request));
    return;
  }

  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/ffmpeg/") ||
    url.pathname === "/pdf.worker.min.mjs" ||
    url.pathname.endsWith(".wasm")
  ) {
    event.respondWith(cacheFirst(request));
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((res) => putInCache(request, res))
        .catch(() => cached);
      return cached || network;
    })
  );
});

// A page asks us to keep what it has already loaded: itself (the first visit happens before this
// worker controls the page, so its HTML and early bundles were never seen here) and the engine
// code it just warmed up. That's what makes "open a tool, go offline, use it" work.
self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "cache-urls" || !Array.isArray(data.urls)) return;
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const seen = new Set();
      for (const raw of data.urls.slice(0, 400)) {
        let url;
        try {
          url = new URL(raw, self.location.origin);
        } catch {
          continue;
        }
        url.hash = "";
        if (!cacheable(url) || seen.has(url.href)) continue;
        seen.add(url.href);
        if (await cache.match(url.href, { ignoreVary: true })) continue;
        try {
          const res = await fetch(url.href, { credentials: "same-origin" });
          if (res.ok) await cache.put(url.href, res);
        } catch {
          // Offline or blocked: skip; the next visit tries again.
        }
      }
    })()
  );
});
