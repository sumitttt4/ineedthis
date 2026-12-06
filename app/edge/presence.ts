/**
 * Live "N online" counter: one Durable Object that remembers which browser tabs have pinged in
 * the last minute.
 *
 * - Each page sends a random, per-browser id every 30 seconds while it's visible. The id isn't
 *   tied to an account, IP or cookie, and it's only held in memory. Nothing goes to storage.
 * - An id that hasn't pinged for 70 seconds no longer counts.
 * - If the object is evicted, the count starts again from zero and fills back up within one
 *   ping interval. That's fine for a rough "how many people are here" number.
 */
import { DurableObject } from "cloudflare:workers";

const STALE_MS = 70 * 1000;
const ID_PATTERN = /^[a-z0-9]{8,40}$/;
/** Hard cap so a flood of fake ids can't grow memory without bound. */
const MAX_ENTRIES = 50_000;

export class Presence extends DurableObject {
  private seen = new Map<string, number>();

  async fetch(request: Request): Promise<Response> {
    const now = Date.now();
    const id = new URL(request.url).searchParams.get("id") ?? "";
    if (ID_PATTERN.test(id) && (this.seen.has(id) || this.seen.size < MAX_ENTRIES)) {
      this.seen.set(id, now);
    }
    for (const [key, at] of this.seen) {
      if (now - at > STALE_MS) this.seen.delete(key);
    }
    return Response.json(
      { online: Math.max(1, this.seen.size) },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
}

export function handlePresenceRequest(request: Request, env: { PRESENCE: DurableObjectNamespace }): Response | Promise<Response> {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const url = new URL(request.url);
  // Only this site's pages may ping.
  const origin = request.headers.get("Origin");
  if (origin && new URL(origin).host !== url.host) return new Response("Forbidden", { status: 403 });
  const stub = env.PRESENCE.get(env.PRESENCE.idFromName("global"));
  return stub.fetch(new Request(`https://presence/?id=${encodeURIComponent(url.searchParams.get("id") ?? "")}`));
}
