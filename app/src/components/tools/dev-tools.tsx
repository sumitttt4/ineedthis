"use client";

/**
 * More instant text and developer tools. Same rules as panel-tools.tsx: everything runs on
 * what you type, in this tab; nothing is sent anywhere.
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import Button from "@/components/_ui/button";

const field =
  "w-full rounded-lg border border-input bg-background px-3 py-2 text-[13px] text-foreground outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-primary/40";
const mono = `${field} font-mono text-[12.5px] leading-relaxed`;

function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button
      size="xs"
      variant="secondary"
      disabled={!text}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1200);
        } catch {
          /* clipboard blocked */
        }
      }}
    >
      {done ? "Copied" : label}
    </Button>
  );
}

function Field({ label, htmlFor, children, aside }: { label: string; htmlFor: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={htmlFor} className="text-[12px] font-medium text-muted-foreground">
          {label}
        </label>
        {aside}
      </div>
      {children}
    </div>
  );
}

function Toggle({ on, onChange, children }: { on: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <Button size="xs" variant={on ? "primary" : "secondary"} aria-pressed={on} onClick={() => onChange(!on)}>
      {children}
    </Button>
  );
}

/* ------------------------------------------------------------------ */
/* JWT decoder                                                         */
/* ------------------------------------------------------------------ */

