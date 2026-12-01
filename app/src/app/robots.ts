import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";

/**
 * Search and AI answer engines are welcome: the site is free tools and their docs, nothing
 * private. Named AI crawlers get an explicit Allow so a blanket AI-bot block upstream
 * (e.g. a CDN default) is easy to spot as a deliberate override.
 */
const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot-Extended",
  "Bingbot",
  "DuckAssistBot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: "/api/" },
      { userAgent: AI_CRAWLERS, allow: "/", disallow: "/api/" },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
