"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { takeFromTray } from "@/lib/file-tray";
import { warmForOffline } from "@/lib/offline";
import { openCommandPalette, useToolPrefs } from "@/lib/tool-prefs";
import { Search, Star } from "lucide-react";
import { toast } from "@/components/_ui/toaster";
import AppSidebar from "@/components/sidebar/app-sidebar";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { ThemeToggle } from "@/components/_ui/theme-toggle";
import { LanguageSwitcher } from "@/components/_ui/language-switcher";
import { useLanguage } from "@/components/i18n-provider";
import ToolModal from "@/components/tools/tool-modal";
import P2PPanel from "@/components/p2p/p2p-panel";
import Toaster from "@/components/_ui/toaster";
import FeatureRequest from "@/components/feedback/feature-request";
import PwaInstallButton from "@/components/_ui/pwa-install-button";
import { CATEGORIES, TOOLS, type ToolCategory } from "@/components/tools/tools-registry";
import { categoryHref, toolSeo, toolSlug } from "@/lib/tool-pages";
import { CATEGORY_PAGES, type CategorySlug, type ToolPreset } from "@/lib/seo-content";

/** Tool page (with the tool runner) or, without toolId, a category landing page. */
export default function ToolPageShell({
  toolId,
  categoryId,
  preset,
  title,
  intro,
  children,
}: {
  toolId?: string;
  categoryId?: ToolCategory;
  /** Exact-task page: options set before the tool loads. */
  preset?: ToolPreset;
  /** Breadcrumb label; defaults to the tool's page heading. */
  title?: string;
  intro: ReactNode;
  children: ReactNode;
}) {
  const router = useRouter();
  const { t, locale, categoryName, toolText } = useLanguage();
  // "Continue with": files handed over from another tool arrive as ?tray=<ids>.
  const [trayFiles, setTrayFiles] = useState<File[]>([]);
  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get("tray");
    if (!raw || !toolId) return;
    let live = true;
    takeFromTray(raw.split(",").filter(Boolean)).then((files) => {
      if (!live) return;
      // Drop the param so a refresh or a shared link doesn't re-run the tool.
      window.history.replaceState(window.history.state, "", window.location.pathname);
      if (files.length) setTrayFiles(files);
      else toast("That file is no longer available. Choose it again.", { type: "info" });
    });
    return () => {
      live = false;
    };
  }, [toolId]);
  const tool = toolId ? TOOLS.find((tItem) => tItem.id === toolId) : undefined;
  const { isFavorite, toggleFavorite, recordRecent } = useToolPrefs();
  const fav = tool ? isFavorite(tool.id) : false;
  useEffect(() => {
    if (tool) recordRecent(tool.id);
  }, [tool, recordRecent]);
  // Make the tool on screen work offline: cache its engine code once the service worker is in control.
  useEffect(() => {
    if (tool) void warmForOffline(tool.id, tool.category);
  }, [tool]);
  const catId = (tool?.category ?? categoryId)!;
  const category = CATEGORIES.find((c) => c.id === catId);
  const catHref = categoryHref(catId);
  /** A one-tool category (P2P) links to the tool page itself: skip the redundant crumb. */
  const showCategoryCrumb = !!tool && catHref !== `/${toolSlug(tool.id)}`;
  const localizedCatName = category ? categoryName(category.id, category.name) : undefined;
  // English keeps the search-intent page heading; other languages use the translated tool name.
  const localizedToolName = tool ? (locale === "en" ? toolSeo(tool).h1 : toolText(tool).name) : undefined;

  return (
    <SidebarProvider className="h-dvh max-w-full overflow-hidden bg-background text-foreground">
      <a href="#main" className="skip-link rounded-lg bg-primary px-3 py-2 text-[13px] font-semibold text-primary-foreground">
        {t("common.skipToContent")}
      </a>
      <AppSidebar
        activeCategory={catId}
        onSelectCategory={(c) => router.push(categoryHref(c))}
        onOpenToolModal={(id) => router.push(`/${toolSlug(id)}`)}
      />
      <SidebarInset className="min-w-0 overflow-hidden">
        <header className="sticky top-0 z-40 flex shrink-0 items-center justify-between gap-3 border-b border-border bg-card/60 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <SidebarTrigger className="-ml-1 shrink-0" />
            <Separator orientation="vertical" className="h-4 self-center" />
            <nav aria-label="Breadcrumb" className="min-w-0">
              <ol className="flex min-w-0 items-center gap-1.5 text-[13px] text-muted-foreground">
                <li className="shrink-0 whitespace-nowrap">
                  <Link href="/" className="hover:text-foreground">
                    {t("common.allTools")}
                  </Link>
                </li>
                <li aria-hidden="true" className="shrink-0">/</li>
                {tool ? (
                  <>
                    {showCategoryCrumb && (
                      <>
                        <li className="hidden sm:block">
                          <Link href={catHref} className="hover:text-foreground">
                            {localizedCatName}
                          </Link>
                        </li>
                        <li aria-hidden="true" className="hidden sm:block">
                          /
                        </li>
                      </>
                    )}
                    <li aria-current="page" className="truncate font-medium text-foreground">
                      {title ?? localizedToolName}
                    </li>
                  </>
                ) : (
                  <li aria-current="page" className="truncate font-medium text-foreground">
                    {localizedCatName}
                  </li>
                )}
              </ol>
            </nav>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openCommandPalette}
              aria-label="Search all tools"
              className="hidden h-8 items-center gap-2 rounded-lg border border-input bg-secondary/70 px-2.5 text-[12px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground sm:inline-flex"
            >
              <Search className="size-3.5" aria-hidden="true" />
              <span>Search</span>
              <kbd className="rounded border border-border bg-background px-1 py-0.5 font-mono text-[10px]">Ctrl K</kbd>
            </button>
            {tool && (
              <button
                type="button"
                onClick={() => toggleFavorite(tool.id)}
                aria-pressed={fav}
                aria-label={fav ? "Remove from favorites" : "Pin to favorites"}
                title={fav ? "Pinned to favorites" : "Pin to favorites"}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-medium transition-colors ${
                  fav
                    ? "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                    : "border-input bg-secondary/70 text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
              >
                <Star className={`size-3.5 ${fav ? "fill-current" : ""}`} aria-hidden="true" />
                <span className="hidden md:inline">{fav ? "Pinned" : "Pin"}</span>
              </button>
            )}
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </header>

        <div id="main" tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto px-4 py-6 outline-none sm:px-6 sm:py-8">
          <div className="mx-auto flex max-w-4xl flex-col gap-8">
            {intro}
            {tool &&
              (tool.id === "p2p-transfer" ? (
                <P2PPanel initialFile={trayFiles[0]} />
              ) : (
                <ToolModal tool={tool} open inline initialFiles={trayFiles} preset={preset} onClose={() => router.push("/")} />
              ))}
            {children}
            <nav aria-label="Tool categories" className="flex flex-wrap gap-x-4 gap-y-2 border-t border-border pt-6 text-[13px]">
              {(Object.keys(CATEGORY_PAGES) as CategorySlug[]).map((slug) => {
                const cPage = CATEGORY_PAGES[slug];
                return (
                  <Link key={slug} href={`/${slug}`} className="text-muted-foreground hover:text-foreground">
                    {categoryName(cPage.category, cPage.h1.replace(/^Free /, ""))}
                  </Link>
                );
              })}
            </nav>
            <footer className="-mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-muted-foreground">
              <span>{t("footer.freeDevice")}</span>
              <FeatureRequest
                defaultTool={tool?.id}
                trigger={(open) => (
                  <button type="button" onClick={open} className="font-medium text-foreground underline-offset-4 hover:underline">
                    {t("sidebar.requestFeature")}
                  </button>
                )}
              />
              <PwaInstallButton className="sm:ml-auto" />
              <nav aria-label="Legal" className="flex gap-3">
                <Link href="/guides" className="hover:text-foreground">Guides</Link>
                <Link href="/about" className="hover:text-foreground">{t("footer.about")}</Link>
                <Link href="/privacy" className="hover:text-foreground">{t("footer.privacy")}</Link>
                <Link href="/terms" className="hover:text-foreground">{t("footer.terms")}</Link>
              </nav>
            </footer>
          </div>
        </div>
      </SidebarInset>
      <Toaster />
    </SidebarProvider>
  );
}
