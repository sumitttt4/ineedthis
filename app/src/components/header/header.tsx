"use client";

import { ThemeToggle } from "@/components/_ui/theme-toggle";
import { LanguageSwitcher } from "@/components/_ui/language-switcher";
import { useLanguage } from "@/components/i18n-provider";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import {
  SearchIcon,
} from "@/components/_ui/icons";
import { CATEGORIES, type ToolCategory } from "@/components/tools/tools-registry";
import { openCommandPalette } from "@/lib/tool-prefs";
import { useOnlineCount } from "@/hooks/use-online-count";

export interface HeaderProps {
  activeCategory: ToolCategory | "all";
  onSelectCategory: (cat: ToolCategory | "all") => void;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  totalToolsCount: number;
}

export default function Header({
  activeCategory,
  onSelectCategory,
  searchQuery,
  onSearchQueryChange,
}: HeaderProps) {
  const { t, categoryName, locale } = useLanguage();
  const onlineCount = useOnlineCount();
  const currentCategoryObj =
    CATEGORIES.find((c) => c.id === activeCategory) ?? CATEGORIES[0];

  return (
    <header className="shrink-0 border-b border-border bg-card/60 backdrop-blur-md sticky top-0 z-40">
      <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Left: sidebar toggle + current category */}
        <div className="flex min-w-0 items-center gap-2.5">
          <SidebarTrigger className="-ml-1 shrink-0" />
          <Separator orientation="vertical" className="h-4 self-center" />

          <div className="flex items-center gap-2 truncate">
            <span className="text-[16px] font-semibold tracking-[-0.02em] text-foreground truncate">
              {categoryName(currentCategoryObj.id, currentCategoryObj.name)}
            </span>
          </div>
        </div>

        {/* Right: Search + Privacy Pill + Language + Theme Switcher */}
        <div className="flex items-center gap-2.5">
          {/* Quick Search */}
          <div className="relative hidden md:block w-52 lg:w-64">
            <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground pointer-events-none" />
            <label htmlFor="board-search" className="sr-only">
              {t("common.searchTools")}
            </label>
            <input
              id="board-search"
              data-tool-search
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder={t("common.searchPlaceholder")}
              className="border-input bg-secondary/80 focus:bg-background text-foreground placeholder:text-muted-foreground h-8 w-full rounded-lg border pl-8 pr-14 text-[13px] outline-none transition-[background-color,box-shadow] focus:ring-2 focus:ring-primary/40"
            />
            <button
              type="button"
              onClick={openCommandPalette}
              title="Open command palette (Ctrl+K)"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded border border-border bg-background/90 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground hover:text-foreground"
            >
              Ctrl K
            </button>
          </div>

          {onlineCount !== null && (
            <div
              className="flex items-center gap-1.5 rounded-full border border-border bg-secondary/60 px-2.5 py-1 text-[11px] font-medium text-muted-foreground"
              title={t("common.onlineHint")}
            >
              <span className="relative flex size-2" aria-hidden="true">
                <span className="online-pulse absolute inset-0 rounded-full bg-emerald-500" />
                <span className="relative size-2 rounded-full bg-emerald-500" />
              </span>
              <span>
                <span className="tabular-nums text-foreground">{onlineCount.toLocaleString(locale)}</span>{" "}
                {t("common.online")}
              </span>
            </div>
          )}

          <LanguageSwitcher />

          {/* Next-Themes Light / Dark Toggle */}
          <ThemeToggle />
        </div>
      </div>

      {/* Category Tabs Scroll Bar */}
      <div className="flex items-center gap-1 px-4 sm:px-6 overflow-x-auto no-scrollbar border-t border-border/40 py-1.5 md:hidden">
        {CATEGORIES.map((cat) => {
          const isActive = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => onSelectCategory(cat.id)}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-[13px] font-medium transition-colors cursor-pointer select-none ${
                isActive
                  ? "bg-secondary text-foreground font-semibold shadow-xs"
                  : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
              }`}
            >
              <span>{categoryName(cat.id, cat.name)}</span>
              <span
                className={`text-[10px] tabular-nums px-1 rounded ${
                  isActive
                    ? "bg-primary text-primary-foreground font-bold"
                    : "text-muted-foreground"
                }`}
              >
                {cat.count}
              </span>
            </button>
          );
        })}
      </div>
    </header>
  );
}
