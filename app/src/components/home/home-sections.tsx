"use client";

import Link from "next/link";
import { CATEGORIES, TOOLS, type ToolDefinition } from "@/components/tools/tools-registry";
import { EVERYDAY, GEMS } from "@/components/tools/collections";
import ToolCard from "@/components/tools/tool-card";
import { categoryHref, toolSlug } from "@/lib/tool-pages";
import { ChevronRightIcon } from "@/components/_ui/icons";
import { Clock, Gem, Star } from "lucide-react";
import { toolTexture, toolVariant } from "@/lib/category-style";
import { GUIDES } from "@/lib/guides";
import { useLanguage } from "@/components/i18n-provider";
import { useToolPrefs } from "@/lib/tool-prefs";

const byId = (id: string) => TOOLS.find((t) => t.id === id);

function SectionHead({ id, title, sub }: { id: string; title: string; sub: string }) {
  return (
    <div className="flex flex-col gap-1">
      <h2 id={id} className="text-[18px] font-semibold tracking-[-0.02em] text-foreground">
        {title}
      </h2>
      <p className="text-[13px] text-muted-foreground">{sub}</p>
    </div>
  );
}

export function RecentAndFavoritesSection() {
  const { toolText } = useLanguage();
  const { favorites, recent, clearFavorites, clearRecent } = useToolPrefs();
  const favTools = favorites.map(byId).filter((x): x is ToolDefinition => !!x).slice(0, 8);
  const recTools = recent.map(byId).filter((x): x is ToolDefinition => !!x).slice(0, 8);
  if (!favTools.length && !recTools.length) return null;

  return (
    <section aria-label="Pinned and recent tools" className="grid gap-4 md:grid-cols-2">
      {favTools.length > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-card">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-[14px] font-semibold text-foreground">
              <Star className="size-3.5 fill-amber-500 text-amber-500" aria-hidden="true" />
              Pinned favorites
            </h2>
            <button type="button" onClick={clearFavorites} className="text-[11.5px] text-muted-foreground hover:text-foreground">
              Clear
            </button>
          </div>
          <ul className="flex flex-wrap gap-1.5">
            {favTools.map((tool) => {
              const Icon = tool.icon;
              return (
                <li key={tool.id}>
                  <Link
                    href={`/${toolSlug(tool.id)}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1.5 text-[12.5px] font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary"
                  >
                    <Icon className="size-3.5 text-muted-foreground" aria-hidden="true" />
                    <span>{toolText(tool).name}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {recTools.length > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-card">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-[14px] font-semibold text-foreground">
              <Clock className="size-3.5 text-muted-foreground" aria-hidden="true" />
              Recently used
            </h2>
            <button type="button" onClick={clearRecent} className="text-[11.5px] text-muted-foreground hover:text-foreground">
              Clear
            </button>
          </div>
          <ul className="flex flex-wrap gap-1.5">
            {recTools.map((tool) => {
              const Icon = tool.icon;
              return (
                <li key={tool.id}>
                  <Link
                    href={`/${toolSlug(tool.id)}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1.5 text-[12.5px] font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary"
                  >
                    <Icon className="size-3.5 text-muted-foreground" aria-hidden="true" />
                    <span>{toolText(tool).name}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

export function EverydaySection() {
  const { t, everydayLabel } = useLanguage();
  return (
    <section aria-labelledby="everyday" className="flex flex-col gap-4">
      <SectionHead id="everyday" title={t("home.everydayTitle")} sub={t("home.everydaySub")} />
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {EVERYDAY.map(({ id, label }, pos) => {
          const tTool = byId(id);
          if (!tTool) return null;
          const Icon = tTool.icon;
          return (
            <li key={id}>
              <Link
                href={`/${toolSlug(id)}`}
                className="group flex h-full items-center gap-3 rounded-xl border border-border bg-card px-3 py-3 shadow-card outline-none transition-[border-color,transform] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-primary/60 active:scale-[0.98] [@media(hover:hover)]:hover:border-primary/40"
              >
                <span className="shader-chip flex size-9 shrink-0 items-center justify-center rounded-lg" style={{ backgroundImage: `url(${toolTexture(id, pos)})`, ...toolVariant(id).chip }}>
                  <Icon className="size-4.5" aria-hidden="true" />
                </span>
                <span className="min-w-0 text-[14px] font-medium leading-tight text-foreground">{everydayLabel(id, label)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function GemsSection() {
  const { t, toolText, gemWhy } = useLanguage();
  return (
    <section aria-labelledby="gems" className="flex flex-col gap-4">
      <SectionHead id="gems" title={t("home.gemsTitle")} sub={t("home.gemsSub")} />
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {GEMS.map(({ id, why }, pos) => {
          const tTool = byId(id);
          if (!tTool) return null;
          const Icon = tTool.icon;
          return (
            <li key={id}>
              <Link
                href={`/${toolSlug(id)}`}
                className="group relative flex h-full flex-col gap-3 overflow-hidden rounded-2xl border border-border bg-card p-4 shadow-card outline-none transition-[border-color,transform] duration-200 ease-out focus-visible:ring-2 focus-visible:ring-primary/60 active:scale-[0.99] [@media(hover:hover)]:hover:border-primary/40"
              >
                <span aria-hidden="true" className="shader-wash" style={{ backgroundImage: `url(${toolTexture(id, pos)})`, ...toolVariant(id).wash }} />
                <div className="relative flex items-center justify-between">
                  <span className="shader-chip flex size-9 items-center justify-center rounded-lg" style={{ backgroundImage: `url(${toolTexture(id, pos)})`, ...toolVariant(id).chip }}>
                    <Icon className="size-4.5" aria-hidden="true" />
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                    <Gem className="size-3" aria-hidden="true" />
                    {t("home.gemBadge")}
                  </span>
                </div>
                <div className="relative flex flex-col gap-1">
                  <h3 className="text-[15px] font-semibold tracking-[-0.02em] text-foreground">{toolText(tTool).name}</h3>
                  <p className="text-[13px] leading-snug text-muted-foreground">{gemWhy(id, why)}</p>
                </div>
                <span className="relative mt-auto flex items-center gap-0.5 text-[12px] font-medium text-muted-foreground transition-colors group-hover:text-primary">
                  {t("home.tryIt")}
                  <ChevronRightIcon className="size-3.5 rtl:rotate-180" aria-hidden="true" />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function AllByCategory() {
  const { t, categoryName } = useLanguage();
  const groups = CATEGORIES.filter((c) => c.id !== "all").map((c) => ({
    ...c,
    tools: TOOLS.filter((tool) => tool.category === c.id) as ToolDefinition[],
  }));
  return (
    <section aria-labelledby="all-tools" className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <SectionHead id="all-tools" title={t("home.allTitle", { count: TOOLS.length })} sub={t("home.allSub")} />
        <nav aria-label="Jump to category" className="flex flex-wrap gap-1.5">
          {groups.map((g) => (
            <a
              key={g.id}
              href={`#cat-${g.id}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-[12.5px] font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary"
            >
              <span>{categoryName(g.id, g.name)}</span>
              <span className="text-[11px] tabular-nums text-muted-foreground">{g.tools.length}</span>
            </a>
          ))}
        </nav>
      </div>
      {groups.map((g) => (
        <div key={g.id} id={`cat-${g.id}`} className="scroll-mt-20 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-[14px] font-semibold text-foreground">
              <Link href={categoryHref(g.id)} className="underline-offset-4 hover:text-primary hover:underline">
                {categoryName(g.id, g.name)}
              </Link>
              <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">{g.tools.length}</span>
            </h3>
            <Link href={categoryHref(g.id)} className="text-[12px] font-medium text-muted-foreground hover:text-primary">
              {t("home.viewAll")}
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {g.tools.map((tool) => (
              <ToolCard key={tool.id} tool={tool} />
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

export function GuidesSection() {
  const guides = Object.entries(GUIDES).slice(0, 6);
  return (
    <section aria-labelledby="guides" className="flex flex-col gap-4">
      <div className="flex items-end justify-between gap-3">
        <SectionHead id="guides" title="Guides" sub="Plain answers to the format questions that come up before you convert or upload." />
        <Link href="/guides" className="shrink-0 text-[13px] font-medium text-primary hover:underline">
          All guides
        </Link>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {guides.map(([slug, g]) => (
          <li key={slug}>
            <Link
              href={`/guides/${slug}`}
              className="flex h-full flex-col gap-1 rounded-xl border border-border bg-card p-4 transition-colors duration-150 hover:border-primary/40"
            >
              <span className="text-[14px] font-semibold text-foreground">{g.h1}</span>
              <span className="line-clamp-2 text-[12.5px] text-muted-foreground">{g.description}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Questions people ask about the site as a whole; also published as FAQPage structured data. */
export const HOME_FAQ: Array<{ q: string; a: string }> = [
  { q: "Is INeedThis free?", a: "Yes. Every tool is free, with no account, no watermark and no limit on how often you use it." },
  {
    q: "Are my files uploaded?",
    a: "No. Files are processed by your own browser using WebAssembly and on-device AI. The two exceptions are the video downloader, where our server resolves the link you paste, and peer-to-peer transfer, where a pairing service introduces the two browsers before the file goes directly between them.",
  },
  { q: "Does it work on my phone?", a: "Yes, in current Chrome, Safari, Edge and Firefox on phones, tablets and computers. You can also install the site as an app." },
  { q: "Does it work offline?", a: "Yes. PDF, image and text tools work offline once their page has loaded. Video and AI tools download their engine or model the first time you use them, then work offline too." },
  { q: "How big can my files be?", a: "Up to 300 MB for PDFs, 150 MB for images, and 1 GB for video, audio and archives. Bigger files can make phones run out of memory, so we stop you before that happens." },
  { q: "How can I check nothing is uploaded?", a: "Load a PDF or image tool, turn off Wi-Fi and mobile data, then use it. If it still works, the work happened on your device." },
];

export function HomeFaq() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: HOME_FAQ.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })),
  };
  return (
    <section aria-labelledby="home-faq" className="flex flex-col gap-4">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <SectionHead id="home-faq" title="Questions" sub="The short version of how this works." />
      <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
        {HOME_FAQ.map((x) => (
          <details key={x.q} className="group px-4 py-3">
            <summary className="cursor-pointer list-none text-[14px] font-medium text-foreground marker:hidden">
              <span className="flex items-center justify-between gap-3">
                {x.q}
                <span aria-hidden="true" className="text-muted-foreground transition-transform duration-200 group-open:rotate-45">+</span>
              </span>
            </summary>
            <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">{x.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
