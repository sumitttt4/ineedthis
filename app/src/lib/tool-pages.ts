import { TOOLS, type ToolCategory, type ToolDefinition } from "@/components/tools/tools-registry";
import { CATEGORY_PAGES, PRESET_PAGES, TOOL_SEO, type CategorySlug, type PresetPage, type ToolSeo } from "@/lib/seo-content";

/**
 * Public URL slug for every tool: the words people actually search for.
 * Anything not listed falls back to a slug of the tool name.
 */
const SLUGS: Record<string, string> = {
  "pdf-to-docx": "pdf-to-word",
  "docx-to-pdf": "word-to-pdf",
  "pdf-merge": "merge-pdf",
  "pdf-split": "split-pdf",
  "pdf-compress": "compress-pdf",
  "pdf-to-img": "pdf-to-jpg",
  "xlsx-to-pdf": "excel-to-pdf",
  "md-to-pdf": "markdown-to-pdf",
  "pdf-to-pptx": "pdf-to-powerpoint",
  "pdf-watermark": "add-watermark-to-pdf",
  "pdf-redact": "redact-pdf",
  "pdf-sign": "sign-pdf",
  "pdf-unlock": "unlock-pdf",
  "images-to-pdf": "jpg-to-pdf",
  "pdf-organize": "organize-pdf-pages",
  "pdf-flatten": "flatten-pdf",
  "pdf-to-text": "pdf-to-text",
  "pdf-page-numbers": "add-page-numbers-to-pdf",
  "pdf-delete-pages": "delete-pdf-pages",
  "pdf-extract-pages": "extract-pdf-pages",
  "pdf-crop": "crop-pdf",
  "pdf-colours": "pdf-dark-mode",
  "pdf-metadata": "pdf-metadata-remover",
  "pdf-compare": "compare-pdf",
  "pdf-repair": "repair-pdf",
  "scan-to-pdf": "scan-to-pdf",
  "pdf-ocr": "ocr-pdf",
  "pdf-fill-form": "fill-pdf-form",
  "pdf-to-excel": "pdf-to-excel",
  "ai-ocr": "ocr-pdf-and-image",
  "ai-pdf": "ai-pdf-assistant",
  "video-merge": "merge-videos",
  "file-lock": "lock-file-with-password",
  "archive-extractor": "open-rar-7z-files",
  "file-splitter": "split-large-file",
  "whatsapp-link": "whatsapp-link-generator",
  "image-heic": "heic-to-jpg",
  "image-compress-kb": "compress-image",
  "image-exif": "remove-exif-data",
  "image-convert": "convert-image",
  "image-passport": "passport-photo-maker",
  "image-favicon": "favicon-generator",
  "image-resize": "resize-image",
  "text-to-image": "text-to-image",
  "image-bg-remove": "remove-background",
  "transcribe-audio": "transcribe-audio-to-text",
  "auto-subtitles": "subtitle-generator",
  "image-crop": "crop-image",
  "image-text": "add-text-to-image",
  "image-colors": "color-palette-from-image",
  "screenshot-beautify": "screenshot-beautifier",
  "universal-video-downloader": "video-downloader",
  "video-to-mp4": "convert-to-mp4",
  "video-compress-mb": "compress-video",
  "video-trim": "trim-video",
  "video-to-gif": "video-to-gif",
  "audio-extract-convert": "mp4-to-mp3",
  "audio-booster": "increase-volume",
  "screen-recorder": "screen-recorder",
  "video-mute": "remove-audio-from-video",
  "audio-trim": "audio-cutter",
  "video-speed": "change-video-speed",
  "video-rotate": "rotate-video",
  "voice-recorder": "voice-recorder",
  "archive-zip": "zip-unzip",
  "data-convert": "json-to-csv",
  "file-hash": "checksum-calculator",
  "qr-studio": "qr-code-generator",
  "word-counter": "word-counter",
  "case-converter": "case-converter",
  "json-formatter": "json-formatter",
  "base64-tool": "base64-encode-decode",
  "url-encoder": "url-encode-decode",
  "uuid-password": "password-generator",
  "timestamp-converter": "unix-timestamp-converter",
  "text-diff": "text-diff-checker",
  "p2p-transfer": "send-files-p2p",
  "pdf-editor": "pdf-editor",
  "screenshot-editor": "screenshot-editor",
  "photo-editor": "photo-editor",
  "pdf-rotate": "rotate-pdf",
  "image-redact": "blur-image",
  "video-frames": "extract-frames-from-video",
  "jwt-decoder": "jwt-decoder",
  "regex-tester": "regex-tester",
  "hash-generator": "hash-generator",
  "lorem-ipsum": "lorem-ipsum-generator",
  "slug-generator": "slug-generator",
  "text-cleaner": "remove-duplicate-lines",
  "contrast-checker": "color-contrast-checker",
  "markdown-to-html": "markdown-to-html",
  // Design & CSS
  "css-gradient-generator": "css-gradient-generator",
  "css-shadow-generator": "css-box-shadow-generator",
  "color-converter": "color-converter",
  "color-palette-generator": "color-palette-generator",
  "border-radius-generator": "border-radius-generator",
  "type-scale-generator": "typography-scale-generator",
  "svg-viewer-optimizer": "svg-viewer-optimizer",
  "social-image-resizer": "social-media-image-resizer",
  "code-to-image": "code-to-image",
  // Business & Finance
  "invoice-generator": "invoice-generator",
  "receipt-generator": "receipt-generator",
  "margin-markup-calculator": "profit-margin-calculator",
  "gst-vat-calculator": "gst-vat-calculator",
  "emi-loan-calculator": "emi-loan-calculator",
  "compound-interest-calculator": "compound-interest-calculator",
  "percentage-calculator": "percentage-calculator",
  "amount-in-words": "number-to-words",
  // Utilities & Calculators
  "unit-converter": "unit-converter",
  "scientific-calculator": "scientific-calculator",
  "date-diff-calculator": "date-difference-calculator",
  "timezone-converter": "timezone-converter",
  "pomodoro-timer": "pomodoro-timer",
  "bmi-calorie-calculator": "bmi-calorie-calculator",
  "aspect-ratio-calculator": "aspect-ratio-calculator",
  "number-base-converter": "number-base-converter",
  // Expanded Text & Dev
  "cron-explainer": "cron-expression-parser",
  "sql-formatter": "sql-formatter",
  "yaml-json-converter": "yaml-to-json",
  "xml-formatter": "xml-formatter",
  "html-playground": "html-css-js-playground",
  "curl-converter": "curl-converter",
  "html-entities": "html-entity-encoder",
  "json-to-typescript": "json-to-typescript",
  "json-diff": "json-diff-checker",
  "markdown-table-generator": "markdown-table-generator",
  "html-to-markdown": "html-to-markdown",
  "gitignore-generator": "gitignore-generator",
  "http-status-reference": "http-status-codes",
  "utm-builder": "utm-builder",
  "chmod-calculator": "chmod-calculator",
  "passphrase-pin-generator": "passphrase-generator",
  // Expanded Data & Archives
  "csv-studio": "csv-editor",
  "mock-data-generator": "mock-data-generator",
  "file-inspector": "file-inspector",
  "duplicate-file-finder": "duplicate-file-finder",
  "batch-file-rename": "batch-file-renamer",
  // Expanded Image & Media
  "image-compare": "image-compare",
  "image-exif-viewer": "exif-viewer",
  "image-filters-effects": "image-effects",
  "svg-to-png": "svg-to-png",
  "audio-effects": "audio-effects",
  "metronome-tone-generator": "tone-generator-metronome",
};

