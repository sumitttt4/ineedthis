"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, CornerDownLeft, Search, Star, X } from "lucide-react";
import { CATEGORIES, TOOLS, type ToolDefinition } from "@/components/tools/tools-registry";
import { categoryHref, toolSlug } from "@/lib/tool-pages";
import { useToolPrefs } from "@/lib/tool-prefs";
import { useLanguage } from "@/components/i18n-provider";

const POPULAR_IDS = [
  "pdf-compress",
  "pdf-merge",
  "pdf-editor",
  "image-compress-kb",
  "image-bg-remove",
  "invoice-generator",
  "unit-converter",
  "json-formatter",
  "css-gradient-generator",
  "qr-studio",
];

type Entry =
  | { kind: "tool"; id: string; href: string; tool: ToolDefinition }
  | { kind: "category"; id: string; href: string; name: string; count: number };

export default function CommandPalette() {
  const router = useRouter();
  const { toolText, categoryName } = useLanguage();
  const { favorites, recent, isFavorite, toggleFavorite } = useToolPrefs();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const openClean = () => {
      setQuery("");
      setActiveIndex(0);
      setOpen(true);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => {
          if (!prev) {
            setQuery("");
            setActiveIndex(0);
          }
          return !prev;
        });
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("ineedthis-open-palette", openClean);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("ineedthis-open-palette", openClean);
    };
  }, []);

  useEffect(() => {
    if (open) requestAnimationFrame(() => inputRef.current?.focus());
  }, [open]);

  const byId = useMemo(() => new Map(TOOLS.map((t) => [t.id, t])), []);

  const entries = useMemo<Entry[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      const seen = new Set<string>();
      const out: Entry[] = [];
      for (const id of [...favorites.slice(0, 4), ...recent.slice(0, 4), ...POPULAR_IDS]) {
        if (seen.has(id)) continue;
        const tool = byId.get(id);
        if (!tool) continue;
        seen.add(id);
        out.push({ kind: "tool", id: tool.id, href: `/${toolSlug(tool.id)}`, tool });
        if (out.length >= 10) break;
      }
      for (const cat of CATEGORIES) {
        if (cat.id === "all") continue;
        out.push({
          kind: "category",
          id: `cat-${cat.id}`,
          href: categoryHref(cat.id),
          name: categoryName(cat.id, cat.name),
          count: cat.count,
        });
      }
      return out;
    }

    const tokens = q.split(/\s+/).filter(Boolean);
    const matchedTools = TOOLS.filter((tool) => {
      const loc = toolText(tool);
      const hay = `${tool.name} ${tool.description} ${loc.name} ${loc.description} ${tool.category} ${tool.formats.join(" ")} ${tool.id}`.toLowerCase();
      return tokens.every((tok) => hay.includes(tok));
    })
      .sort((a, b) => {
        const aStarts = a.name.toLowerCase().startsWith(q) ? 0 : 1;
        const bStarts = b.name.toLowerCase().startsWith(q) ? 0 : 1;
        return aStarts - bStarts;
      })
      .slice(0, 24)
      .map<Entry>((tool) => ({ kind: "tool", id: tool.id, href: `/${toolSlug(tool.id)}`, tool }));

    const matchedCats = CATEGORIES.filter((c) => c.id !== "all" && categoryName(c.id, c.name).toLowerCase().includes(q)).map<Entry>(
      (cat) => ({
        kind: "category",
        id: `cat-${cat.id}`,
        href: categoryHref(cat.id),
        name: categoryName(cat.id, cat.name),
        count: cat.count,
      })
    );

    return [...matchedTools, ...matchedCats];
  }, [query, favorites, recent, byId, toolText, categoryName]);

  if (!open) return null;

  const navigateTo = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search tools"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-4 pt-[10vh] backdrop-blur-xs"
      onClick={() => setOpen(false)}
    >
      <div
        className="flex max-h-[75vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-border px-4 py-3">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIndex((i) => (entries.length ? (i + 1) % entries.length : 0));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIndex((i) => (entries.length ? (i - 1 + entries.length) % entries.length : 0));
              } else if (e.key === "Enter" && entries[activeIndex]) {
                e.preventDefault();
                navigateTo(entries[activeIndex].href);
              }
            }}
            placeholder={`Search ${TOOLS.length} tools, formats, or categories…`}
            className="min-w-0 flex-1 bg-transparent text-[15px] text-foreground outline-none placeholder:text-muted-foreground"
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close search"
            className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {entries.length === 0 ? (
            <div className="px-4 py-10 text-center text-[13px] text-muted-foreground">
              No tools match &ldquo;{query}&rdquo;. Try PDF, invoice, gradient, JSON, unit, audio, or regex.
            </div>
          ) : (
            <ul role="listbox" className="flex flex-col gap-0.5">
              {entries.map((entry, idx) => {
                const active = idx === activeIndex;
                if (entry.kind === "category") {
                  return (
                    <li key={entry.id} role="option" aria-selected={active}>
                      <button
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => navigateTo(entry.href)}
                        className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[13px] transition-colors ${
                          active ? "bg-secondary text-foreground" : "text-muted-foreground hover:bg-secondary/60"
                        }`}
                      >
                        <span className="font-medium text-foreground">Browse {entry.name}</span>
                        <span className="rounded-full bg-background/80 px-2 py-0.5 text-[11px] tabular-nums text-muted-foreground">
                          {entry.count} tools
                        </span>
                      </button>
                    </li>
                  );
                }
                const { tool } = entry;
                const Icon = tool.icon;
                const loc = toolText(tool);
                const fav = isFavorite(tool.id);
                const isRec = !query && recent.includes(tool.id);
                return (
                  <li key={entry.id} role="option" aria-selected={active} className="flex items-center gap-1">
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => navigateTo(entry.href)}
                      className={`flex min-w-0 flex-1 items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors ${
                        active ? "bg-secondary text-foreground" : "hover:bg-secondary/60"
                      }`}
                    >
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-foreground">
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5">
                          <span className="truncate text-[13.5px] font-medium text-foreground">{loc.name}</span>
                          {isRec && <Clock className="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />}
                        </span>
                        <span className="block truncate text-[12px] text-muted-foreground">{loc.description}</span>
                      </span>
                      <span className="hidden shrink-0 items-center gap-1 sm:flex">
                        {tool.formats.slice(0, 2).map((fmt) => (
                          <span key={fmt} className="rounded bg-background px-1.5 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">
                            {fmt}
                          </span>
                        ))}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleFavorite(tool.id)}
                      aria-label={fav ? `Remove ${loc.name} from favorites` : `Pin ${loc.name} to favorites`}
                      title={fav ? "Remove favorite" : "Pin favorite"}
                      className={`flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
                        fav ? "text-amber-500 hover:bg-secondary" : "text-muted-foreground/60 hover:bg-secondary hover:text-foreground"
                      }`}
                    >
                      <Star className={`size-3.5 ${fav ? "fill-current" : ""}`} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border bg-secondary/30 px-4 py-2 text-[11px] text-muted-foreground">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px]">↑↓</kbd> navigate
            </span>
            <span className="flex items-center gap-1">
              <kbd className="inline-flex items-center rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px]">
                <CornerDownLeft className="size-2.5" />
              </kbd>{" "}
              open
            </span>
            <span className="flex items-center gap-1">
              <kbd className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px]">esc</kbd> close
            </span>
          </div>
          <span className="tabular-nums">{TOOLS.length} local tools</span>
        </div>
      </div>
    </div>
  );
}
