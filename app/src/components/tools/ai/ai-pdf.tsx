"use client";

/**
 * AI PDF helper: summarize a PDF, translate it, or ask questions about it.
 * Uses Gemini, either through the site's server key (when one is set) or with the visitor's own
 * free key, sent straight from their browser to Google. This is the one kind of tool that sends
 * the file off the device, and the page says so.
 */

import { useEffect, useRef, useState } from "react";
import Button from "@/components/_ui/button";
import { formatBytes } from "@/lib/utils";
import { useLanguage } from "@/components/i18n-provider";
import { CopyButton, ErrorBanner, Field, Segmented, downloadText, fieldCls } from "../panel-shared";

const MAX_BYTES = 15 * 1024 * 1024;
const SESSION_KEY = "ineedthis_gemini_api_key";
const MODEL = "gemini-4-hydrogen";

const LANGUAGES = [
  "English", "Hindi", "Spanish", "Chinese", "Arabic", "Portuguese", "French", "German", "Japanese", "Russian",
  "Korean", "Indonesian", "Bengali", "Tamil", "Telugu", "Marathi", "Gujarati", "Urdu", "Punjabi", "Kannada",
  "Malayalam", "Italian", "Turkish", "Vietnamese", "Thai", "Dutch", "Polish",
];
const LOCALE_LANGUAGE: Record<string, string> = {
  en: "English", hi: "Hindi", es: "Spanish", zh: "Chinese", ar: "Arabic", pt: "Portuguese", fr: "French",
  de: "German", ja: "Japanese", ru: "Russian", ko: "Korean", id: "Indonesian",
};

type Mode = "summary" | "translate" | "ask";
interface Turn {
  q: string;
  a: string;
}

function buildPrompt(mode: Mode, lang: string, question: string, history: Turn[]): string {
  if (mode === "summary") {
    return `Summarize this document in ${lang}, in simple everyday words that anyone can follow. Use this layout:
1. What it is: one or two sentences.
2. Key points: short bullet points, including any important numbers, amounts and names.
3. Dates and things to do: deadlines, payments due, or actions the reader must take. Say "None" if there are none.
Use plain text with simple "-" bullets. Don't invent anything that isn't in the document.`;
  }
  if (mode === "translate") {
    return `Translate the full text of this document into ${lang}. Keep the same order, headings, lists and tables (use plain text or simple Markdown tables). Translate everything; don't summarize or skip parts. Output only the translation.`;
  }
  const past = history
    .slice(-4)
    .map((t) => `Q: ${t.q}\nA: ${t.a.slice(0, 800)}`)
    .join("\n\n");
  return `Answer the question using only this document. Reply in ${lang}, in clear simple words. If the document doesn't contain the answer, say so plainly. When useful, mention the page or section the answer comes from.
${past ? `\nEarlier in this conversation:\n${past}\n` : ""}
Question: ${question}`;
}

function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