const slugify = (s: string) =>
  s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

export function toolSlug(id: string): string {
  const t = TOOLS.find((x) => x.id === id);
  return SLUGS[id] ?? (t ? slugify(t.name) : id);
}

export function toolBySlug(slug: string): ToolDefinition | undefined {
  return TOOLS.find((t) => toolSlug(t.id) === slug);
}

export function allToolSlugs(): string[] {
  return TOOLS.map((t) => toolSlug(t.id));
}

/* ------------------------------------------------------------------ */
/* Page copy                                                           */
/* ------------------------------------------------------------------ */

const SERVER_TOOLS = new Set(["universal-video-downloader"]);
const CLOUD_AI_TOOLS = new Set(["ai-ocr", "ai-pdf"]);
const NO_FILE_TOOLS = new Set([
  "qr-studio", "screen-recorder", "voice-recorder", "text-to-image", "word-counter", "case-converter",
  "json-formatter", "base64-tool", "url-encoder", "uuid-password", "timestamp-converter", "text-diff",
  "universal-video-downloader", "p2p-transfer", "jwt-decoder", "regex-tester", "hash-generator", "lorem-ipsum",
  "slug-generator", "text-cleaner", "contrast-checker", "markdown-to-html",
  "css-gradient-generator", "css-shadow-generator", "color-converter", "color-palette-generator",
  "border-radius-generator", "type-scale-generator", "code-to-image",
  "invoice-generator", "receipt-generator", "margin-markup-calculator", "gst-vat-calculator",
  "emi-loan-calculator", "compound-interest-calculator", "percentage-calculator", "amount-in-words",
  "unit-converter", "scientific-calculator", "date-diff-calculator", "timezone-converter",
  "pomodoro-timer", "bmi-calorie-calculator", "aspect-ratio-calculator", "number-base-converter",
  "cron-explainer", "sql-formatter", "yaml-json-converter", "xml-formatter", "html-playground",
  "curl-converter", "html-entities", "json-to-typescript", "json-diff", "markdown-table-generator",
  "html-to-markdown", "gitignore-generator", "http-status-reference", "utm-builder", "chmod-calculator",
  "passphrase-pin-generator", "mock-data-generator", "metronome-tone-generator", "whatsapp-link",
]);

