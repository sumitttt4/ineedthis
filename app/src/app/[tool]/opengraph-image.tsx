import { allPresetSlugs, allToolSlugs, presetBySlug, toolBySlug, toolSeo } from "@/lib/tool-pages";
import { CATEGORY_PAGES, type CategorySlug } from "@/lib/seo-content";
import { OG_SIZE, ogCard } from "@/lib/og-card";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "INeedThis tool";

export function generateStaticParams() {
  return [...allToolSlugs(), ...Object.keys(CATEGORY_PAGES), ...allPresetSlugs()].map((tool) => ({ tool }));
}

export default async function Image({ params }: { params: Promise<{ tool: string }> }) {
  const { tool } = await params;
  const cat = tool in CATEGORY_PAGES ? CATEGORY_PAGES[tool as CategorySlug] : null;
  const preset = presetBySlug(tool);
  const t = toolBySlug(tool);
  const [heading, sub] = cat ? [cat.h1, cat.intro] : preset ? [preset.h1, preset.intro] : t ? [toolSeo(t).h1, toolSeo(t).intro] : ["INeedThis", ""];
  return ogCard(heading, sub, tool);
}
