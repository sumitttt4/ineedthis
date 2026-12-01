import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/legal-page";
import { GUIDES } from "@/lib/guides";
import { SITE_NAME, absoluteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "File Format Guides",
  description: "Short, plain answers to common file questions: HEIC vs JPG, PNG vs WebP, MP4 vs WebM, MP3 vs WAV, SRT vs VTT, and why PDFs get so big.",
  alternates: { canonical: "/guides" },
};

export default function GuidesIndex() {
  const entries = Object.entries(GUIDES);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `${SITE_NAME} guides`,
    url: absoluteUrl("/guides"),
    mainEntity: {
      "@type": "ItemList",
      itemListElement: entries.map(([slug, g], i) => ({ "@type": "ListItem", position: i + 1, name: g.h1, url: absoluteUrl(`/guides/${slug}`) })),
    },
  };
  return (
    <LegalPage title="Guides" updated="1 December 2026" intro="Plain answers to the format questions that come up before you convert, compress or upload a file. Each one links to the tool that does the job.">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <ul className="!list-none !pl-0">
        {entries.map(([slug, g]) => (
          <li key={slug} className="!mt-0 border-b border-border py-4">
            <Link href={`/guides/${slug}`} className="!no-underline">
              <span className="block text-[17px] font-semibold text-foreground">{g.h1}</span>
            </Link>
            <span className="mt-1 block text-[14px] text-muted-foreground">{g.description}</span>
          </li>
        ))}
      </ul>
    </LegalPage>
  );
}