const LIMIT_TEXT: Partial<Record<ToolCategory, string>> = {
  media: "1 GB",
  pdf: "300 MB",
  image: "150 MB",
  data: "1 GB",
};

export function privacyLine(t: ToolDefinition): string {
  if (SERVER_TOOLS.has(t.id)) return "Links are resolved by our server; no account and no tracking.";
  if (CLOUD_AI_TOOLS.has(t.id)) return "Files are sent directly to Google's Gemini API (store: false) with your key or configured server key.";
  if (t.id === "p2p-transfer") return "Files go straight from one browser to the other, encrypted, never through our servers.";
  return "Runs entirely in your browser. Your files never leave your device.";
}

export function toolSeo(t: ToolDefinition): ToolSeo {
  return TOOL_SEO[t.id] ?? { h1: t.name, intro: t.description, uses: ["", "", ""] as [string, string, string] };
}

/** "Compress PDF Online Free, No Upload": search phrase first, then the reasons to click. */
export function seoTitle(t: ToolDefinition): string {
  const { h1 } = toolSeo(t);
  const tail = SERVER_TOOLS.has(t.id) || NO_FILE_TOOLS.has(t.id) ? "Free, No Sign-up" : "Free, No Upload";
  // The layout appends " · INeedThis" (12 chars); keep the whole title near 60.
  for (const title of [`${h1} Online: ${tail}`, `${h1}: ${tail}`, `${h1}, Free`]) {
    if (title.length <= 48) return title;
  }
  return h1;
}

/**
 * Fit a meta description into ~155 characters, the length Google shows before cutting it off.
 * Tries the whole intro plus the selling line, then fewer sentences, then a shorter tail,
 * and only as a last resort trims at a word with an ellipsis.
 */
export function fitDescription(intro: string, tails: string[], max = 158): string {
  // Split only where a sentence really ends (punctuation then a space), so "favicon.ico",
  // ".txt" and "0.25×" don't count as sentence breaks.
  const sentences = intro.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
  for (let n = sentences.length; n >= 1; n--) {
    const body = sentences.slice(0, n).join(" ");
    for (const tail of tails) {
      const out = tail ? `${body} ${tail}` : body;
      if (out.length <= max) return out;
    }
  }
  const tail = tails[tails.length - 1];
  const room = max - (tail ? tail.length + 1 : 0) - 1;
  const cut = sentences[0].slice(0, room).replace(/\s+\S*$/, "").replace(/[,;:]$/, "");
  return tail ? `${cut}… ${tail}` : `${cut}…`;
}

export function seoDescription(t: ToolDefinition): string {
  const { intro } = toolSeo(t);
  const tails = SERVER_TOOLS.has(t.id)
    ? ["Free, no sign-up.", ""]
    : NO_FILE_TOOLS.has(t.id)
      ? ["Free, private, no sign-up.", "Free, no sign-up.", ""]
      : ["Free, no sign-up, and your files never leave your device.", "Free, no upload, no sign-up.", "Free, no upload.", ""];
  return fitDescription(intro, tails);
}

