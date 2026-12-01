import { GUIDES, guideSlugs } from "@/lib/guides";
import { OG_SIZE, ogCard } from "@/lib/og-card";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "INeedThis guide";

export function generateStaticParams() {
  return guideSlugs().map((slug) => ({ slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = GUIDES[slug];
  return ogCard(g?.h1 ?? "Guides", g?.answer ?? "", `guides/${slug}`, "INeedThis · guide");
}
