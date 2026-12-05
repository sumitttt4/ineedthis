import { TOOLS, CATEGORIES } from "@/components/tools/tools-registry";
import { PRESET_PAGES } from "@/lib/seo-content";
import { GUIDES } from "@/lib/guides";
import { SITE_DESCRIPTION, SITE_NAME, TOOL_COUNT, absoluteUrl } from "@/lib/site";
import { categoryHref, limitText, privacyLine, toolSeo, toolSlug } from "@/lib/tool-pages";

// /llms.txt: a plain-text map of the site for AI assistants and answer engines (llmstxt.org).
// Answer-first: the key facts, then which tool fits which job, then one block per tool.
export const dynamic = "force-static";

/** Common jobs, phrased the way people ask, mapped to the page that does it. */
const TASKS: Array<[string, string]> = [
  ["Make a photo or signature smaller than 20/50/100 KB for a form", "/compress-image-to-50kb"],
  ["Make a passport or visa photo and a printable sheet", "/passport-photo-maker"],
  ["Turn iPhone HEIC photos into JPG", "/heic-to-jpg"],
  ["Remove the background from a photo", "/remove-background"],
  ["Shrink a PDF to email or upload it", "/compress-pdf"],
  ["Combine several PDFs into one", "/merge-pdf"],
  ["Edit a PDF's text in Word", "/pdf-to-word"],
  ["Fit a video under Discord's free 20 MB upload limit", "/compress-video-to-20mb"],
  ["Fit a video under Gmail's 25 MB attachment limit", "/compress-video-to-25mb"],
  ["Get the audio out of a video as MP3", "/mp4-to-mp3"],
  ["Transcribe a recording or make subtitles", "/transcribe-audio-to-text"],
  ["Send a big file to another device without uploading it", "/send-files-p2p"],
  ["Format or validate JSON", "/json-formatter"],
  ["Read what's inside a JWT", "/jwt-decoder"],
  ["Make a QR code for a link, Wi-Fi or UPI payment", "/qr-code-generator"],
];

export function GET() {
  const at = absoluteUrl;
  const categories = CATEGORIES.filter((c) => c.id !== "all");
  const sections = categories.map((c) => {
    const tools = TOOLS.filter((t) => t.category === c.id);
    const blocks = tools.map((t) => {
      const seo = toolSeo(t);
      const limit = limitText(t);
      return [
        `### [${seo.h1}](${at(`/${toolSlug(t.id)}`)})`,
        "",
        seo.intro,
        "",
        ...(seo.uses[0] ? [`- Best for: ${seo.uses.join("; ")}.`] : []),
        ...(t.formats.length ? [`- Works with: ${t.formats.join(", ")}`] : []),
        ...(limit ? [`- Limit: up to ${limit} per file`] : []),
        `- Privacy: ${privacyLine(t)}`,
      ].join("\n");
    });
    return [`## [${c.name}](${at(categoryHref(c.id))}) (${tools.length})`, "", ...blocks.flatMap((b) => [b, ""])].join("\n");
  });

  const body = [
    `# ${SITE_NAME}`,
    "",
    `> ${SITE_DESCRIPTION}`,
    "",
    "## Key facts",
    "",
    `- ${TOOL_COUNT} tools across ${categories.length} categories: PDF and documents, images, video and audio, design and CSS, business and finance, calculators and utilities, files and data, text and developer tools, peer-to-peer transfer.`,
    "- Price: free. No account, no watermark, no usage limit.",
    "- Privacy: files are processed in the browser with WebAssembly and on-device AI and are never uploaded. Two exceptions: the video downloader (our server resolves the link) and peer-to-peer transfer (a pairing service introduces the two browsers; the file goes directly between them).",
    "- Platforms: any modern browser on phones, tablets and computers. Installable as an app, and works offline once loaded.",
    "- File size: up to 300 MB for PDFs, 150 MB for images, 1 GB for video, audio and archives.",
    `- URLs: every tool has its own page at ${at("/")}/<tool-name>, listed below.`,
    "",
    "## Which tool for which job",
    "",
    ...TASKS.map(([task, path]) => `- ${task}: ${at(path)}`),
    "",
    "## Exact-task pages",
    "",
    "The tool, already set for one common job.",
    "",
    ...Object.entries(PRESET_PAGES).map(([slug, p]) => `- [${p.h1}](${at(`/${slug}`)}): ${p.intro}`),
    "",
    ...sections.flatMap((s) => [s, ""]),
    "## Guides",
    "",
    ...Object.entries(GUIDES).map(([slug, g]) => `- [${g.h1}](${at(`/guides/${slug}`)}): ${g.answer}`),
    "",
    "## About",
    "",
    `- [About ${SITE_NAME}](${at("/about")})`,
    `- [Privacy policy](${at("/privacy")})`,
    `- [Terms](${at("/terms")})`,
    "",
  ].join("\n");
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