export default function AiPdf({ initialFiles }: { initialFiles?: File[] }) {
  const { locale } = useLanguage();
  const [file, setFile] = useState<File | null>(initialFiles?.[0] ?? null);
  const [mode, setMode] = useState<Mode>("summary");
  const [lang, setLang] = useState(LOCALE_LANGUAGE[locale] ?? "English");
  const [question, setQuestion] = useState("");
  const [history, setHistory] = useState<Turn[]>([]);
  const [output, setOutput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [serverConfigured, setServerConfigured] = useState<boolean | null>(null);
  const [apiKey, setApiKey] = useState(() => {
    try {
      return sessionStorage.getItem(SESSION_KEY) ?? "";
    } catch {
      return "";
    }
  });
  const inputRef = useRef<HTMLInputElement>(null);
  const threadEnd = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/gemini-ocr")
      .then((r) => r.json())
      .then((d) => setServerConfigured(Boolean(d?.serverConfigured)))
      .catch(() => setServerConfigured(false));
  }, []);

  useEffect(() => {
    threadEnd.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [history.length]);

  const pick = (f: File | undefined) => {
    if (!f) return;
    if (f.size > MAX_BYTES) {
      setError(`"${f.name}" is ${formatBytes(f.size)}. Files up to 15 MB work here.`);
      return;
    }
    setFile(f);
    setOutput("");
    setHistory([]);
    setError("");
  };

  const ask = async (prompt: string): Promise<string> => {
    if (!file) throw new Error("Choose a PDF first.");
    const key = apiKey.trim();
    if (key) {
      try {
        sessionStorage.setItem(SESSION_KEY, key);
      } catch {
        /* private mode */
      }
    }
    if (serverConfigured && !key) {
      const form = new FormData();
      form.append("file", file);
      form.append("prompt", prompt);
      const res = await fetch("/api/gemini-ocr", { method: "POST", body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || "The AI couldn't read this file.");
      return String(data.text);
    }
    if (!key) throw new Error("Paste your free Gemini key below first.");
    const mime = file.type || (file.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "image/png");
    const { GoogleGenAI } = await import("@google/genai");
    const ai = new GoogleGenAI({ apiKey: key });
    const res = await ai.interactions.create({
      model: MODEL,
      store: false,
      input: [
        { type: "text", text: prompt },
        mime === "application/pdf"
          ? { type: "document", data: toBase64(await file.arrayBuffer()), mime_type: "application/pdf" }
          : { type: "image", data: toBase64(await file.arrayBuffer()), mime_type: mime },
      ],
    });
    const text = res.output_text?.trim();
    if (!text) throw new Error("The AI sent back an empty answer. Try again.");
    return text;
  };

  const run = async () => {
    if (!file || busy) return;
    if (mode === "ask" && !question.trim()) return;
    setBusy(true);
    setError("");
    try {
      if (mode === "ask") {
        const q = question.trim();
        const a = await ask(buildPrompt("ask", lang, q, history));
        setHistory((h) => [...h, { q, a }]);
        setQuestion("");
      } else {
        setOutput("");
        setOutput(await ask(buildPrompt(mode, lang, "", [])));
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Something went wrong.";
      setError(/API key not valid|API_KEY_INVALID/i.test(msg) ? "That Gemini key doesn't work. Check it and paste it again." : msg);
    } finally {
      setBusy(false);
    }
  };

  const base = file ? file.name.replace(/\.[^.]+$/, "") : "document";
  const needsKey = serverConfigured === false;

  return (
    <div className="flex flex-col gap-4">
      <div
        role="button"
        tabIndex={0}
        aria-label="Choose a PDF"
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), inputRef.current?.click())}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          pick(e.dataTransfer.files?.[0]);
        }}
        className="flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed border-border bg-secondary/40 p-6 text-center outline-none transition-colors hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-primary/50"
      >
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf,image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => {
            pick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <p className="text-[14px] font-semibold text-foreground">{file ? file.name : "Choose a PDF (or a photo of a document)"}</p>
        <p className="text-[12px] text-muted-foreground">{file ? formatBytes(file.size) : "Up to 15 MB"}</p>
      </div>

      <Segmented
        label="What do you want to do?"
        value={mode}
        onChange={(m) => {
          setMode(m);
          setError("");
        }}
        options={[
          { value: "summary", label: "Summarize it" },
          { value: "translate", label: "Translate it" },
          { value: "ask", label: "Ask questions" },
        ]}
      />

      <Field label={mode === "translate" ? "Translate into" : "Answer in"} htmlFor="ai-lang">
        <select id="ai-lang" value={lang} onChange={(e) => setLang(e.target.value)} className={`${fieldCls} h-9 w-56 py-0`}>
          {LANGUAGES.map((l) => (
            <option key={l} value={l}>{l}</option>
          ))}
        </select>
      </Field>

      {needsKey && (
        <Field label="Your free Gemini key" htmlFor="ai-key" aside={<a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer" className="text-[12px] text-primary underline underline-offset-2">Get one free</a>}>
          <input
            id="ai-key"
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="AIza…"
            autoComplete="off"
            className={`${fieldCls} h-9 py-0 font-mono`}
          />
          <span className="text-[11.5px] text-muted-foreground">Kept in this tab only and sent straight to Google, never to us.</span>
        </Field>
      )}

      {mode === "ask" && history.length > 0 && (
        <div className="flex max-h-[380px] flex-col gap-3 overflow-auto rounded-xl border border-border bg-background p-3">
          {history.map((t, i) => (
            <div key={i} className="flex flex-col gap-1.5">
              <p className="self-end rounded-xl rounded-br-sm bg-primary px-3 py-2 text-[13px] text-primary-foreground">{t.q}</p>
              <div className="self-start rounded-xl rounded-bl-sm bg-secondary px-3 py-2 text-[13px] leading-relaxed whitespace-pre-wrap text-foreground">
                {t.a}
              </div>
            </div>
          ))}
          <div ref={threadEnd} />
        </div>
      )}

      {mode === "ask" ? (
        <div className="flex gap-2">
          <input
            aria-label="Your question"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && void run()}
            placeholder={history.length ? "Ask a follow-up…" : "e.g. When is the payment due?"}
            disabled={busy}
            className={`${fieldCls} h-9 py-0`}
          />
          <Button variant="primary" size="md" onClick={() => void run()} disabled={busy || !file || !question.trim()}>
            {busy ? "Thinking…" : "Ask"}
          </Button>
        </div>
      ) : (
        <Button variant="primary" onClick={() => void run()} disabled={busy || !file}>
          {busy ? (mode === "summary" ? "Reading your PDF…" : "Translating…") : mode === "summary" ? "Summarize" : `Translate into ${lang}`}
        </Button>
      )}

      <ErrorBanner message={error} />

      {mode !== "ask" && output && (
        <div className="flex flex-col gap-2">
          <div className="max-h-[420px] overflow-auto rounded-xl border border-border bg-background p-4 text-[13.5px] leading-relaxed whitespace-pre-wrap text-foreground">
            {output}
          </div>
          <div className="flex flex-wrap gap-2">
            <CopyButton text={output} />
            <Button size="xs" variant="secondary" onClick={() => downloadText(output, `${base}-${mode === "summary" ? "summary" : lang.toLowerCase()}.txt`)}>
              Download .txt
            </Button>
          </div>
        </div>
      )}

      <p className="text-[11.5px] text-muted-foreground">
        Unlike our other tools, this one sends your file to Google&apos;s Gemini AI so it can read it. AI can make mistakes, so check important details.
      </p>
    </div>
  );
}
