/**
 * Optional host split: serve the video downloader (the only tool that sends user input to a
 * server) from its own subdomain, so the main site has no server endpoint that handles user
 * content at all. Off unless VIDEO_DOWNLOADER_ORIGIN is set (e.g. "https://dl.ineedthis.site").
 *
 * Main host:  /video-downloader     → 301 to the downloader's own origin
 *             /api/video-downloader → 410, with where it went (for stale tabs and cached pages)
 *             /sitemap.xml          → without the moved page
 * DL host:    /                     → the downloader page (canonical rewritten to this origin)
 *             /api/video-downloader, static files → served as usual
 *             any other page        → 301 back to the main site
 */

export interface HostSplitEnv {
  VIDEO_DOWNLOADER_ORIGIN?: string;
  NEXT_PUBLIC_SITE_URL?: string;
}

export type SplitDecision =
  | { kind: "pass" }
  | { kind: "respond"; response: Response }
  | { kind: "rewrite"; request: Request; canonical: string }
  | { kind: "filter-sitemap"; drop: string };

const PAGE = "/video-downloader";
const API = "/api/video-downloader";

/** Static files and framework internals: served on either host. */
function isAsset(pathname: string): boolean {
  if (pathname.startsWith("/_next/") || pathname.startsWith("/cdn-cgi/")) return true;
  const last = pathname.slice(pathname.lastIndexOf("/") + 1);
  return last.includes(".");
}

function parseOrigin(raw: string | undefined): URL | null {
  if (!raw) return null;
  try {
    return new URL(raw);
  } catch {
    return null;
  }
}

export function decideHostSplit(request: Request, env: HostSplitEnv): SplitDecision {
  const dl = parseOrigin(env.VIDEO_DOWNLOADER_ORIGIN);
  if (!dl) return { kind: "pass" };
  const url = new URL(request.url);

  if (url.host !== dl.host) {
    if (url.pathname === PAGE || url.pathname === `${PAGE}/`) {
      return { kind: "respond", response: Response.redirect(`${dl.origin}/${url.search}`, 301) };
    }
    if (url.pathname.startsWith(API)) {
      return {
        kind: "respond",
        response: Response.json(
          { success: false, error: `The video downloader moved to ${dl.host}.`, movedTo: `${dl.origin}/` },
          { status: 410, headers: { "Cache-Control": "no-store" } }
        ),
      };
    }
    if (url.pathname === "/sitemap.xml") return { kind: "filter-sitemap", drop: PAGE };
    return { kind: "pass" };
  }

  // On the downloader's host.
  if (url.pathname === "/") {
    const target = new URL(url);
    target.pathname = PAGE;
    return { kind: "rewrite", request: new Request(target, request), canonical: `${dl.origin}/` };
  }
  if (url.pathname === PAGE || url.pathname === `${PAGE}/`) {
    return { kind: "respond", response: Response.redirect(`${dl.origin}/${url.search}`, 301) };
  }
  if (url.pathname.startsWith(API) || isAsset(url.pathname)) return { kind: "pass" };

  // Next.js prefetches/navigates with RSC fetches. A cross-origin redirect would fail CORS and
  // log an error; a plain non-RSC response makes Next fall back to a full page load instead,
  // which then follows the 301 below to the main site.
  if (request.headers.get("RSC") === "1" || url.searchParams.has("_rsc")) {
    return {
      kind: "respond",
      response: new Response("", { status: 200, headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" } }),
    };
  }
  const main = parseOrigin(env.NEXT_PUBLIC_SITE_URL) ?? new URL(`https://${dl.host.split(".").slice(1).join(".")}`);
  return { kind: "respond", response: Response.redirect(`${main.origin}${url.pathname}${url.search}`, 301) };
}

/** Point the page's canonical and og:url at the downloader's own origin. */
export function rewriteCanonical(response: Response, canonical: string): Response {
  if (!(response.headers.get("Content-Type") ?? "").includes("text/html")) return response;
  return new HTMLRewriter()
    .on('link[rel="canonical"]', { element: (el) => void el.setAttribute("href", canonical) })
    .on('meta[property="og:url"]', { element: (el) => void el.setAttribute("content", canonical) })
    .transform(response);
}

/** Drop a page's <url> entry from a sitemap. */
export async function filterSitemap(response: Response, dropPath: string): Promise<Response> {
  if (!response.ok) return response;
  const xml = await response.text();
  const escaped = dropPath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const out = xml.replace(new RegExp(`<url>\\s*<loc>[^<]*${escaped}</loc>[\\s\\S]*?</url>\\s*`, "g"), "");
  const headers = new Headers(response.headers);
  headers.delete("Content-Length");
  return new Response(out, { status: response.status, headers });
}