/** Category landing page slug for a tool category, if it has one. */
export function categorySlug(category: ToolCategory | "all"): CategorySlug | null {
  const hit = (Object.keys(CATEGORY_PAGES) as CategorySlug[]).find((k) => CATEGORY_PAGES[k].category === category);
  return hit ?? null;
}

/**
 * Where a sidebar category goes. Every category has a real URL so the address bar, the
 * heading and the back button agree: "all" is the home page, P2P has a single tool page,
 * the rest have landing pages.
 */
export function categoryHref(category: ToolCategory | "all"): string {
  if (category === "all") return "/";
  if (category === "p2p") return `/${toolSlug("p2p-transfer")}`;
  const slug = categorySlug(category);
  return slug ? `/${slug}` : "/";
}

/** File tools that wait for you: pick a file, adjust, then press the button. */
const ADJUST_THEN_RUN = new Set([
  "image-crop", "image-text", "image-colors", "screenshot-beautify", "pdf-organize", "video-speed",
  "video-rotate", "audio-trim", "image-bg-remove", "image-passport", "image-compress-kb", "video-compress-mb",
  "pdf-rotate", "image-redact", "video-frames", "pdf-page-numbers", "pdf-delete-pages", "pdf-extract-pages",
  "pdf-crop", "pdf-colours", "pdf-metadata", "pdf-ocr", "pdf-to-excel",
]);
/** File tools with options that apply the moment a file is chosen, so set them first. */
const OPTIONS_FIRST = new Set([
  "images-to-pdf", "pdf-watermark", "pdf-unlock", "image-heic", "image-resize", "video-trim",
  "audio-extract-convert", "data-convert", "image-convert",
]);

/** "300 MB": the per-file limit for a tool, if it takes files. */
export function limitText(t: ToolDefinition): string | null {
  if (NO_FILE_TOOLS.has(t.id) || SERVER_TOOLS.has(t.id)) return null;
  return LIMIT_TEXT[t.category] ?? null;
}

