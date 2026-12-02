export type LocaleCode =
  | "en"
  | "es"
  | "zh"
  | "hi"
  | "ar"
  | "pt"
  | "fr"
  | "de"
  | "ja"
  | "ru"
  | "ko"
  | "id";

export interface LanguageMeta {
  code: LocaleCode;
  nativeName: string;
  englishName: string;
  short: string;
  dir: "ltr" | "rtl";
}

/** Top most-spoken global languages + requested locales. */
export const LANGUAGES: readonly LanguageMeta[] = [
  { code: "en", nativeName: "English", englishName: "English", short: "EN", dir: "ltr" },
  { code: "es", nativeName: "Español", englishName: "Spanish", short: "ES", dir: "ltr" },
  { code: "zh", nativeName: "中文", englishName: "Chinese", short: "中文", dir: "ltr" },
  { code: "hi", nativeName: "हिन्दी", englishName: "Hindi", short: "हिन्दी", dir: "ltr" },
  { code: "ar", nativeName: "العربية", englishName: "Arabic", short: "AR", dir: "rtl" },
  { code: "pt", nativeName: "Português", englishName: "Portuguese", short: "PT", dir: "ltr" },
  { code: "fr", nativeName: "Français", englishName: "French", short: "FR", dir: "ltr" },
  { code: "de", nativeName: "Deutsch", englishName: "German", short: "DE", dir: "ltr" },
  { code: "ja", nativeName: "日本語", englishName: "Japanese", short: "日本語", dir: "ltr" },
  { code: "ru", nativeName: "Русский", englishName: "Russian", short: "RU", dir: "ltr" },
  { code: "ko", nativeName: "한국어", englishName: "Korean", short: "한국어", dir: "ltr" },
  { code: "id", nativeName: "Bahasa Indonesia", englishName: "Indonesian", short: "ID", dir: "ltr" },
] as const;

export interface ToolTextEntry {
  name: string;
  description: string;
}

export interface LocaleBundle {
  ui: Record<string, string>;
  categories: Record<string, string>;
  tools: Record<string, ToolTextEntry>;
  everyday: Record<string, string>;
  gems: Record<string, string>;
}
