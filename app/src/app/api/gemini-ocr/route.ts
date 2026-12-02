import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { clientKey, rateLimit } from "../video-downloader/guard";

export const runtime = "nodejs";

const MAX_BYTES = 15 * 1024 * 1024; // 15 MB inline limit
const ALLOWED_MIME = /^(application\/pdf|image\/(png|jpeg|jpg|webp))$/i;

const PROMPTS: Record<string, string> = {
  ocr: "Transcribe all text from this file accurately in reading order. Preserve headings, lists, and tables in clean Markdown. Output only the extracted content.",
  tables:
    "Extract all structured fields, line items, or tables from this document as valid JSON. If there are tables, return an array of objects; otherwise return a clean key-value JSON object. Output only JSON without markdown fences.",
  summarize:
    "Summarize this document clearly in Markdown with: 1) a 2-sentence overview, 2) key facts/numbers as bullet points, and 3) any action items or dates.",
};

export async function GET() {
  return NextResponse.json({
    serverConfigured: Boolean(process.env.GEMINI_API_KEY),
    model: "gemini-4-hydrogen",
  });
}

export async function POST(req: NextRequest) {
  if (!rateLimit(`gemini-ocr:${clientKey(req.headers)}`, 15, 60_000)) {
    return NextResponse.json(
      { success: false, error: "Too many requests. Please wait a minute and try again." },
      { status: 429, headers: { "Retry-After": "60" } }
    );
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        success: false,
        error: "Server Gemini API key is not configured. Enter your own Gemini API key in the tool to run directly from your browser.",
      },
      { status: 503 }
    );
  }

  try {
    const form = await req.formData();
    const file = form.get("file");
    const mode = String(form.get("mode") || "ocr");
    const customPrompt = String(form.get("prompt") || "").trim().slice(0, 1000);

    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ success: false, error: "Please attach a PDF or image file." }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ success: false, error: "Files up to 15 MB are supported." }, { status: 400 });
    }

    const mimeType = file.type || (file.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "");
    if (!ALLOWED_MIME.test(mimeType)) {
      return NextResponse.json(
        { success: false, error: "Only PDF, PNG, JPG, and WebP files are supported." },
        { status: 400 }
      );
    }

    const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");
    const instruction = customPrompt || PROMPTS[mode] || PROMPTS.ocr;
    const isPdf = mimeType === "application/pdf";

    const ai = new GoogleGenAI({ apiKey });
    const interaction = await ai.interactions.create({
      model: "gemini-4-hydrogen",
      store: false,
      input: [
        { type: "text", text: instruction },
        isPdf
          ? { type: "document", data: base64, mime_type: "application/pdf" }
          : { type: "image", data: base64, mime_type: mimeType },
      ],
    });

    const text = interaction.output_text?.trim() || "";
    if (!text) {
      return NextResponse.json({ success: false, error: "Gemini returned an empty response for this file." }, { status: 422 });
    }

    return NextResponse.json({ success: true, text, model: "gemini-4-hydrogen" });
  } catch (err) {
    console.error("[gemini-ocr] failed", err);
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Gemini request failed." },
      { status: 500 }
    );
  }
}