export function howItWorks(t: ToolDefinition, presetNote?: string): string[] {
  if (presetNote) {
    const formats = t.formats.slice(0, 3).join(", ");
    return [`Drop your ${formats} file or click to choose.`, presetNote.replace(/ Drop .*$/, " Change it if you need to, then press Process."), "Preview the result, then download it. Nothing is uploaded."];
  }
  if (t.id === "uuid-password") {
    return [
      "Pick a length and the character sets you want. At least one set always stays on.",
      "Passwords and UUID v4s come from your browser's crypto.getRandomValues(), never a server.",
      "Copy one, or generate up to 500 UUIDs and copy them all at once.",
    ];
  }
  if (t.category === "text") {
    return ["Type or paste your input.", "Results update immediately in your browser.", "Copy or download the output with one click."];
  }
  if (t.category === "design" || t.category === "business" || t.category === "utilities") {
    return ["Enter your values, pick presets, or choose a file where applicable.", "Live previews and calculations update immediately on your device.", "Copy the generated code or download the file directly."];
  }
  if (t.id === "pdf-editor") {
    return [
      "Open a PDF. Pages are shown right here, nothing is uploaded.",
      "Click any text on the page to change it, or pick a tool: text, white-out, highlight, box, arrow, pen, image or signature. Undo with Ctrl+Z.",
      "Save the PDF. The original pages stay as they were, with your edits on top.",
    ];
  }
  if (t.id === "pdf-sign") {
    return [
      "Open the PDF you need to sign. It stays on your device.",
      "Make your signature: type it in a normal or handwriting style, draw it, or upload a photo. Add initials, your name, the date or a check mark the same way.",
      "Tap a highlighted “Sign here” box, or Fill all, or click anywhere to place. Add a stamp or company seal if you need one, then download, with a password if you like.",
    ];
  }
  if (t.id === "scan-to-pdf") {
    return [
      "Tap Take a photo to use your phone camera, or choose photos you already took. Add as many pages as you need.",
      "The page edges are found for you. Drag the four corner dots to fine-tune, then pick a look: Document, Colour, Grey or Original.",
      "Reorder or rotate pages, then download one PDF. Photos never leave your phone.",
    ];
  }
  if (t.id === "pdf-fill-form") {
    return [
      "Open a PDF form. Its fields are found and listed for you.",
      "Type in each box, tick the boxes and pick from the lists. Tap a highlighted field on the page to jump to it.",
      "Download the filled PDF. Turn on Lock fields if the answers shouldn't be changed.",
    ];
  }
  if (t.id === "pdf-compare") {
    return [
      "Choose the original PDF and the changed version.",
      "Pages appear side by side, with added and removed words marked on each page.",
      "Step through the pages marked as changed. Nothing is uploaded.",
    ];
  }
  if (t.id === "screenshot-editor") {
    return [
      "Paste a screenshot with Ctrl+V (⌘V on Mac), or drop or choose an image.",
      "Add arrows, boxes, highlights and text, or pixelate anything private. Undo with Ctrl+Z.",
      "Download a PNG at full resolution or copy it straight to the clipboard.",
    ];
  }
  if (t.id === "photo-editor") {
    return [
      "Open a photo: JPG, PNG, WebP or iPhone HEIC.",
      "Pick a filter or adjust brightness, contrast, saturation and warmth; rotate or flip if needed.",
      "Save it at full resolution. Nothing is uploaded.",
    ];
  }
  if (t.id === "pdf-merge") {
    return [
      "Choose two or more PDF files. They are merged in the order you pick them.",
      "The pages are combined right in your browser as soon as the files are chosen.",
      "Preview the merged PDF, then download it. Nothing is uploaded.",
    ];
  }
  if (t.id === "text-to-image") {
    return ["Type your message or quote.", "Pick a background, font and size.", "Share it directly, or download the PNG."];
  }
  if (t.id === "transcribe-audio" || t.id === "auto-subtitles") {
    return [
      "Drop an audio or video file and pick the spoken language (or let it detect).",
      "The speech model downloads once, then listens to your file right in the browser.",
      t.id === "auto-subtitles" ? "Preview the subtitles on your video, then download SRT or VTT." : "Copy the text or download it as TXT, SRT or VTT.",
    ];
  }
  if (t.id === "ai-ocr") {
    return [
      "Drop a scanned PDF, receipt, note, or photo (up to 15 MB).",
      "Choose OCR to Markdown, structured JSON extraction, or summarization (and paste your Gemini API key if needed).",
      "Copy the extracted text or download it as .md, .json, or .txt.",
    ];
  }
  if (t.id === "ai-pdf") {
    return [
      "Choose a PDF, or a photo of a document (up to 15 MB).",
      "Pick Summarize, Translate or Ask questions, and the language you want the answer in.",
      "Read the answer, ask follow-ups, and copy or download it.",
    ];
  }
  if (t.id === "video-merge") {
    return [
      "Choose two or more videos. Use the arrows to put them in order.",
      "Pick Best quality for clips from different phones or apps, or Quick for clips from the same one.",
      "Watch the result, then download one MP4. Nothing is uploaded.",
    ];
  }
  if (t.id === "file-lock") {
    return [
      "Choose any file: a photo, PDF, document or anything else.",
      "Type a password twice. The file is locked with AES-256 encryption on your device.",
      "Download the .locked file. To open it, bring it back here and type the same password.",
    ];
  }
  if (t.id === "archive-extractor") {
    return [
      "Choose a RAR, 7z, ZIP, TAR or ISO file.",
      "It's opened right in your browser. Type the password if the archive is locked.",
      "Save single files, or everything at once as a ZIP. Nothing is uploaded.",
    ];
  }
  if (t.id === "file-splitter") {
    return [
      "Choose a big file and the size each part should be, like 20 MB for email.",
      "Save the parts one by one, or all of them as a ZIP.",
      "To get the original back, choose Join parts back and select all the parts.",
    ];
  }
  if (t.id === "whatsapp-link") {
    return [
      "Pick the country code and type the WhatsApp number.",
      "Add a message that will be typed in for the person, if you like.",
      "Copy the link for your bio, website or ads, or download the QR code to print.",
    ];
  }
  if (t.id === "voice-recorder" || t.id === "screen-recorder") {
    return ["Allow access when your browser asks.", "Record, then stop when you're done.", "Save the recording to your device."];
  }
  if (t.id === "qr-studio") {
    return ["Choose text, Wi‑Fi, UPI or contact.", "Fill in the details. The preview updates as you type.", "Download the QR code as PNG or SVG."];
  }
  if (t.id === "universal-video-downloader") {
    return ["Paste a public video link.", "Pick MP4 quality or MP3 audio.", "Download the file. You can cancel at any time."];
  }
  if (t.id === "p2p-transfer") {
    return [
      "Select a file and create a 4-word code.",
      "On the other device, type the code or scan the QR.",
      "The file goes straight between the two browsers, encrypted. The code only introduces them.",
    ];
  }
  const formats = t.formats.slice(0, 3).join(", ");
  const drop = `Drop your ${formats} file${t.formats.length > 1 ? "s" : ""} or click to choose.`;
  const finish = "Preview the result, then download it. Nothing is uploaded.";
  if (ADJUST_THEN_RUN.has(t.id)) return [drop, "Adjust the options, then press Process.", finish];
  if (OPTIONS_FIRST.has(t.id)) return ["Set the options first. Sensible defaults are already chosen.", drop, finish];
  return [drop, "It's processed in your browser the moment you choose it.", finish];
}

