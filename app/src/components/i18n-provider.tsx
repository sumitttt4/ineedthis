"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { en } from "@/lib/i18n/en";
import {
  LANGUAGES,
  type LanguageMeta,
  type LocaleBundle,
  type LocaleCode,
} from "@/lib/i18n/types";
import type { ToolDefinition } from "@/components/tools/tools-registry";

const STORAGE_KEY = "ineedthis-lang";
const VALID_CODES = new Set<LocaleCode>(LANGUAGES.map((l) => l.code));
const LOCALE_CACHE: Partial<Record<LocaleCode, LocaleBundle>> = { en };

const LOADERS: Record<Exclude<LocaleCode, "en">, () => Promise<{ default: LocaleBundle }>> = {
  es: () => import("@/lib/i18n/locales/es"),
  zh: () => import("@/lib/i18n/locales/zh"),
  hi: () => import("@/lib/i18n/locales/hi"),
  ar: () => import("@/lib/i18n/locales/ar"),
  pt: () => import("@/lib/i18n/locales/pt"),
  fr: () => import("@/lib/i18n/locales/fr"),
  de: () => import("@/lib/i18n/locales/de"),
  ja: () => import("@/lib/i18n/locales/ja"),
  ru: () => import("@/lib/i18n/locales/ru"),
  ko: () => import("@/lib/i18n/locales/ko"),
  id: () => import("@/lib/i18n/locales/id"),
};

function normalizeLocale(raw: string | null | undefined): LocaleCode | null {
  if (!raw) return null;
  const lower = raw.trim().toLowerCase();
  if (lower === "in" || lower.startsWith("in-")) return "id";
  const exact = lower as LocaleCode;
  if (VALID_CODES.has(exact)) return exact;
  const base = lower.split(/[-_]/)[0] as LocaleCode;
  return VALID_CODES.has(base) ? base : null;
}

function detectInitialLocale(): LocaleCode {
  if (typeof window === "undefined") return "en";
  try {
    const fromUrl = normalizeLocale(new URLSearchParams(window.location.search).get("lang"));
    if (fromUrl) {
      localStorage.setItem(STORAGE_KEY, fromUrl);
      return fromUrl;
    }
    const stored = normalizeLocale(localStorage.getItem(STORAGE_KEY));
    if (stored) return stored;
    const browserList = navigator.languages?.length ? navigator.languages : [navigator.language];
    for (const candidate of browserList) {
      const matched = normalizeLocale(candidate);
      if (matched) return matched;
    }
  } catch {
    /* ignore storage/URL errors */
  }
  return "en";
}

async function fetchBundle(code: LocaleCode): Promise<LocaleBundle> {
  if (code === "en") return en;
  const cached = LOCALE_CACHE[code];
  if (cached) return cached;
  const mod = await LOADERS[code]();
  LOCALE_CACHE[code] = mod.default;
  return mod.default;
}

export interface LanguageContextValue {
  locale: LocaleCode;
  meta: LanguageMeta;
  dir: "ltr" | "rtl";
  setLocale: (code: LocaleCode) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  categoryName: (id: string, fallback?: string) => string;
  toolText: (tool: Pick<ToolDefinition, "id" | "name" | "description">) => {
    name: string;
    description: string;
  };
  everydayLabel: (id: string, fallback: string) => string;
  gemWhy: (id: string, fallback: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function formatTemplate(str: string, vars?: Record<string, string | number>): string {
  if (!vars) return str;
  return str.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<LocaleCode>("en");
  const [bundle, setBundle] = useState<LocaleBundle>(en);

  const applyLocale = useCallback(async (next: LocaleCode, persist: boolean) => {
    const meta = LANGUAGES.find((l) => l.code === next) ?? LANGUAGES[0];
    if (persist && typeof window !== "undefined") {
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        /* ignore */
      }
    }
    try {
      const loaded = await fetchBundle(next);
      setLocaleState(next);
      setBundle(loaded);
      if (typeof document !== "undefined") {
        document.documentElement.lang = next;
        document.documentElement.dir = meta.dir;
      }
    } catch {
      setLocaleState("en");
      setBundle(en);
    }
  }, []);

  useEffect(() => {
    const detected = detectInitialLocale();
    if (detected !== "en") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sync locale from storage/browser after hydration
      void applyLocale(detected, false);
    }
  }, [applyLocale]);

  const setLocale = useCallback(
    (code: LocaleCode) => {
      void applyLocale(code, true);
    },
    [applyLocale]
  );

  const value = useMemo<LanguageContextValue>(() => {
    const meta = LANGUAGES.find((l) => l.code === locale) ?? LANGUAGES[0];
    return {
      locale,
      meta,
      dir: meta.dir,
      setLocale,
      t: (key, vars) => {
        const raw = bundle.ui[key] ?? en.ui[key] ?? key;
        return formatTemplate(raw, vars);
      },
      categoryName: (id, fallback) =>
        bundle.categories[id] ?? en.categories[id] ?? fallback ?? id,
      toolText: (tool) => {
        const tr = bundle.tools[tool.id];
        return {
          name: tr?.name ?? tool.name,
          description: tr?.description ?? tool.description,
        };
      },
      everydayLabel: (id, fallback) =>
        bundle.everyday[id] ?? en.everyday[id] ?? fallback,
      gemWhy: (id, fallback) => bundle.gems[id] ?? en.gems[id] ?? fallback,
    };
  }, [locale, bundle, setLocale]);

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (ctx) return ctx;
  return {
    locale: "en",
    meta: LANGUAGES[0],
    dir: "ltr",
    setLocale: () => {},
    t: (key, vars) => formatTemplate(en.ui[key] ?? key, vars),
    categoryName: (id, fallback) => en.categories[id] ?? fallback ?? id,
    toolText: (tool) => ({ name: tool.name, description: tool.description }),
    everydayLabel: (id, fallback) => en.everyday[id] ?? fallback,
    gemWhy: (id, fallback) => en.gems[id] ?? fallback,
  };
}

export function I18nText({
  k,
  vars,
}: {
  k: string;
  vars?: Record<string, string | number>;
}) {
  const { t } = useLanguage();
  return <>{t(k, vars)}</>;
}

export function LocalizedToolField({
  id,
  fallback,
  field,
}: {
  id: string;
  fallback: string;
  field: "name" | "description";
}) {
  const { toolText } = useLanguage();
  return <>{toolText({ id, name: fallback, description: fallback })[field]}</>;
}
