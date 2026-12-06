"use client";

import { useEffect, useState } from "react";

const PING_MS = 30_000;
const ID_KEY = "ineedthis-presence-id";

/** Random per-browser id, so several tabs count as one visitor. Not linked to anything else. */
function presenceId(): string {
  const fresh = () => crypto.randomUUID().replace(/-/g, "");
  try {
    const stored = localStorage.getItem(ID_KEY);
    if (stored && /^[a-z0-9]{8,40}$/.test(stored)) return stored;
    const id = fresh();
    localStorage.setItem(ID_KEY, id);
    return id;
  } catch {
    return fresh();
  }
}

/**
 * How many people have the site open right now, from the edge counter (edge/presence.ts).
 * Pings only while the tab is visible. Returns null until the first answer, or forever if the
 * counter isn't reachable (e.g. local `next start`), so callers can hide the badge.
 */
export function useOnlineCount(): number | null {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    const id = presenceId();
    let timer: ReturnType<typeof setInterval> | undefined;
    let failures = 0;
    let gaveUp = false;
    let controller: AbortController | undefined;

    const ping = async () => {
      controller?.abort();
      controller = new AbortController();
      try {
        const res = await fetch(`/api/presence?id=${id}`, { method: "POST", signal: controller.signal });
        if (res.status === 404 || res.status === 405) {
          // No counter on this server (local `next start`).
          gaveUp = true;
          stop();
          return;
        }
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as { online?: unknown };
        if (typeof data.online === "number" && data.online > 0) {
          setCount(data.online);
          failures = 0;
        }
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        // Stop asking after a few misses: the counter isn't there.
        if (++failures >= 3) {
          gaveUp = true;
          stop();
        }
      }
    };

    const start = () => {
      if (timer || gaveUp) return;
      void ping();
      timer = setInterval(ping, PING_MS);
    };
    const stop = () => {
      clearInterval(timer);
      timer = undefined;
    };
    const onVisibility = () => (document.visibilityState === "visible" ? start() : stop());

    if (document.visibilityState === "visible") start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      controller?.abort();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return count;
}
