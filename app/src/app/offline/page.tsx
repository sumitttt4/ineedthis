import type { Metadata } from "next";
import { TOOLS } from "@/components/tools/tools-registry";
import { toolSlug } from "@/lib/tool-pages";
import SavedTools from "./saved-tools";

export const metadata: Metadata = {
  title: "You're offline",
  robots: { index: false, follow: false },
};

/**
 * Served by the service worker when you open a page offline that was never saved.
 * Lists the tool pages this browser has saved, which do work without a connection.
 */
export default function OfflinePage() {
  const tools = TOOLS.filter((t) => t.category !== "p2p" || t.id === "p2p-transfer").map((t) => ({
    name: t.name,
    path: `/${toolSlug(t.id)}`,
  }));
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-background px-6 py-16 text-center">
      <div className="flex max-w-md flex-col gap-2">
        <h1 className="text-balance text-[28px] font-semibold tracking-[-0.03em] text-foreground sm:text-[34px]">
          You&apos;re offline
        </h1>
        <p className="text-[14px] text-muted-foreground">
          This page isn&apos;t saved on this device yet. Tools you&apos;ve opened before still work without a connection.
        </p>
      </div>
      <SavedTools tools={tools} />
    </main>
  );
}
