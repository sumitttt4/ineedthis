"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AppSidebar from "@/components/sidebar/app-sidebar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import Header from "@/components/header/header";
import GlobalDropzone from "@/components/dropzone/global-dropzone";
import Hero from "@/components/hero/hero";
import FeatureRequest from "@/components/feedback/feature-request";
import { RecentAndFavoritesSection, EverydaySection, GemsSection, AllByCategory, GuidesSection, HomeFaq } from "@/components/home/home-sections";
import ToolCard from "@/components/tools/tool-card";
import ToolModal from "@/components/tools/tool-modal";
import Toaster from "@/components/_ui/toaster";
import Button from "@/components/_ui/button";
import { useLanguage } from "@/components/i18n-provider";
import {
  TOOLS,
  type ToolCategory,
  type ToolDefinition,
} from "@/components/tools/tools-registry";
import {
  ShieldCheckIcon,
  XTwitterIcon,
  SearchIcon,
} from "@/components/_ui/icons";
import PwaInstallButton from "@/components/_ui/pwa-install-button";
import { categoryHref, toolSlug } from "@/lib/tool-pages";

// No useSearchParams here: it would make the whole page client-rendered, and search
// engines would get an empty shell. ?c=<category> is read after hydration instead.
export default function Page() {
  return <Home />;
}

const CATEGORY_IDS = new Set(["pdf", "image", "media", "design", "business", "utilities", "data", "text", "p2p"]);

/** True when a keypress should go to the element that has focus, not to a page shortcut. */
function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  return el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName);
}

