"use client";

import { useEffect, useState } from "react";

type Tool = { name: string; path: string };

/** The tool pages that sit in this browser's offline cache. */
export default function SavedTools({ tools }: { tools: Tool[] }) {
  const [saved, setSaved] = useState<Tool[] | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      const paths = new Set<string>();
      try {
        for (const key of await caches.keys()) {
          if (!key.startsWith("ineedthis-")) continue;
          const cache = await caches.open(key);
          for (const req of await cache.keys()) paths.add(new URL(req.url).pathname);
        }
      } catch {
        // Cache Storage unavailable (private mode): show nothing saved.
      }
      if (live) setSaved(tools.filter((t) => paths.has(t.path)));
    })();
    return () => {
      live = false;
    };
  }, [tools]);

  if (saved === null) return null;
  if (saved.length === 0) {
    return (
      <p className="max-w-sm text-[14px] text-muted-foreground">
        No tools are saved yet. Open a tool once while you&apos;re online and it will work offline from then on.
      </p>
    );
  }
  return (
    <div className="flex w-full max-w-md flex-col gap-3">
      <h2 className="text-[13px] font-medium text-muted-foreground">Saved on this device</h2>
      <ul className="flex flex-wrap justify-center gap-2">
        {saved.map((t) => (
          <li key={t.path}>
            {/* Plain link: a full page load the service worker answers from its cache. */}
            <a
              href={t.path}
              className="inline-flex min-h-10 items-center rounded-lg border border-border bg-card px-3 text-[14px] font-medium text-foreground transition-colors duration-150 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {t.name}
            </a>
          </li>
        ))}
        <li>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- full load, answered from the offline cache */}
          <a
            href="/"
            className="inline-flex min-h-10 items-center rounded-lg px-3 text-[14px] font-medium text-muted-foreground underline-offset-4 hover:underline"
          >
            All tools
          </a>
        </li>
      </ul>
    </div>
  );
}
