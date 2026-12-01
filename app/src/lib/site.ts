export const SITE_NAME = "INeedThis";
export const SITE_DOMAIN = "ineedthis.site";
export const SITE_URL = `https://${SITE_DOMAIN}`;
export const SITE_TAGLINE = "Every file tool you need. None of the uploads.";
export { TOOL_COUNT } from "./tool-count";
import { TOOL_COUNT } from "./tool-count";
export const SITE_DESCRIPTION = `${TOOL_COUNT} free tools that run in your browser: PDF to Word, compress video, HEIC to JPG, AI transcription, background remover and more. Files never leave your device.`;

/**
 * Canonical origin for metadata, OG and sitemap URLs.
 * Production defaults to https://ineedthis.site; override with NEXT_PUBLIC_SITE_URL
 * (e.g. for preview deployments). Dev falls back to localhost.
 */
export function siteUrl(): URL {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.NODE_ENV === "production" ? SITE_URL : "http://localhost:3000");
  return new URL(raw);
}

/**
 * Absolute URL for a path on this site, in the exact form Next.js renders in
 * <link rel="canonical">: the home page is the bare origin ("https://ineedthis.site"),
 * every other page has no trailing slash. Sitemap, JSON-LD and llms.txt all use this,
 * so search engines never see two spellings of the same page.
 */
export function absoluteUrl(path = "/"): string {
  return new URL(path, siteUrl()).toString().replace(/\/$/, "");
}

/**
 * Where "Request a feature" sends people. Set REQUEST_EMAIL to your address to
 * enable the email button (it is shown publicly). X DMs always work.
 */
export const REQUEST_EMAIL = "sumitsharma9128@gmail.com";
export const OWNER_X_HANDLE = "sumitthq";
export const OWNER_SITE = "https://sumitsharma.pro";
