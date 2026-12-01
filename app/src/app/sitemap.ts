import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";
import { allPresetSlugs, allToolSlugs } from "@/lib/tool-pages";
import { guideSlugs } from "@/lib/guides";
import { CATEGORY_PAGES } from "@/lib/seo-content";

// Pages change when the site is deployed, so the build time is an honest lastModified.
const BUILT = new Date();

export default function sitemap(): MetadataRoute.Sitemap {
  const at = absoluteUrl;
  return [
    { url: at("/"), lastModified: BUILT, changeFrequency: "weekly", priority: 1 },
    ...Object.keys(CATEGORY_PAGES).map((slug) => ({
      url: at(`/${slug}`),
      lastModified: BUILT,
      changeFrequency: "weekly" as const,
      priority: 0.9,
    })),
    ...allToolSlugs().map((slug) => ({
      url: at(`/${slug}`),
      lastModified: BUILT,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    ...allPresetSlugs().map((slug) => ({
      url: at(`/${slug}`),
      lastModified: BUILT,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    { url: at("/guides"), lastModified: BUILT, changeFrequency: "monthly" as const, priority: 0.6 },
    ...guideSlugs().map((slug) => ({
      url: at(`/guides/${slug}`),
      lastModified: BUILT,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    ...["about", "privacy", "terms"].map((p) => ({
      url: at(`/${p}`),
      lastModified: BUILT,
      changeFrequency: "yearly" as const,
      priority: 0.3,
    })),
  ];
}