function Home() {
  const { t, toolText } = useLanguage();
  const router = useRouter();
  // The home page is always "All tools"; categories live on their own URLs (/pdf-tools, …)
  // so the address bar, the heading and the back button always agree.
  const goToCategory = (cat: ToolCategory | "all") => {
    if (cat === "all") setSearchQuery("");
    else router.push(categoryHref(cat));
  };
  // Old /?c=<category> links still work: send them to the category's own page.
  useEffect(() => {
    const c = new URLSearchParams(window.location.search).get("c");
    if (c && CATEGORY_IDS.has(c)) router.replace(categoryHref(c as ToolCategory));
  }, [router]);
  const [searchQuery, setSearchQuery] = useState("");
  /** Whitespace alone is not a search. */
  const query = searchQuery.trim();
  const [selectedTool, setSelectedTool] = useState<ToolDefinition | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [initialFiles, setInitialFiles] = useState<File[]>([]);

  // "/" focuses the visible search box, unless the user is typing somewhere already.
  // Capture phase so it runs before Firefox's Quick Find claims the key.
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      if (isTypingTarget(e.target) || isTypingTarget(document.activeElement)) return;
      const inputs = document.querySelectorAll<HTMLInputElement>("[data-tool-search]");
      const visible = Array.from(inputs).find((el) => el.getClientRects().length > 0);
      if (!visible) return;
      e.preventDefault();
      visible.focus();
      visible.select();
    };
    window.addEventListener("keydown", handleKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", handleKeyDown, { capture: true });
  }, []);

  const filteredTools = useMemo(() => {
    const q = query.toLowerCase();
    if (!q) return TOOLS;
    return TOOLS.filter((tool) => {
      const localized = toolText(tool);
      return (
        tool.name.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        localized.name.toLowerCase().includes(q) ||
        localized.description.toLowerCase().includes(q) ||
        tool.formats.some((f) => f.toLowerCase().includes(q))
      );
    });
  }, [query, toolText]);

  const handleOpenTool = (tool: ToolDefinition, files?: File[]) => {
    setSelectedTool(tool);
    setInitialFiles(files ?? []);
    setModalOpen(true);
  };

  const handleOpenToolById = (toolId: string) => {
    // The downloader is the one server-assisted tool and may live on its own host
    // (see edge/host-split.ts), so it always opens as its own page, never in a dialog here.
    if (toolId === "universal-video-downloader") {
      router.push(`/${toolSlug(toolId)}`);
      return;
    }
    const found = TOOLS.find((t) => t.id === toolId);
    if (found) {
      handleOpenTool(found);
    }
  };

  return (
    <SidebarProvider className="h-dvh max-w-full overflow-hidden bg-background text-foreground">
      <a
        href="#main"
        className="skip-link rounded-lg bg-primary px-3 py-2 text-[13px] font-semibold text-primary-foreground"
      >
        {t("common.skipToContent")}
      </a>
      <AppSidebar
        activeCategory="all"
        onSelectCategory={goToCategory}
        onOpenToolModal={handleOpenToolById}
      />

      <SidebarInset className="min-w-0 overflow-hidden">
        <Header
          activeCategory="all"
          onSelectCategory={goToCategory}
          searchQuery={searchQuery}
          onSearchQueryChange={setSearchQuery}
          totalToolsCount={TOOLS.length}
        />

        <div
          id="main"
          tabIndex={-1}
          className="min-h-0 flex-1 overflow-y-auto px-4 py-6 outline-none sm:px-6 sm:py-8"
        >
          <div className="mx-auto max-w-7xl flex flex-col gap-8">
            {query && <h1 className="sr-only">Search INeedThis tools</h1>}
              <>
                {!query ? (
                  <Hero
                    toolCount={TOOLS.length}
                    onSelectToolWithFile={(tool, file) => handleOpenTool(tool, [file])}
                  />
                ) : (
                  <GlobalDropzone
                    onSelectToolWithFile={(tool, file) => handleOpenTool(tool, [file])}
                  />
                )}

                {/* Mobile search (header search is md+) */}
                <div className="relative md:hidden">
                  <label htmlFor="mobile-search" className="sr-only">
                    {t("common.searchTools")}
                  </label>
                  <SearchIcon
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <input
                    id="mobile-search"
                    data-tool-search
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t("common.searchCountPlaceholder", { count: TOOLS.length })}
                    className="h-11 w-full rounded-xl border border-input bg-secondary/80 pl-9 pr-3 text-[15px] text-foreground outline-none placeholder:text-muted-foreground focus:bg-background focus:ring-2 focus:ring-primary/40"
                  />
                </div>

                {!query ? (
                  <>
                    <RecentAndFavoritesSection />
                    <EverydaySection />
                    <GemsSection />
                    <AllByCategory />
                    <GuidesSection />
                    <HomeFaq />
                  </>
                ) : (
                <>
                {/* Toolbar Filter Info */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
                  <div className="flex items-center gap-2">
                    <h2 className="text-[14px] font-semibold text-foreground">
                      {t("home.searchResults")}
                    </h2>
                    <span className="bg-secondary text-muted-foreground border border-border rounded-full px-2 py-0.5 text-[11px] tabular-nums font-semibold">
                      {filteredTools.length} {filteredTools.length === 1 ? t("home.toolSingular") : t("home.toolPlural")}
                    </span>
                    <span className="max-w-[16rem] truncate bg-secondary text-muted-foreground border border-border rounded-full px-2.5 py-0.5 text-[11px] font-medium">
                      {t("home.filteredBy", { query })}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
                    <ShieldCheckIcon className="size-3.5 text-success" aria-hidden="true" />
                    <span>{t("home.serverNote")}</span>
                  </div>
                </div>

                {/* Tools Grid */}
                {filteredTools.length > 0 ? (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {filteredTools.map((tool) => (
                      <ToolCard key={tool.id} tool={tool} />
                    ))}
                  </div>
                ) : (
                  <div role="status" className="border-border bg-card/40 rounded-2xl border p-12 text-center flex flex-col items-center justify-center gap-3">
                    <p className="text-[15px] font-medium text-foreground">
                      {t("home.noToolsMatch", { query })}
                    </p>
                    <p className="text-[13px] text-muted-foreground">
                      {t("home.noToolsHint")}
                    </p>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setSearchQuery("")}
                    >
                      {t("home.clearSearch")}
                    </Button>
                  </div>
                )}
                </>
                )}

                {/* Studio Footer */}
                <footer className="mt-8 border-t border-border/80 pt-6 pb-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-[13px] text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <ShieldCheckIcon className="size-4 text-emerald-500 shrink-0" />
                    <span>
                      {t("footer.copyright", { year: new Date().getFullYear() })}{" "}
                      <FeatureRequest
                        trigger={(open) => (
                          <button type="button" onClick={open} className="font-medium text-foreground underline-offset-4 hover:underline">
                            {t("sidebar.requestFeature")}
                          </button>
                        )}
                      />
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <nav aria-label="Legal" className="flex items-center gap-3">
                      <Link href="/guides" className="hover:text-foreground">Guides</Link>
                      <Link href="/about" className="hover:text-foreground">{t("footer.about")}</Link>
                      <Link href="/privacy" className="hover:text-foreground">{t("footer.privacy")}</Link>
                      <Link href="/terms" className="hover:text-foreground">{t("footer.terms")}</Link>
                    </nav>
                    <span className="text-border" aria-hidden="true">•</span>
                    <PwaInstallButton />

                    <span className="text-border" aria-hidden="true">•</span>

                    <span className="flex items-center gap-1.5">
                      {t("footer.madeBy")}{" "}
                      <a
                        href="https://sumitsharma.pro"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-foreground underline-offset-4 hover:underline hover:text-primary transition-colors"
                      >
                        Sumit
                      </a>
                    </span>

                    <span className="text-border" aria-hidden="true">•</span>

                    <a
                      href="https://x.com/sumitthq"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-medium text-foreground hover:text-primary transition-colors group"
                    >
                      <XTwitterIcon className="size-3.5 text-muted-foreground group-hover:text-primary transition-colors" />
                      <span>@sumitthq</span>
                    </a>
                  </div>
                </footer>
              </>
          </div>
        </div>
      </SidebarInset>

      {/* Execution Dialog */}
      <ToolModal
        tool={selectedTool}
        initialFiles={initialFiles}
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setSelectedTool(null);
          setInitialFiles([]);
        }}
      />

      {/* Toaster Popups */}
      <Toaster />
    </SidebarProvider>
  );
}