function b64urlDecode(part: string): string {
  const b64 = part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=");
  const bin = atob(b64);
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

function JwtDecoder() {
  const [token, setToken] = useState("");
  /** When the token was pasted: "expired" is judged against this, not re-read every render. */
  const [checkedAt, setCheckedAt] = useState(0);
  const parsed = useMemo(() => {
    const t = token.trim().replace(/^Bearer\s+/i, "");
    if (!t) return null;
    const parts = t.split(".");
    if (parts.length < 2) return { error: "A JWT has three parts separated by dots: header.payload.signature." };
    try {
      const header = JSON.parse(b64urlDecode(parts[0]));
      const payload = JSON.parse(b64urlDecode(parts[1]));
      return { header, payload, signed: !!parts[2] };
    } catch {
      return { error: "That doesn't decode as a JWT. Check you copied the whole token." };
    }
  }, [token]);

  const claims =
    parsed && "payload" in parsed
      ? (["iat", "nbf", "exp"] as const)
          .filter((k) => typeof parsed.payload[k] === "number")
          .map((k) => {
            const d = new Date(parsed.payload[k] * 1000);
            const label = k === "iat" ? "Issued" : k === "nbf" ? "Valid from" : "Expires";
            const past = d.getTime() < checkedAt;
            return { k, label, text: d.toLocaleString(), note: k === "exp" ? (past ? "expired" : "still valid") : "" };
          })
      : [];

  return (
    <div className="flex flex-col gap-4">
      <Field label="JWT" htmlFor="jwt-in">
        <textarea id="jwt-in" rows={4} value={token} onChange={(e) => {
            setToken(e.target.value);
            setCheckedAt(Date.now());
          }} placeholder="eyJhbGciOi…" className={mono} spellCheck={false} />
      </Field>
      {parsed && "error" in parsed && <p role="alert" className="text-[12px] text-destructive">{parsed.error}</p>}
      {parsed && "payload" in parsed && (
        <>
          {claims.length > 0 && (
            <ul className="flex flex-wrap gap-2 text-[12px]">
              {claims.map((c) => (
                <li key={c.k} className="rounded-lg border border-border bg-background px-2.5 py-1">
                  <span className="text-muted-foreground">{c.label}: </span>
                  <span className="tabular-nums text-foreground">{c.text}</span>
                  {c.note && <span className={c.note === "expired" ? " text-destructive" : " text-success"}> · {c.note}</span>}
                </li>
              ))}
            </ul>
          )}
          <div className="grid gap-3 md:grid-cols-2">
            {(["header", "payload"] as const).map((k) => {
              const text = JSON.stringify(parsed[k], null, 2);
              return (
                <Field key={k} label={k === "header" ? "Header" : "Payload"} htmlFor={`jwt-${k}`} aside={<CopyButton text={text} />}>
                  <textarea id={`jwt-${k}`} readOnly rows={10} value={text} className={mono} />
                </Field>
              );
            })}
          </div>
          <p className="text-[12px] text-muted-foreground">
            Decoding only. The signature is not verified, so don&apos;t trust a token&apos;s claims because they decode.
          </p>
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Regex tester                                                        */
/* ------------------------------------------------------------------ */

function RegexTester() {
  const [pattern, setPattern] = useState("(\\w+)@(\\w+)\\.com");
  const [flags, setFlags] = useState("g");
  const [text, setText] = useState("Write to ana@example.com or raj@mail.com.");
  type Match = { index: number; value: string; groups: string[] };
  const result = useMemo<{ matches: Match[] } | { error: string } | null>(() => {
    if (!pattern) return null;
    try {
      const re = new RegExp(pattern, flags.includes("g") ? flags : `${flags}g`);
      const matches: Match[] = [];
      for (const m of text.matchAll(re)) {
        matches.push({ index: m.index ?? 0, value: m[0], groups: m.slice(1).map((g) => g ?? "") });
        if (matches.length >= 500 || m[0] === "") break;
      }
      return { matches };
    } catch (e) {
      return { error: e instanceof Error ? e.message : "Invalid pattern" };
    }
  }, [pattern, flags, text]);

  const highlighted = useMemo(() => {
    if (!result || "error" in result || !result.matches.length) return null;
    const out: ReactNode[] = [];
    let last = 0;
    result.matches.forEach((m, i) => {
      if (!m.value) return;
      out.push(text.slice(last, m.index));
      out.push(
        <mark key={i} className="rounded bg-primary/20 px-0.5 text-foreground">
          {m.value}
        </mark>
      );
      last = m.index + m.value.length;
    });
    out.push(text.slice(last));
    return out;
  }, [result, text]);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <Field label="Pattern" htmlFor="re-pattern">
          <input id="re-pattern" value={pattern} onChange={(e) => setPattern(e.target.value)} className={mono} spellCheck={false} />
        </Field>
        <div className="flex flex-col gap-1.5">
          <span className="text-[12px] font-medium text-muted-foreground">Flags</span>
          <div className="flex gap-1">
            {(["g", "i", "m", "s", "u"] as const).map((f) => (
              <Toggle key={f} on={flags.includes(f)} onChange={(on) => setFlags(on ? flags + f : flags.replace(f, ""))}>
                {f}
              </Toggle>
            ))}
          </div>
        </div>
      </div>
      <Field label="Test text" htmlFor="re-text">
        <textarea id="re-text" rows={5} value={text} onChange={(e) => setText(e.target.value)} className={mono} spellCheck={false} />
      </Field>
      {result && "error" in result && <p role="alert" className="text-[12px] text-destructive">{result.error}</p>}
      {result && "matches" in result && (
        <section aria-live="polite" className="flex flex-col gap-2">
          <p className="text-[12px] text-muted-foreground tabular-nums">
            {result.matches.length} {result.matches.length === 1 ? "match" : "matches"}
          </p>
          {highlighted && (
            <p className="whitespace-pre-wrap break-words rounded-lg border border-border bg-background px-3 py-2 font-mono text-[12.5px]">{highlighted}</p>
          )}
          {result.matches.some((m) => m.groups.length) && (
            <ol className="flex flex-col gap-1 text-[12px]">
              {result.matches.slice(0, 50).map((m, i) => (
                <li key={i} className="font-mono">
                  <span className="text-muted-foreground">#{i + 1}</span> {m.groups.map((g, j) => `$${j + 1}=${JSON.stringify(g)}`).join("  ")}
                </li>
              ))}
            </ol>
          )}
        </section>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Hash generator (text)                                               */
/* ------------------------------------------------------------------ */

function HashGenerator() {
  const [text, setText] = useState("");
  const [hashes, setHashes] = useState<Array<[string, string]>>([]);
  useEffect(() => {
    let live = true;
    (async () => {
      const bytes = new TextEncoder().encode(text);
      const hex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
      const { md5 } = await import("@/engines/data/md5");
      const out: Array<[string, string]> = [["MD5", md5(bytes)]];
      for (const algo of ["SHA-1", "SHA-256", "SHA-384", "SHA-512"]) out.push([algo, hex(await crypto.subtle.digest(algo, bytes))]);
      if (live) setHashes(out);
    })();
    return () => {
      live = false;
    };
  }, [text]);
  return (
    <div className="flex flex-col gap-4">
      <Field label="Text (UTF-8)" htmlFor="hash-in">
        <textarea id="hash-in" rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="Type or paste text" className={mono} />
      </Field>
      <ul className="flex flex-col gap-2">
        {hashes.map(([algo, h]) => (
          <li key={algo} className="flex items-center gap-2">
            <span className="w-16 shrink-0 text-[12px] font-medium text-muted-foreground">{algo}</span>
            <code className="min-w-0 flex-1 break-all rounded-lg border border-border bg-background px-2.5 py-1.5 font-mono text-[12px]">{h}</code>
            <CopyButton text={h} />
          </li>
        ))}
      </ul>
      <p className="text-[12px] text-muted-foreground">For a file&apos;s checksum, use the Checksum Calculator. MD5 and SHA-1 are fine for integrity checks but not for security.</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Lorem ipsum                                                         */
/* ------------------------------------------------------------------ */

const LOREM =
  "lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua ut enim ad minim veniam quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt in culpa qui officia deserunt mollit anim id est laborum".split(
    " "
  );

function lorem(unit: "paragraphs" | "sentences" | "words", n: number, classic: boolean, seed: number): string {
  let s = seed;
  const rand = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const pick = () => LOREM[Math.floor(rand() * LOREM.length)];
  const sentence = (first: boolean) => {
    const len = 8 + Math.floor(rand() * 9);
    const words = first && classic ? LOREM.slice(0, Math.min(len, 8)).concat(Array.from({ length: Math.max(0, len - 8) }, pick)) : Array.from({ length: len }, pick);
    const text = words.join(" ");
    return text[0].toUpperCase() + text.slice(1) + ".";
  };
  if (unit === "words") {
    const words = Array.from({ length: n }, (_, i) => (classic && i < LOREM.length ? LOREM[i] : pick()));
    return words.join(" ");
  }
  if (unit === "sentences") return Array.from({ length: n }, (_, i) => sentence(i === 0)).join(" ");
  return Array.from({ length: n }, (_, p) => Array.from({ length: 4 + Math.floor(rand() * 3) }, (_, i) => sentence(p === 0 && i === 0)).join(" ")).join("\n\n");
}

function LoremIpsum() {
  const [unit, setUnit] = useState<"paragraphs" | "sentences" | "words">("paragraphs");
  const [n, setN] = useState(3);
  const [classic, setClassic] = useState(true);
  const [seed, setSeed] = useState(7);
  const text = useMemo(() => lorem(unit, n, classic, seed), [unit, n, classic, seed]);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="number"
          aria-label="How many"
          min={1}
          max={unit === "words" ? 2000 : 100}
          value={n}
          onChange={(e) => setN(Math.min(unit === "words" ? 2000 : 100, Math.max(1, Number(e.target.value) || 1)))}
          className="h-7 w-20 rounded-md border border-input bg-background px-2 text-[12px] tabular-nums"
        />
        {(["paragraphs", "sentences", "words"] as const).map((u) => (
          <Toggle key={u} on={unit === u} onChange={() => setUnit(u)}>
            {u}
          </Toggle>
        ))}
        <Toggle on={classic} onChange={setClassic}>Start with “Lorem ipsum”</Toggle>
        <Button size="xs" onClick={() => setSeed((x) => x + 1)}>
          Shuffle
        </Button>
        <span className="ml-auto">
          <CopyButton text={text} />
        </span>
      </div>
      <textarea readOnly rows={10} value={text} aria-label="Generated text" className={field} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Slug generator                                                      */
/* ------------------------------------------------------------------ */

export function slugify(input: string, sep: "-" | "_", lower: boolean, maxLen: number): string {
  let s = input.normalize("NFKD").replace(/\p{M}+/gu, "").replace(/&/g, " and ").replace(/['’]/g, "");
  if (lower) s = s.toLowerCase();
  s = s.replace(/[^A-Za-z0-9]+/g, sep).replace(new RegExp(`^\\${sep}+|\\${sep}+$`, "g"), "");
  if (maxLen > 0 && s.length > maxLen) s = s.slice(0, maxLen).replace(new RegExp(`\\${sep}[^\\${sep}]*$`), "") || s.slice(0, maxLen);
  return s;
}

function SlugGenerator() {
  const [text, setText] = useState("10 Tips for Café Owners: What’s Working in 2026!");
  const [sep, setSep] = useState<"-" | "_">("-");
  const [lower, setLower] = useState(true);
  const [max, setMax] = useState(60);
  const lines = text.split("\n");
  const out = lines.map((l) => slugify(l, sep, lower, max)).join("\n");
  return (
    <div className="flex flex-col gap-4">
      <Field label="Titles (one per line)" htmlFor="slug-in">
        <textarea id="slug-in" rows={4} value={text} onChange={(e) => setText(e.target.value)} className={field} />
      </Field>
      <div className="flex flex-wrap items-center gap-2">
        <Toggle on={sep === "-"} onChange={() => setSep("-")}>hyphen-case</Toggle>
        <Toggle on={sep === "_"} onChange={() => setSep("_")}>snake_case</Toggle>
        <Toggle on={lower} onChange={setLower}>lowercase</Toggle>
        <label className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
          Max length
          <input type="number" min={0} max={200} value={max} onChange={(e) => setMax(Math.max(0, Number(e.target.value) || 0))} className="h-7 w-16 rounded-md border border-input bg-background px-2 text-[12px] tabular-nums" />
        </label>
      </div>
      <Field label="Slugs" htmlFor="slug-out" aside={<CopyButton text={out} />}>
        <textarea id="slug-out" readOnly rows={Math.min(8, Math.max(2, lines.length))} value={out} className={mono} />
      </Field>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Text cleaner (lines)                                                */
/* ------------------------------------------------------------------ */

function TextCleaner() {
  const [text, setText] = useState("banana\napple\n\n  cherry  \napple\nBanana");
  const [o, setO] = useState({ trim: true, empty: true, dedupe: true, ignoreCase: false, sort: "none" as "none" | "az" | "za" | "reverse", spaces: true });
  const out = useMemo(() => {
    let lines = text.split(/\r?\n/);
    if (o.spaces) lines = lines.map((l) => l.replace(/[ \t]{2,}/g, " "));
    if (o.trim) lines = lines.map((l) => l.trim());
    if (o.empty) lines = lines.filter((l) => l.trim() !== "");
    if (o.dedupe) {
      const seen = new Set<string>();
      lines = lines.filter((l) => {
        const k = o.ignoreCase ? l.toLowerCase() : l;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
    }
    const coll = new Intl.Collator(undefined, { sensitivity: o.ignoreCase ? "base" : "variant", numeric: true });
    if (o.sort === "az") lines = [...lines].sort(coll.compare);
    if (o.sort === "za") lines = [...lines].sort((a, b) => coll.compare(b, a));
    if (o.sort === "reverse") lines = [...lines].reverse();
    return lines.join("\n");
  }, [text, o]);
  const before = text.split(/\r?\n/).length;
  const after = out ? out.split("\n").length : 0;
  const set = (patch: Partial<typeof o>) => setO({ ...o, ...patch });
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-1.5">
        <Toggle on={o.trim} onChange={(v) => set({ trim: v })}>Trim lines</Toggle>
        <Toggle on={o.spaces} onChange={(v) => set({ spaces: v })}>Collapse spaces</Toggle>
        <Toggle on={o.empty} onChange={(v) => set({ empty: v })}>Remove empty lines</Toggle>
        <Toggle on={o.dedupe} onChange={(v) => set({ dedupe: v })}>Remove duplicates</Toggle>
        <Toggle on={o.ignoreCase} onChange={(v) => set({ ignoreCase: v })}>Ignore case</Toggle>
        {([["none", "Keep order"], ["az", "Sort A→Z"], ["za", "Sort Z→A"], ["reverse", "Reverse"]] as const).map(([k, l]) => (
          <Toggle key={k} on={o.sort === k} onChange={() => set({ sort: k })}>{l}</Toggle>
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Input" htmlFor="clean-in">
          <textarea id="clean-in" rows={10} value={text} onChange={(e) => setText(e.target.value)} className={mono} />
        </Field>
        <Field label={`Result · ${before} → ${after} lines`} htmlFor="clean-out" aside={<CopyButton text={out} />}>
          <textarea id="clean-out" readOnly rows={10} value={out} className={mono} />
        </Field>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Contrast checker                                                    */
/* ------------------------------------------------------------------ */

function parseHex(v: string): [number, number, number] | null {
  const m = v.trim().replace(/^#/, "");
  const full = m.length === 3 ? m.split("").map((c) => c + c).join("") : m;
  if (!/^[0-9a-f]{6}$/i.test(full)) return null;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as [number, number, number];
}

export function contrastRatio(a: [number, number, number], b: [number, number, number]): number {
  const lum = (rgb: [number, number, number]) => {
    const [r, g, bl] = rgb.map((c) => {
      const s = c / 255;
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function ContrastChecker() {
  const [fg, setFg] = useState("#1f2937");
  const [bg, setBg] = useState("#ffffff");
  const f = parseHex(fg);
  const b = parseHex(bg);
  const ratio = f && b ? contrastRatio(f, b) : null;
  const checks = ratio
    ? [
        ["Normal text, AA", 4.5],
        ["Normal text, AAA", 7],
        ["Large text (24px, or 18.7px bold), AA", 3],
        ["Large text, AAA", 4.5],
        ["UI components and icons, AA", 3],
      ].map(([label, min]) => ({ label: label as string, pass: ratio >= (min as number), min: min as number }))
    : [];
  const swatch = (label: string, value: string, set: (v: string) => void, id: string) => (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[12px] font-medium text-muted-foreground">{label}</label>
      <div className="flex items-center gap-2">
        <input type="color" aria-label={`${label} picker`} value={parseHex(value) ? `#${value.replace(/^#/, "").length === 3 ? value.replace(/^#/, "").split("").map((c) => c + c).join("") : value.replace(/^#/, "")}` : "#000000"} onChange={(e) => set(e.target.value)} className="size-9 cursor-pointer rounded-md border border-input bg-background p-0.5" />
        <input id={id} value={value} onChange={(e) => set(e.target.value)} className={`${mono} w-32`} spellCheck={false} aria-invalid={parseHex(value) ? undefined : true} />
      </div>
    </div>
  );
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-4">
        {swatch("Text colour", fg, setFg, "cc-fg")}
        {swatch("Background", bg, setBg, "cc-bg")}
        <Button size="sm" variant="secondary" onClick={() => { setFg(bg); setBg(fg); }}>Swap</Button>
      </div>
      {f && b ? (
        <>
          <div className="rounded-xl border border-border p-5" style={{ color: fg, background: bg }}>
            <p className="text-[24px] font-semibold leading-tight">Large heading text</p>
            <p className="mt-1 text-[14px]">Body text at 14 pixels. The quick brown fox jumps over the lazy dog.</p>
          </div>
          <p className="text-[28px] font-semibold tabular-nums" aria-live="polite">
            {ratio!.toFixed(2)}:1
          </p>
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {checks.map((c) => (
              <li key={c.label} className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-1.5 text-[12px]">
                <span className="text-foreground">{c.label} <span className="text-muted-foreground">({c.min}:1)</span></span>
                <span className={`font-semibold ${c.pass ? "text-success" : "text-destructive"}`}>{c.pass ? "Pass" : "Fail"}</span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p role="alert" className="text-[12px] text-destructive">Use hex colours like #1f2937 or #fff.</p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Markdown to HTML                                                    */
/* ------------------------------------------------------------------ */

/** Removes scripts, frames, event handlers and javascript: links from rendered Markdown. */
function sanitize(html: string): string {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
  doc.querySelectorAll("script,style,iframe,object,embed,link,meta,form,base").forEach((el) => el.remove());
  doc.querySelectorAll("*").forEach((el) => {
    for (const attr of [...el.attributes]) {
      const name = attr.name.toLowerCase();
      if (name.startsWith("on") || ((name === "href" || name === "src" || name === "xlink:href") && /^\s*(javascript|vbscript|data:text\/html)/i.test(attr.value))) {
        el.removeAttribute(attr.name);
      }
    }
  });
  return doc.body.firstElementChild?.innerHTML ?? "";
}

function MarkdownToHtml() {
  const [md, setMd] = useState("# Release notes\n\n- **Faster** exports\n- Fixed a crash on *large* files\n\n| Plan | Price |\n| --- | --- |\n| Free | ₹0 |\n\n[Docs](https://example.com)");
  const [html, setHtml] = useState("");
  const [view, setView] = useState<"preview" | "html">("preview");
  useEffect(() => {
    let live = true;
    import("marked").then(async ({ marked }) => {
      const out = sanitize(await marked.parse(md, { gfm: true }));
      if (live) setHtml(out);
    });
    return () => {
      live = false;
    };
  }, [md]);
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <Field label="Markdown" htmlFor="md-in">
        <textarea id="md-in" rows={16} value={md} onChange={(e) => setMd(e.target.value)} className={mono} />
      </Field>
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex items-center gap-1.5">
          <Toggle on={view === "preview"} onChange={() => setView("preview")}>Preview</Toggle>
          <Toggle on={view === "html"} onChange={() => setView("html")}>HTML</Toggle>
          <span className="ml-auto">
            <CopyButton text={html} label="Copy HTML" />
          </span>
        </div>
        {view === "preview" ? (
          <div
            className="legal-prose min-h-[22rem] overflow-auto rounded-lg border border-border bg-background px-4 py-2 text-[14px]"
            // Sanitized above: no scripts, handlers or javascript: links.
            dangerouslySetInnerHTML={{ __html: html }}
          />
        ) : (
          <textarea readOnly rows={16} value={html} aria-label="HTML output" className={mono} />
        )}
      </div>
    </div>
  );
}

export const DEV_PANEL_TOOLS = {
  "jwt-decoder": JwtDecoder,
  "regex-tester": RegexTester,
  "hash-generator": HashGenerator,
  "lorem-ipsum": LoremIpsum,
  "slug-generator": SlugGenerator,
  "text-cleaner": TextCleaner,
  "contrast-checker": ContrastChecker,
  "markdown-to-html": MarkdownToHtml,
};
