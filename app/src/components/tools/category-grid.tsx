"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import ToolCard from "./tool-card";
import { TOOLS, type ToolCategory } from "./tools-registry";
import { useLanguage } from "@/components/i18n-provider";

/** Tool cards for a category page with live filtering. */
export default function CategoryGrid({ category }: { category: ToolCategory }) {
  const { toolText } = useLanguage();
  const [query, setQuery] = useState("");
  const all = useMemo(() => TOOLS.filter((t) => t.category === category), [category]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter((t) => {
      const loc = toolText(t);
      return `${t.name} ${t.description} ${loc.name} ${loc.description} ${t.formats.join(" ")}`.toLowerCase().includes(q);
    });
  }, [all, query, toolText]);

  return (
    <div className="-mt-2 flex flex-col gap-4">
      {all.length > 4 && (
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Filter ${all.length} tools in this category…`}
            className="h-9 w-full rounded-xl border border-input bg-card pl-9 pr-3 text-[13px] text-foreground outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-primary/40"
          />
        </div>
      )}

      {filtered.length > 0 ? (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((t) => (
            <li key={t.id} className="flex">
              <ToolCard tool={t} className="w-full" />
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-border bg-card p-6 text-center text-[13px] text-muted-foreground">
          No tools in this category match &ldquo;{query}&rdquo;. Press <kbd className="rounded border border-border px-1.5 py-0.5 font-mono text-[11px]">Ctrl K</kbd> to search all {TOOLS.length} tools.
        </p>
      )}
    </div>
  );
}
