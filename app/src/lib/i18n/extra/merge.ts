import type { LocaleBundle } from "../types";

/**
 * Translations added after a locale's main file was written: newer tools, categories and copy.
 * Tools are [name, description] pairs to keep the files compact.
 */
export interface LocaleExtra {
  ui: Record<string, string>;
  categories: Record<string, string>;
  tools: Record<string, [name: string, description: string]>;
  /** Short labels for the home page's Everyday tiles. */
  everyday?: Record<string, string>;
  /** One-line "why" blurbs for the home page's hidden gems. */
  gems?: Record<string, string>;
}

export function withExtra(base: LocaleBundle, extra: LocaleExtra): LocaleBundle {
  const tools = { ...base.tools };
  for (const [id, [name, description]] of Object.entries(extra.tools)) tools[id] = { name, description };
  return {
    ...base,
    ui: { ...base.ui, ...extra.ui },
    categories: { ...base.categories, ...extra.categories },
    tools,
    everyday: { ...base.everyday, ...extra.everyday },
    gems: { ...base.gems, ...extra.gems },
  };
}
