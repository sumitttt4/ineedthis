import type { PDFFont } from "pdf-lib";

const REPLACEMENTS: Record<string, string> = {
  "\u00a0": " ",
  "\u200b": "",
  "\u200c": "",
  "\u200d": "",
  "\ufeff": "",
  "\ufe0e": "",
  "\ufe0f": "",
  "→": "->",
  "←": "<-",
  "↔": "<->",
  "⇒": "=>",
  "⇐": "<=",
  "↑": "^",
  "↓": "v",
  "✓": "[x]",
  "✔": "[x]",
  "☑": "[x]",
  "✗": "[ ]",
  "✘": "[ ]",
  "☐": "[ ]",
  "₹": "Rs.",
  "≥": ">=",
  "≤": "<=",
  "≠": "!=",
  "≈": "~=",
  "∞": "inf",
  "−": "-",
  "‐": "-",
  "‑": "-",
  "‒": "-",
  "―": "-",
  "▸": ">",
  "▹": ">",
  "▪": "*",
  "▫": "*",
  "◦": "*",
  "★": "*",
  "☆": "*",
};

/**
 * Make arbitrary UTF-8 text safe for pdf-lib StandardFonts (WinAnsi),
 * mapping common symbols and replacing unsupported glyphs instead of throwing.
 */
export function safePdfText(input: string, font: PDFFont): string {
  if (!input) return "";
  let mapped = "";
  for (const ch of input) {
    mapped += REPLACEMENTS[ch] ?? ch;
  }
  try {
    font.encodeText(mapped);
    return mapped;
  } catch {
    let out = "";
    for (const ch of mapped) {
      if (ch === "\n" || ch === "\r" || ch === "\t") {
        out += ch === "\t" ? "  " : " ";
        continue;
      }
      try {
        font.encodeText(ch);
        out += ch;
      } catch {
        out += "?";
      }
    }
    return out;
  }
}