export function faq(t: ToolDefinition): Array<{ q: string; a: string }> {
  const items = [
    { q: `Is ${t.name} free?`, a: "Yes. Every tool on INeedThis is free, with no sign-up, no watermark and no limit on how many times you use it." },
    {
      q: "Are my files uploaded?",
      a: SERVER_TOOLS.has(t.id)
        ? "This tool asks our server to resolve the video link. Everything else on the site runs on your device."
        : CLOUD_AI_TOOLS.has(t.id)
          ? "Yes, this one is different: it sends the file to Google's Gemini AI so it can read it, using our server key or your own free key. Every other tool on the site runs on your device."
          : NO_FILE_TOOLS.has(t.id)
            ? "No. Everything you type or record stays in your browser."
            : "No. The file is processed by your own browser using WebAssembly. It never reaches a server, which is why it also works offline once loaded.",
    },
    { q: "Does it work on my phone?", a: "Yes. It works in current Chrome, Safari, Edge and Firefox on phones, tablets and computers, and you can install the site as an app." },
  ];
  if (!SERVER_TOOLS.has(t.id) && !CLOUD_AI_TOOLS.has(t.id)) {
    items.push({
      q: "Does it work offline?",
      a: t.id === "p2p-transfer"
        ? "The two devices need a network connection to find each other, but the file goes directly between them."
        : ["transcribe-audio", "auto-subtitles", "image-bg-remove"].includes(t.id)
          ? "Yes, after the first use. The AI model downloads once, then it runs on your device even without a connection."
          : t.category === "media" && !["screen-recorder", "voice-recorder"].includes(t.id)
            ? "Yes, after you've used it once online. The video engine (about 30 MB) downloads on first use and is saved, then it runs without a connection."
            : "Yes. Once the page has loaded, it keeps working without a connection, and you can install the site as an app.",
    });
  }
  if (!NO_FILE_TOOLS.has(t.id) && !SERVER_TOOLS.has(t.id) && t.formats.length) {
    items.push({ q: "Which file types does it accept?", a: `${t.formats.join(", ")}.` });
  }
  const limit = LIMIT_TEXT[t.category];
  if (limit && !NO_FILE_TOOLS.has(t.id)) {
    items.push({ q: "Is there a file size limit?", a: `Files up to ${limit} work in the browser. Bigger files can make phones run out of memory, so we stop you before that happens.` });
  }
  return items;
}

export function relatedTools(t: ToolDefinition, n = 6): ToolDefinition[] {
  return TOOLS.filter((x) => x.category === t.category && x.id !== t.id).slice(0, n);
}

export const allPresetSlugs = (): string[] => Object.keys(PRESET_PAGES);
export const presetBySlug = (slug: string): PresetPage | undefined => PRESET_PAGES[slug];
/** Exact-task pages built on a tool, e.g. compress-image-to-50kb for the KB compressor. */
export const presetsForTool = (toolId: string): Array<[string, PresetPage]> =>
  Object.entries(PRESET_PAGES).filter(([, p]) => p.toolId === toolId);
