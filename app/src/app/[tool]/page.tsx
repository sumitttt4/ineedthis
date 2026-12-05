import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ToolPageShell from "@/components/tool-page/tool-page-shell";
import CategoryGrid from "@/components/tools/category-grid";
import { I18nText, LocalizedToolField } from "@/components/i18n-provider";
import { CATEGORIES, TOOLS, type ToolDefinition } from "@/components/tools/tools-registry";
import {
  allPresetSlugs,
  allToolSlugs,
  fitDescription,
  limitText,
  presetBySlug,
  presetsForTool,
  categorySlug,
  faq,
  howItWorks,
  privacyLine,
  relatedTools,
  seoDescription,
  seoTitle,
  toolBySlug,
  toolSeo,
  toolSlug,
} from "@/lib/tool-pages";
import { CATEGORY_PAGES, PRESET_PAGES, type CategorySlug, type ToolPreset, type ToolSeo } from "@/lib/seo-content";
import { SITE_NAME, absoluteUrl } from "@/lib/site";
import { GUIDES } from "@/lib/guides";

export const dynamicParams = false;

const isCategory = (slug: string): slug is CategorySlug => slug in CATEGORY_PAGES;
const abs = absoluteUrl;

export function generateStaticParams() {
  return [...allToolSlugs(), ...Object.keys(CATEGORY_PAGES), ...allPresetSlugs()].map((tool) => ({ tool }));
}

export async function generateMetadata({ params }: { params: Promise<{ tool: string }> }): Promise<Metadata> {
  const { tool: slug } = await params;
  if (isCategory(slug)) {
    const c = CATEGORY_PAGES[slug];
    return {
      title: c.title,
      description: c.intro,
      alternates: { canonical: `/${slug}` },
      openGraph: { type: "website", siteName: SITE_NAME, title: c.title, description: c.intro, url: `/${slug}` },
      twitter: { card: "summary_large_image", title: c.title, description: c.intro },
    };
  }
  const preset = presetBySlug(slug);
  const t = preset ? TOOLS.find((x) => x.id === preset.toolId) : toolBySlug(slug);
  if (!t) return {};
  const title = preset ? `${preset.h1}: Free, No Upload` : seoTitle(t);
  const description = preset ? fitDescription(preset.intro, ["Free, no upload, no sign-up.", "Free, no upload.", ""]) : seoDescription(t);
  return {
    title,
    description,
    alternates: { canonical: `/${slug}` },
    openGraph: { type: "website", siteName: SITE_NAME, title, description, url: `/${slug}` },
    twitter: { card: "summary_large_image", title, description },
  };
}

function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

const H2 = "text-[18px] font-semibold tracking-[-0.02em]";

export default async function Page({ params }: { params: Promise<{ tool: string }> }) {
  const { tool: slug } = await params;
  if (isCategory(slug)) return <CategoryPage slug={slug} />;
  const preset = presetBySlug(slug);
  if (preset) {
    const base = TOOLS.find((x) => x.id === preset.toolId);
    if (!base) notFound();
    return <ToolPage t={base} slug={slug} seo={preset} preset={preset.preset} presetNote={preset.presetNote} />;
  }
  const t = toolBySlug(slug);
  if (!t) notFound();
  return <ToolPage t={t} slug={slug} seo={toolSeo(t)} />;
}

