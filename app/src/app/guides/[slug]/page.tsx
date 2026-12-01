import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LegalPage } from "@/components/legal/legal-page";
import { TOOLS } from "@/components/tools/tools-registry";
import { GUIDES, guideSlugs } from "@/lib/guides";
import { SITE_NAME, absoluteUrl } from "@/lib/site";
import { toolSeo, toolSlug } from "@/lib/tool-pages";

export const dynamicParams = false;

export function generateStaticParams() {
  return guideSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const g = GUIDES[slug];
  if (!g) return {};
  return {
    title: g.title,
    description: g.description,
    alternates: { canonical: `/guides/${slug}` },
    openGraph: { type: "article", siteName: SITE_NAME, title: g.title, description: g.description, url: `/guides/${slug}` },
    twitter: { card: "summary_large_image", title: g.title, description: g.description },
  };
}

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = GUIDES[slug];
  if (!g) notFound();
  const url = absoluteUrl(`/guides/${slug}`);
  const tools = g.tools.map((id) => TOOLS.find((t) => t.id === id)).filter((t): t is (typeof TOOLS)[number] => !!t);
  const others = Object.entries(GUIDES).filter(([s]) => s !== slug);

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: g.title,
      description: g.description,
      url,
      dateModified: new Date(g.updated).toISOString().slice(0, 10),
      image: `${url}/opengraph-image`,
      mainEntityOfPage: url,
      author: { "@type": "Organization", name: SITE_NAME, url: absoluteUrl("/") },
      publisher: { "@type": "Organization", name: SITE_NAME, url: absoluteUrl("/") },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: g.faq.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "All tools", item: absoluteUrl("/") },
        { "@type": "ListItem", position: 2, name: "Guides", item: absoluteUrl("/guides") },
        { "@type": "ListItem", position: 3, name: g.h1, item: url },
      ],
    },
  ];

  return (
    <LegalPage
      title={g.h1}
      updated={g.updated}
      breadcrumb={
        <nav aria-label="Breadcrumb">
          <Link href="/guides" className="hover:text-foreground">
            ← All guides
          </Link>
        </nav>
      }
    >
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      {/* The short answer first: what people (and answer engines) are looking for. */}
      <section aria-labelledby="answer" className="!mt-0 rounded-xl border border-border bg-card px-5 py-4">
        <h2 id="answer" className="!mt-0 !text-[15px]">Short answer</h2>
        <p className="!mt-1.5">{g.answer}</p>
      </section>

      {g.table && (
        <div className="overflow-x-auto">
          <table>
            <caption className="sr-only">{g.table.caption}</caption>
            <thead>
              <tr>
                {g.table.head.map((h, i) => (
                  <th key={i} scope="col">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {g.table.rows.map((row) => (
                <tr key={row[0]}>
                  {row.map((cell, i) => (i === 0 ? <th key={i} scope="row">{cell}</th> : <td key={i}>{cell}</td>))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {g.sections.map((s) => (
        <section key={s.h2}>
          <h2>{s.h2}</h2>
          {s.body.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </section>
      ))}

      <h2>Tools for this</h2>
      <p>Free, in your browser, nothing uploaded.</p>
      <ul>
        {tools.map((t) => (
          <li key={t.id}>
            <Link href={`/${toolSlug(t.id)}`}>{toolSeo(t).h1}</Link>: {t.description}
          </li>
        ))}
        {g.links?.map(([label, href]) => (
          <li key={href}>
            <Link href={href}>{label}</Link>
          </li>
        ))}
      </ul>

      <h2>Questions</h2>
      {g.faq.map((x) => (
        <div key={x.q}>
          <h3 className="mt-5 text-[15px] font-semibold text-foreground">{x.q}</h3>
          <p className="!mt-1">{x.a}</p>
        </div>
      ))}

      <h2>More guides</h2>
      <ul>
        {others.map(([s, o]) => (
          <li key={s}>
            <Link href={`/guides/${s}`}>{o.h1}</Link>
          </li>
        ))}
      </ul>
    </LegalPage>
  );
}
