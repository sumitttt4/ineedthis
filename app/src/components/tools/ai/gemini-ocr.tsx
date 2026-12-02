"use client";

import { useEffect, useRef, useState } from "react";
import Button from "@/components/_ui/button";
import { formatBytes } from "@/lib/utils";
import { useLanguage } from "@/components/i18n-provider";

type Mode = "ocr" | "tables" | "summarize";

const PROMPTS: Record<Mode, string> = {
  ocr: "Transcribe all text from this file accurately in reading order. Preserve headings, lists, and tables in clean Markdown. Output only the extracted content.",
  tables:
    "Extract all structured fields, line items, or tables from this document as valid JSON. If there are tables, return an array of objects; otherwise return a clean key-value JSON object. Output only JSON without markdown fences.",
  summarize:
    "Summarize this document clearly in Markdown with: 1) a 2-sentence overview, 2) key facts/numbers as bullet points, and 3) any action items or dates.",
};

const MAX_BYTES = 15 * 1024 * 1024;
const SESSION_KEY = "ineedthis_gemini_api_key";

function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function saveText(text: string, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

export default function GeminiOcr() {
  const { t } = useLanguage();
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<Mode>("ocr");
  const [prompt, setPrompt] = useState("");
  const [apiKey, setApiKey] = useState(() => {
    try {
      return typeof sessionStorage !== "undefined" ? (sessionStorage.getItem(SESSION_KEY) ?? "") : "";
    } catch {
      return "";
    }
  });
  const [serverConfigured, setServerConfigured] = useState<boolean | null>(null);
  const [state, setState] = useState<"idle" | "working" | "done" | "error">("idle");
  const [output, setOutput] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/gemini-ocr")
      .then((r) => r.json())
      .then((d) => setServerConfigured(Boolean(d?.serverConfigured)))
      .catch(() => setServerConfigured(false));
  }, []);

  const pick = (f: File | undefined) => {
    if (!f) return;
    if (f.size > MAX_BYTES) {
      setError(`"${f.name}" is ${formatBytes(f.size)}. Gemini OCR supports files up to 15 MB.`);
      return;
    }
    setFile(f);
    setOutput("");
    setError("");
    setState("idle");
  };

  const run = async () => {
    if (!file) return;
    setState("working");
    setError("");
    setOutput("");

    try {
      const trimmedKey = apiKey.trim();
      if (trimmedKey) {
        try {
          sessionStorage.setItem(SESSION_KEY, trimmedKey);
        } catch {
          /* ignore */
        }
      }

      // Use server route if configured and no user override key was provided
      if (serverConfigured && !trimmedKey) {
        const form = new FormData();
        form.append("file", file);
        form.append("mode", mode);
        if (prompt.trim()) form.append("prompt", prompt.trim());

        const res = await fetch("/api/gemini-ocr", { method: "POST", body: form });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || "Gemini OCR failed.");
        }
        setOutput(data.text);
        setState("done");
        return;
      }

      if (!trimmedKey) {
        throw new Error("Enter your Gemini API key from Google AI Studio to run this tool.");
      }

      const mimeType =
        file.type || (file.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "image/png");
      const base64 = toBase64(await file.arrayBuffer());
      const instruction = prompt.trim() || PROMPTS[mode];
      const isPdf = mimeType === "application/pdf";

      const { GoogleGenAI } = await import("@google/genai");
      const ai = new GoogleGenAI({ apiKey: trimmedKey });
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
      if (!text) throw new Error("Gemini returned an empty response for this file.");
      setOutput(text);
      setState("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to process file with Gemini.");
      setState("error");
    }
  };

  const base = file ? file.name.replace(/\.[^.]+$/, "") : "extracted";
  const field =
    "w-full rounded-lg border border-input bg-background px-3 py-2 text-[13px] text-foreground outline-none focus:ring-2 focus:ring-primary/40";

  return (
    <div className="flex flex-col gap-4">
      <div
        role="button"
        tabIndex={0}
        aria-label="Choose a PDF or image file"
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), inputRef.current?.click())}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          pick(e.dataTransfer.files?.[0]);
        }}
        className="flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border-2 border-dashed border-border bg-secondary/40 p-6 text-center outline-none transition-colors hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-primary/50"
      >
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf,image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
          className="hidden"
          onChange={(e) => pick(e.target.files?.[0])}
        />
        <p className="text-[14px] font-semibold">{file ? file.name : "Drop a scanned PDF or image, or click to choose"}</p>
        <p className="text-[12px] text-muted-foreground">
          {file ? formatBytes(file.size) : "PDF, PNG, JPG, WebP up to 15 MB · Powered by Gemini 4 Hydrogen"}
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-[12px] font-medium text-muted-foreground">What should Gemini extract?</span>
        <div role="radiogroup" aria-label="Extraction mode" className="flex flex-wrap gap-1.5">
          {([
            ["ocr", t("ocr.modeOcr")],
            ["tables", t("ocr.modeTables")],
            ["summarize", t("ocr.modeSummarize")],
          ] as const).map(([id, label]) => (
            <Button
              key={id}
              role="radio"
              aria-checked={mode === id}
              size="xs"
              variant={mode === id ? "primary" : "secondary"}
              disabled={state === "working"}
              onClick={() => setMode(id)}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>

      <label className="flex flex-col gap-1 text-[12px] font-medium text-muted-foreground">
        Custom instruction (optional)
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          disabled={state === "working"}
          placeholder="e.g. Extract invoice number, date, and total amount"
          className={`${field} h-9 py-0`}
        />
      </label>

      {serverConfigured === false && (
        <label className="flex flex-col gap-1 text-[12px] font-medium text-muted-foreground">
          <span>
            Gemini API key{" "}
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline underline-offset-2"
            >
              (get a free key in AI Studio)
            </a>
          </span>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            disabled={state === "working"}
            placeholder="AIza..."
            autoComplete="off"
            className={`${field} h-9 py-0 font-mono`}
          />
          <span className="text-[11px] font-normal">
            Kept only in this browser tab&apos;s sessionStorage and sent straight to Google&apos;s Gemini API (store: false).
          </span>
        </label>
      )}

      <Button variant="primary" onClick={run} disabled={!file || state === "working"}>
        {state === "working" ? t("ocr.working") : state === "done" ? t("common.runAgain") : t("ocr.run")}
      </Button>

      {error && (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-[13px] text-destructive">
          {error}
        </p>
      )}

      {output && (
        <div className="flex flex-col gap-3">
          <textarea
            readOnly
            value={output}
            rows={12}
            aria-label="Extracted output"
            className={`${field} font-mono text-[12.5px] leading-relaxed`}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={async () => {
                await navigator.clipboard?.writeText(output);
                setCopied(true);
                setTimeout(() => setCopied(false), 1200);
              }}
            >
              {copied ? "Copied" : "Copy"}
            </Button>
            <Button
              size="sm"
              variant="primary"
              onClick={() =>
                saveText(
                  output,
                  `${base}.${mode === "tables" ? "json" : "md"}`,
                  mode === "tables" ? "application/json;charset=utf-8" : "text/markdown;charset=utf-8"
                )
              }
            >
              Download .{mode === "tables" ? "json" : "md"}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => saveText(output, `${base}.txt`, "text/plain;charset=utf-8")}>
              Download .txt
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