function ToolPage({
  t,
  slug,
  seo,
  preset,
  presetNote,
}: {
  t: ToolDefinition;
  slug: string;
  seo: ToolSeo;
  preset?: ToolPreset;
  presetNote?: string;
}) {
  const steps = howItWorks(t, presetNote);
  const questions = faq(t);
  const related = relatedTools(t);
  const exactSizes = presetsForTool(t.id).filter(([s]) => s !== slug);
  const guides = Object.entries(GUIDES).filter(([, g]) => g.tools.includes(t.id));
  const baseSlug = toolSlug(t.id);
  const limit = limitText(t);
  const facts: Array<[string, string]> = [
    ["Price", "Free, no sign-up, no watermark"],
    ["Where it runs", privacyLine(t)],
    ...(t.formats.length ? ([["Works with", t.formats.join(", ")]] as Array<[string, string]>) : []),
    ...(limit ? ([["File size", `Up to ${limit} per file`]] as Array<[string, string]>) : []),
    ["Devices", "Phones, tablets and computers, in any modern browser"],
  ];
  const cat = CATEGORIES.find((c) => c.id === t.category);
  const catSlug = categorySlug(t.category);
  const url = abs(`/${slug}`);

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: seo.h1,
      alternateName: t.name,
      url,
      description: seo.intro,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Any (web browser)",
      browserRequirements: "Requires a modern browser with JavaScript and WebAssembly",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      publisher: { "@type": "Organization", name: SITE_NAME, url: abs("/") },
    },
    {
      "@context": "https://schema.org",
      "@type": "HowTo",
      name: `How to use ${seo.h1}`,
      totalTime: "PT1M",
      estimatedCost: { "@type": "MonetaryAmount", currency: "USD", value: "0" },
      step: steps.map((text, i) => ({ "@type": "HowToStep", position: i + 1, name: text, text, url: `${url}#how` })),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "All tools", item: abs("/") },
        ...(catSlug ? [{ "@type": "ListItem", position: 2, name: cat?.name, item: abs(`/${catSlug}`) }] : []),
        ...(preset ? [{ "@type": "ListItem", position: catSlug ? 3 : 2, name: toolSeo(t).h1, item: abs(`/${baseSlug}`) }] : []),
        { "@type": "ListItem", position: (catSlug ? 3 : 2) + (preset ? 1 : 0), name: seo.h1, item: url },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: questions.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })),
    },
  ];

  return (
    <ToolPageShell
      toolId={t.id}
      preset={preset}
      title={seo.h1}
      intro={
        <header className="flex flex-col gap-2">
          <h1 className="text-balance text-[28px] font-semibold tracking-[-0.03em] text-foreground sm:text-[34px]">{seo.h1}</h1>
          <p className="max-w-2xl text-pretty text-[15px] leading-relaxed text-muted-foreground">{seo.intro}</p>
          <p className="flex items-center gap-2 text-[13px] text-foreground/80">
            <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
            {privacyLine(t)}
          </p>
        </header>
      }
    >
      <JsonLd data={jsonLd} />

      {/* Answer-first facts: the short version people (and answer engines) look for. */}
      <section aria-labelledby="glance" className="flex flex-col gap-3">
        <h2 id="glance" className={H2}>At a glance</h2>
        <dl className="grid overflow-hidden rounded-xl border border-border bg-card sm:grid-cols-2">
          {facts.map(([k, v]) => (
            <div key={k} className="flex flex-col gap-0.5 border-b border-border px-4 py-3 sm:[&:nth-last-child(-n+2)]:border-b-0">
              <dt className="text-[12px] font-medium text-muted-foreground">{k}</dt>
              <dd className="text-[14px] text-foreground">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="how" className="flex flex-col gap-3">
        <h2 id="how" className={H2}><I18nText k="toolPage.howItWorks" /></h2>
        <ol className="grid gap-3 sm:grid-cols-3">
          {steps.map((s, i) => (
            <li key={i} className="flex gap-3 rounded-xl border border-border bg-card p-4">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[12px] font-semibold tabular-nums text-primary">
                {i + 1}
              </span>
              <span className="text-[14px] leading-snug text-foreground">{s}</span>
            </li>
          ))}
        </ol>
      </section>

      {seo.uses[0] && (
        <section aria-labelledby="uses" className="flex flex-col gap-3">
          <h2 id="uses" className={H2}><I18nText k="toolPage.usesTitle" /></h2>
          <ul className="grid gap-2 sm:grid-cols-3">
            {seo.uses.map((u) => (
              <li key={u} className="rounded-xl border border-border bg-card p-4 text-[14px] leading-snug text-foreground">
                {u}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="faq" className="flex flex-col gap-3">
        <h2 id="faq" className={H2}><I18nText k="toolPage.faqTitle" /></h2>
        <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {questions.map((x) => (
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

      {exactSizes.length > 0 && (
        <nav aria-labelledby="exact" className="flex flex-col gap-3">
          <h2 id="exact" className={H2}>{preset ? "Other sizes" : "Exact sizes"}</h2>
          <ul className="flex flex-wrap gap-2">
            {preset && (
              <li>
                <Link href={`/${baseSlug}`} className="inline-flex rounded-lg border border-border bg-card px-3 py-1.5 text-[13px] font-medium text-foreground hover:border-primary/40">
                  {toolSeo(t).h1} (any size)
                </Link>
              </li>
            )}
            {exactSizes.map(([s, p]) => (
              <li key={s}>
                <Link href={`/${s}`} className="inline-flex rounded-lg border border-border bg-card px-3 py-1.5 text-[13px] font-medium text-foreground hover:border-primary/40">
                  {p.h1}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {guides.length > 0 && (
        <nav aria-labelledby="guides" className="flex flex-col gap-3">
          <h2 id="guides" className={H2}>Related guides</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {guides.map(([s, g]) => (
              <li key={s}>
                <Link href={`/guides/${s}`} className="flex h-full flex-col rounded-xl border border-border bg-card p-3 transition-colors duration-150 hover:border-primary/40">
                  <span className="text-[14px] font-medium text-foreground">{g.h1}</span>
                  <span className="line-clamp-2 text-[12px] text-muted-foreground">{g.description}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {related.length > 0 && (
        <nav aria-labelledby="related" className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="related" className={H2}><I18nText k="toolPage.relatedTitle" /></h2>
            {catSlug && (
              <Link href={`/${catSlug}`} className="text-[13px] font-medium text-primary hover:underline">
                <I18nText k="toolPage.allCategory" vars={{ category: cat?.name ?? "" }} />
              </Link>
            )}
          </div>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/${toolSlug(r.id)}`}
                  className="flex h-full flex-col rounded-xl border border-border bg-card p-3 transition-colors duration-150 hover:border-primary/40"
                >
                  <span className="text-[14px] font-medium text-foreground"><LocalizedToolField id={r.id} fallback={toolSeo(r).h1} field="name" /></span>
                  <span className="line-clamp-2 text-[12px] text-muted-foreground"><LocalizedToolField id={r.id} fallback={r.description} field="description" /></span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </ToolPageShell>
  );
}

function categoryFaq(category: string, count: number): Array<{ q: string; a: string }> {
  const limit: Record<string, string> = { pdf: "300 MB", image: "150 MB", media: "1 GB", data: "1 GB" };
  const items = [
    { q: "Are these tools free?", a: `Yes, all ${count} of them, with no account, no watermark and no usage limit.` },
    {
      q: "Are my files uploaded?",
      a: category === "media"
        ? "No, except for the video downloader, where our server resolves the link you paste. Every other tool here processes files in your browser."
        : category === "text" || category === "design" || category === "business" || category === "utilities"
          ? "No. Everything you type, calculate, design or export stays on your own device."
          : "No. Files are processed by your browser and never sent to a server.",
    },
    { q: "Do they work on a phone?", a: "Yes, in current Chrome, Safari, Edge and Firefox on phones, tablets and computers." },
  ];
  if (limit[category]) items.push({ q: "Is there a file size limit?", a: `Up to ${limit[category]} per file, so phones don't run out of memory.` });
  return items;
}

function CategoryPage({ slug }: { slug: CategorySlug }) {
  const c = CATEGORY_PAGES[slug];
  const tools = TOOLS.filter((t) => t.category === c.category);
  const url = abs(`/${slug}`);
  const toolIds = new Set(tools.map((t) => t.id));
  const tasks = Object.entries(PRESET_PAGES).filter(([, p]) => toolIds.has(p.toolId));
  const guides = Object.entries(GUIDES).filter(([, g]) => g.tools.some((id) => toolIds.has(id)));
  const questions = categoryFaq(c.category, tools.length);
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: c.h1,
      url,
      description: c.intro,
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: tools.length,
        itemListElement: tools.map((t, i) => ({ "@type": "ListItem", position: i + 1, name: toolSeo(t).h1, url: abs(`/${toolSlug(t.id)}`) })),
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "All tools", item: abs("/") },
        { "@type": "ListItem", position: 2, name: c.h1, item: url },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: questions.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })),
    },
  ];

  return (
    <ToolPageShell
      categoryId={c.category}
      intro={
        <header className="flex flex-col gap-2">
          <h1 className="text-balance text-[28px] font-semibold tracking-[-0.03em] text-foreground sm:text-[34px]">{c.h1}</h1>
          <p className="max-w-2xl text-pretty text-[15px] leading-relaxed text-muted-foreground">{c.intro}</p>
          <p className="text-[13px] tabular-nums text-foreground/80"><I18nText k="toolPage.categoryStats" vars={{ count: tools.length }} /></p>
        </header>
      }
    >
      <JsonLd data={jsonLd} />
      <CategoryGrid category={c.category} />

      {tasks.length > 0 && (
        <nav aria-labelledby="tasks" className="flex flex-col gap-3">
          <h2 id="tasks" className={H2}>Popular exact sizes</h2>
          <ul className="flex flex-wrap gap-2">
            {tasks.map(([s, p]) => (
              <li key={s}>
                <Link href={`/${s}`} className="inline-flex rounded-lg border border-border bg-card px-3 py-1.5 text-[13px] font-medium text-foreground hover:border-primary/40">
                  {p.h1}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {guides.length > 0 && (
        <nav aria-labelledby="cat-guides" className="flex flex-col gap-3">
          <h2 id="cat-guides" className={H2}>Guides</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {guides.map(([s, g]) => (
              <li key={s}>
                <Link href={`/guides/${s}`} className="flex h-full flex-col rounded-xl border border-border bg-card p-3 transition-colors duration-150 hover:border-primary/40">
                  <span className="text-[14px] font-medium text-foreground">{g.h1}</span>
                  <span className="line-clamp-2 text-[12px] text-muted-foreground">{g.description}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <section aria-labelledby="cat-faq" className="flex flex-col gap-3">
        <h2 id="cat-faq" className={H2}>Questions</h2>
        <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {questions.map((x) => (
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
    </ToolPageShell>
  );
}
