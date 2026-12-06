"use client";

import { useMemo, useState } from "react";
import Button from "@/components/_ui/button";
import { CopyButton, ErrorBanner, Field, Segmented, downloadText, fieldCls, monoCls } from "./panel-shared";

/* ------------------------------------------------------------------ */
/* 1. Cron Expression Parser & Next Runs                               */
/* ------------------------------------------------------------------ */

function parseCronField(field: string, min: number, max: number): Set<number> | null {
  const set = new Set<number>();
  for (const part of field.split(",")) {
    const [rangeStr, stepStr] = part.trim().split("/");
    const step = stepStr ? Number(stepStr) : 1;
    if (!Number.isInteger(step) || step <= 0) return null;
    let start = min, end = max;
    if (rangeStr === "*") {
      start = min;
      end = max;
    } else if (rangeStr.includes("-")) {
      const [a, b] = rangeStr.split("-").map(Number);
      if (!Number.isInteger(a) || !Number.isInteger(b) || a < min || b > max || a > b) return null;
      start = a;
      end = b;
    } else {
      const n = Number(rangeStr);
      if (!Number.isInteger(n) || n < min || n > max) return null;
      start = n;
      end = stepStr ? max : n;
    }
    for (let v = start; v <= end; v += step) set.add(v);
  }
  return set;
}

function nextCronRuns(expr: string, count = 8): { runs: Date[]; summary: string; error?: string } {
  const parts = expr.trim().split(/\s+/);
  if (parts.length !== 5) return { runs: [], summary: "", error: "Cron requires 5 fields: minute hour day-of-month month day-of-week." };
  const [minF, hrF, domF, monF, dowF] = parts;
  const mins = parseCronField(minF, 0, 59);
  const hrs = parseCronField(hrF, 0, 23);
  const doms = parseCronField(domF, 1, 31);
  const mons = parseCronField(monF, 1, 12);
  const dows = parseCronField(dowF.replace(/\b7\b/g, "0"), 0, 6);
  if (!mins || !hrs || !doms || !mons || !dows) return { runs: [], summary: "", error: "One or more cron fields have an invalid range or step." };

  const runs: Date[] = [];
  const d = new Date();
  d.setSeconds(0, 0);
  d.setMinutes(d.getMinutes() + 1);
  const maxIter = 525960; // 1 year of minutes
  for (let i = 0; i < maxIter && runs.length < count; i++) {
    if (mons.has(d.getMonth() + 1) && doms.has(d.getDate()) && dows.has(d.getDay()) && hrs.has(d.getHours()) && mins.has(d.getMinutes())) {
      runs.push(new Date(d));
    }
    d.setMinutes(d.getMinutes() + 1);
  }
  const summary = `Minute [${minF}] · Hour [${hrF}] · Day [${domF}] · Month [${monF}] · Weekday [${dowF}]`;
  return { runs, summary };
}

function CronExplainer() {
  const [expr, setExpr] = useState("*/15 9-17 * * 1-5");
  const parsed = useMemo(() => nextCronRuns(expr), [expr]);

  const presets = [
    ["Every 5 min", "*/5 * * * *"],
    ["Every hour", "0 * * * *"],
    ["Daily 9:00 AM", "0 9 * * *"],
    ["Weekdays 9–5 (15m)", "*/15 9-17 * * 1-5"],
    ["Monday 8:00 AM", "0 8 * * 1"],
    ["1st of month", "0 0 1 * *"],
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-1.5">
        {presets.map(([lbl, val]) => (
          <Button key={val} size="xs" variant={expr === val ? "primary" : "secondary"} onClick={() => setExpr(val)}>
            {lbl}
          </Button>
        ))}
      </div>
      <Field label="5-field cron expression (min hour dom mon dow)" aside={<CopyButton text={expr} />}>
        <input value={expr} onChange={(e) => setExpr(e.target.value)} className={`${monoCls} text-[16px] font-semibold`} />
      </Field>
      {parsed.error ? (
        <ErrorBanner message={parsed.error} />
      ) : (
        <>
          <p className="rounded-lg border border-border bg-secondary/40 px-3 py-2 text-[12.5px] font-medium text-foreground">{parsed.summary}</p>
          <div className="flex flex-col gap-1.5">
            <span className="text-[12px] font-medium text-muted-foreground">Next {parsed.runs.length} scheduled runs (local time)</span>
            <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-background text-[12.5px]">
              {parsed.runs.map((r, i) => (
                <li key={i} className="flex items-center justify-between px-3 py-1.5 font-mono">
                  <span className="text-muted-foreground">#{i + 1}</span>
                  <span>{r.toLocaleString(undefined, { weekday: "short", year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. SQL Formatter & Minifier                                         */
/* ------------------------------------------------------------------ */

const SQL_CLAUSES = [
  "SELECT", "FROM", "WHERE", "INNER JOIN", "LEFT JOIN", "RIGHT JOIN", "FULL OUTER JOIN", "JOIN",
  "ON", "GROUP BY", "HAVING", "ORDER BY", "LIMIT", "OFFSET", "UNION ALL", "UNION", "INSERT INTO",
  "VALUES", "UPDATE", "SET", "DELETE FROM", "WITH",
];

function formatSql(sql: string, minify: boolean): string {
  const clean = sql.replace(/\s+/g, " ").trim();
  if (!clean) return "";
  if (minify) return clean;
  let out = clean;
  for (const kw of SQL_CLAUSES) {
    const re = new RegExp(`\\b${kw.replace(/ /g, "\\s+")}\\b`, "gi");
    out = out.replace(re, `\n${kw}`);
  }
  out = out.replace(/\b(AND|OR)\b/gi, (m) => `\n  ${m.toUpperCase()}`);
  out = out.replace(/,\s*/g, ",\n  ");
  return out.replace(/^\n+/, "").trim();
}

function SqlFormatter() {
  const [sql, setSql] = useState(
    "select u.id, u.email, count(o.id) as orders from users u left join orders o on o.user_id = u.id where u.active = true and o.total > 50 group by u.id, u.email order by orders desc limit 25;"
  );
  const [mode, setMode] = useState<"pretty" | "minify">("pretty");
  const out = useMemo(() => formatSql(sql, mode === "minify"), [sql, mode]);

  return (
    <div className="flex flex-col gap-3">
      <Segmented
        label="SQL mode"
        value={mode}
        onChange={setMode}
        options={[
          { value: "pretty", label: "Beautify SQL" },
          { value: "minify", label: "Minify SQL" },
        ]}
      />
      <Field label="Input SQL">
        <textarea rows={6} value={sql} onChange={(e) => setSql(e.target.value)} spellCheck={false} className={monoCls} />
      </Field>
      <Field label="Formatted SQL" aside={<CopyButton text={out} />}>
        <textarea rows={9} readOnly value={out} spellCheck={false} className={monoCls} />
      </Field>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3. YAML <-> JSON Converter (pure TypeScript)                        */
/* ------------------------------------------------------------------ */

function parseYamlScalar(raw: string): unknown {
  const s = raw.trim();
  if (s === "" || s === "null" || s === "~") return null;
  if (s === "true") return true;
  if (s === "false") return false;
  if (/^-?\d+(?:\.\d+)?$/.test(s)) return Number(s);
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) return s.slice(1, -1);
  if ((s.startsWith("[") && s.endsWith("]")) || (s.startsWith("{") && s.endsWith("}"))) {
    try {
      return JSON.parse(s);
    } catch {
      return s;
    }
  }
  return s;
}

function simpleYamlParse(text: string): unknown {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+#.*$/, ""))
    .filter((l) => l.trim() !== "" && !l.trim().startsWith("#"));
  let idx = 0;

  const indentOf = (line: string) => line.length - line.trimStart().length;

  const parseBlock = (minIndent: number): unknown => {
    if (idx >= lines.length) return null;
    const isArray = lines[idx].trimStart().startsWith("- ");
    if (isArray) {
      const arr: unknown[] = [];
      while (idx < lines.length && indentOf(lines[idx]) >= minIndent && lines[idx].trimStart().startsWith("- ")) {
        const curIndent = indentOf(lines[idx]);
        const rest = lines[idx].trimStart().slice(2).trim();
        idx++;
        if (!rest) {
          arr.push(parseBlock(curIndent + 1));
        } else if (rest.includes(": ") || rest.endsWith(":")) {
          const obj: Record<string, unknown> = {};
          const colon = rest.indexOf(":");
          const k = rest.slice(0, colon).trim();
          const v = rest.slice(colon + 1).trim();
          obj[k] = v ? parseYamlScalar(v) : parseBlock(curIndent + 2);
          while (idx < lines.length && indentOf(lines[idx]) > curIndent && !lines[idx].trimStart().startsWith("- ")) {
            const sub = lines[idx].trim();
            const sc = sub.indexOf(":");
            if (sc === -1) break;
            const sk = sub.slice(0, sc).trim();
            const sv = sub.slice(sc + 1).trim();
            const si = indentOf(lines[idx]);
            idx++;
            obj[sk] = sv ? parseYamlScalar(sv) : parseBlock(si + 1);
          }
          arr.push(obj);
        } else {
          arr.push(parseYamlScalar(rest));
        }
      }
      return arr;
    }

    const obj: Record<string, unknown> = {};
    while (idx < lines.length && indentOf(lines[idx]) >= minIndent) {
      const curIndent = indentOf(lines[idx]);
      const trimmed = lines[idx].trim();
      const colon = trimmed.indexOf(":");
      if (colon === -1) throw new Error(`Invalid YAML syntax near "${trimmed}"`);
      const key = trimmed.slice(0, colon).trim().replace(/^['"]|['"]$/g, "");
      const rest = trimmed.slice(colon + 1).trim();
      idx++;
      if (rest) obj[key] = parseYamlScalar(rest);
      else if (idx < lines.length && indentOf(lines[idx]) > curIndent) obj[key] = parseBlock(indentOf(lines[idx]));
      else obj[key] = null;
    }
    return obj;
  };

  return parseBlock(0);
}

function toYaml(val: unknown, indent = 0): string {
  const pad = " ".repeat(indent);
  if (val === null || val === undefined) return "null";
  if (typeof val === "boolean" || typeof val === "number") return String(val);
  if (typeof val === "string") return /[:#\n\[\]{}]|^\s|\s$/.test(val) ? JSON.stringify(val) : val;
  if (Array.isArray(val)) {
    if (!val.length) return "[]";
    return val
      .map((item) => {
        if (item && typeof item === "object") {
          const inner = toYaml(item, indent + 2).trimStart();
          return `${pad}- ${inner}`;
        }
        return `${pad}- ${toYaml(item, indent + 2)}`;
      })
      .join("\n");
  }
  const entries = Object.entries(val as Record<string, unknown>);
  if (!entries.length) return "{}";
  return entries
    .map(([k, v]) => {
      if (v && typeof v === "object" && (!Array.isArray(v) ? Object.keys(v).length : v.length)) {
        return `${pad}${k}:\n${toYaml(v, indent + 2)}`;
      }
      return `${pad}${k}: ${toYaml(v, indent + 2)}`;
    })
    .join("\n");
}

function YamlJsonConverter() {
  const [dir, setDir] = useState<"y2j" | "j2y">("y2j");
  const [input, setInput] = useState("app: INeedThis\nversion: 2\nprivacy:\n  uploads: false\n  offline: true\nfeatures:\n  - pdf\n  - images\n  - audio");

  const { out, err } = useMemo(() => {
    if (!input.trim()) return { out: "", err: "" };
    try {
      if (dir === "y2j") return { out: JSON.stringify(simpleYamlParse(input), null, 2), err: "" };
      return { out: toYaml(JSON.parse(input)), err: "" };
    } catch (e) {
      return { out: "", err: e instanceof Error ? e.message : "Conversion failed." };
    }
  }, [input, dir]);

  return (
    <div className="flex flex-col gap-3">
      <Segmented
        label="Direction"
        value={dir}
        onChange={(next) => {
          setDir(next);
          if (out) setInput(out);
        }}
        options={[
          { value: "y2j", label: "YAML → JSON" },
          { value: "j2y", label: "JSON → YAML" },
        ]}
      />
      <div className="grid gap-3 md:grid-cols-2">
        <Field label={dir === "y2j" ? "YAML" : "JSON"}>
          <textarea rows={12} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} className={monoCls} />
        </Field>
        <Field label={dir === "y2j" ? "JSON Output" : "YAML Output"} aside={<CopyButton text={out} />}>
          <textarea rows={12} readOnly value={out} spellCheck={false} className={monoCls} />
        </Field>
      </div>
      <ErrorBanner message={err} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 4. XML Formatter & Validator                                        */
/* ------------------------------------------------------------------ */

function formatXml(xml: string, minify: boolean): { out: string; err: string } {
  if (!xml.trim()) return { out: "", err: "" };
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const parseErr = doc.querySelector("parsererror");
  if (parseErr) return { out: "", err: parseErr.textContent?.trim() || "Invalid XML." };
  const raw = new XMLSerializer().serializeToString(doc);
  if (minify) return { out: raw.replace(/>\s+</g, "><").trim(), err: "" };
  const tokens = raw.replace(/>\s*</g, ">\n<").split("\n");
  let pad = 0;
  const formatted = tokens
    .map((line) => {
      const t = line.trim();
      if (/^<\//.test(t)) pad = Math.max(0, pad - 1);
      const res = "  ".repeat(pad) + t;
      if (/^<[^!?/][^>]*[^/]>$/.test(t) && !t.includes("</")) pad++;
      return res;
    })
    .join("\n");
  return { out: formatted, err: "" };
}

function XmlFormatter() {
  const [xml, setXml] = useState(`<project><name>INeedThis</name><local>true</local><tools><tool id="1">PDF Editor</tool><tool id="2">SVG Optimizer</tool></tools></project>`);
  const [mode, setMode] = useState<"pretty" | "minify">("pretty");
  const { out, err } = useMemo(() => formatXml(xml, mode === "minify"), [xml, mode]);

  return (
    <div className="flex flex-col gap-3">
      <Segmented
        label="XML mode"
        value={mode}
        onChange={setMode}
        options={[
          { value: "pretty", label: "Beautify" },
          { value: "minify", label: "Minify" },
        ]}
      />
      <Field label="Input XML">
        <textarea rows={7} value={xml} onChange={(e) => setXml(e.target.value)} spellCheck={false} className={monoCls} />
      </Field>
      <ErrorBanner message={err} />
      <Field label="Output XML" aside={<CopyButton text={out} />}>
        <textarea rows={9} readOnly value={out} spellCheck={false} className={monoCls} />
      </Field>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 5. HTML / CSS / JS Playground                                       */
/* ------------------------------------------------------------------ */

function HtmlPlayground() {
  const [html, setHtml] = useState(`<div class="card">\n  <h1>Live Sandbox</h1>\n  <p>Edit HTML, CSS and JS with instant preview.</p>\n  <button id="btn">Click me (0)</button>\n</div>`);
  const [css, setCss] = useState(`body { font-family: system-ui, sans-serif; display: grid; place-items: center; min-height: 90vh; margin: 0; background: #0f172a; color: #f8fafc; }\n.card { padding: 24px 28px; border-radius: 16px; background: #1e293b; border: 1px solid #334155; text-align: center; }\nbutton { margin-top: 12px; padding: 8px 16px; border: 0; border-radius: 8px; background: #3b82f6; color: #fff; font-weight: 600; cursor: pointer; }`);
  const [js, setJs] = useState(`let count = 0;\ndocument.getElementById("btn")?.addEventListener("click", (e) => {\n  count++;\n  e.target.textContent = "Click me (" + count + ")";\n});`);
  const [tab, setTab] = useState<"html" | "css" | "js">("html");

  const doc = useMemo(
    () => `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${html}<script>${js}<\/script></body></html>`,
    [html, css, js]
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Segmented
          label="Code tab"
          value={tab}
          onChange={setTab}
          options={[
            { value: "html", label: "HTML" },
            { value: "css", label: "CSS" },
            { value: "js", label: "JavaScript" },
          ]}
        />
        <Button size="xs" variant="secondary" onClick={() => downloadText(doc, "playground.html", "text/html")}>
          Download .html
        </Button>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <textarea
          rows={14}
          spellCheck={false}
          value={tab === "html" ? html : tab === "css" ? css : js}
          onChange={(e) => (tab === "html" ? setHtml(e.target.value) : tab === "css" ? setCss(e.target.value) : setJs(e.target.value))}
          className={monoCls}
        />
        <iframe
          title="HTML Playground Preview"
          sandbox="allow-scripts"
          srcDoc={doc}
          className="h-[340px] w-full rounded-xl border border-border bg-white"
        />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 6. cURL to Fetch / Axios / Python Converter                         */
/* ------------------------------------------------------------------ */

function convertCurl(raw: string, target: "fetch" | "axios" | "python"): string {
  const cleaned = raw.replace(/\\\r?\n/g, " ").trim();
  const tokens: string[] = [];
  const re = /'([^']*)'|"((?:\\.|[^"\\])*)"|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(cleaned)) !== null) {
    tokens.push(m[1] ?? (m[2] !== undefined ? m[2].replace(/\\"/g, '"') : m[3]));
  }
  let url = "";
  let method = "";
  const headers: Record<string, string> = {};
  let data = "";
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === "curl") continue;
    if ((t === "-X" || t === "--request") && tokens[i + 1]) method = tokens[++i].toUpperCase();
    else if ((t === "-H" || t === "--header") && tokens[i + 1]) {
      const h = tokens[++i];
      const idx = h.indexOf(":");
      if (idx > 0) headers[h.slice(0, idx).trim()] = h.slice(idx + 1).trim();
    } else if ((t === "-d" || t === "--data" || t === "--data-raw" || t === "--data-binary") && tokens[i + 1]) {
      data = tokens[++i];
      if (!method) method = "POST";
    } else if (!t.startsWith("-") && !url) {
      url = t;
    }
  }
  if (!method) method = "GET";
  if (!url) return "// Paste a curl command with a URL";

  const hasHeaders = Object.keys(headers).length > 0;
  if (target === "fetch") {
    const opts: string[] = [`  method: ${JSON.stringify(method)}`];
    if (hasHeaders) opts.push(`  headers: ${JSON.stringify(headers, null, 2).replace(/\n/g, "\n  ")}`);
    if (data) opts.push(`  body: ${JSON.stringify(data)}`);
    return `const response = await fetch(${JSON.stringify(url)}, {\n${opts.join(",\n")}\n});\nconst data = await response.json();`;
  }
  if (target === "axios") {
    const cfg: Record<string, unknown> = { method: method.toLowerCase(), url };
    if (hasHeaders) cfg.headers = headers;
    if (data) {
      try {
        cfg.data = JSON.parse(data);
      } catch {
        cfg.data = data;
      }
    }
    return `import axios from "axios";\n\nconst { data } = await axios(${JSON.stringify(cfg, null, 2)});`;
  }
  const pyArgs: string[] = [JSON.stringify(url)];
  if (hasHeaders) pyArgs.push(`headers=${JSON.stringify(headers, null, 2)}`);
  if (data) pyArgs.push(`data=${JSON.stringify(data)}`);
  return `import requests\n\nres = requests.${method.toLowerCase()}(\n  ${pyArgs.join(",\n  ")}\n)\nprint(res.json())`;
}

function CurlConverter() {
  const [curl, setCurl] = useState(`curl -X POST https://api.example.com/v1/items \\\n  -H "Authorization: Bearer YOUR_TOKEN" \\\n  -H "Content-Type: application/json" \\\n  -d '{"name":"Notebook","qty":2}'`);
  const [target, setTarget] = useState<"fetch" | "axios" | "python">("fetch");
  const out = useMemo(() => convertCurl(curl, target), [curl, target]);

  return (
    <div className="flex flex-col gap-3">
      <Segmented
        label="Target language"
        value={target}
        onChange={setTarget}
        options={[
          { value: "fetch", label: "JavaScript fetch()" },
          { value: "axios", label: "Axios" },
          { value: "python", label: "Python requests" },
        ]}
      />
      <Field label="cURL command">
        <textarea rows={6} value={curl} onChange={(e) => setCurl(e.target.value)} spellCheck={false} className={monoCls} />
      </Field>
      <Field label="Generated code" aside={<CopyButton text={out} />}>
        <textarea rows={9} readOnly value={out} spellCheck={false} className={monoCls} />
      </Field>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 7. HTML Entity Encoder & Decoder                                    */
/* ------------------------------------------------------------------ */

function HtmlEntitiesTool() {
  const [mode, setMode] = useState<"encode" | "decode">("encode");
  const [text, setText] = useState(`<a href="https://ineedthis.site?a=1&b=2">Free & Private</a>`);

  const out = useMemo(() => {
    if (mode === "encode") {
      return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }
    const el = document.createElement("textarea");
    el.innerHTML = text;
    return el.value;
  }, [text, mode]);

  return (
    <div className="flex flex-col gap-3">
      <Segmented
        label="Mode"
        value={mode}
        onChange={setMode}
        options={[
          { value: "encode", label: "Encode HTML Entities" },
          { value: "decode", label: "Decode HTML Entities" },
        ]}
      />
      <Field label="Input">
        <textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} className={monoCls} />
      </Field>
      <Field label="Output" aside={<CopyButton text={out} />}>
        <textarea rows={5} readOnly value={out} spellCheck={false} className={monoCls} />
      </Field>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 8. JSON to TypeScript & JSON Schema                                 */
/* ------------------------------------------------------------------ */

function inferTs(val: unknown, name: string, defs: string[]): string {
  if (val === null) return "null";
  if (Array.isArray(val)) {
    if (!val.length) return "unknown[]";
    const t = inferTs(val[0], `${name}Item`, defs);
    return t.includes("|") ? `(${t})[]` : `${t}[]`;
  }
  if (typeof val === "object") {
    const entries = Object.entries(val as Record<string, unknown>);
    const body = entries
      .map(([k, v]) => {
        const propName = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(k) ? k : JSON.stringify(k);
        const childName = k.replace(/[^a-zA-Z0-9]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).replace(/\s+/g, "");
        return `  ${propName}: ${inferTs(v, childName || "Item", defs)};`;
      })
      .join("\n");
    defs.push(`export interface ${name} {\n${body}\n}`);
    return name;
  }
  return typeof val;
}

function inferSchema(val: unknown): Record<string, unknown> {
  if (val === null) return { type: "null" };
  if (Array.isArray(val)) return { type: "array", items: val.length ? inferSchema(val[0]) : {} };
  if (typeof val === "object") {
    const props: Record<string, unknown> = {};
    const required: string[] = [];
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      props[k] = inferSchema(v);
      required.push(k);
    }
    return { type: "object", properties: props, required };
  }
  return { type: Number.isInteger(val) ? "integer" : typeof val };
}

function JsonToTypeScript() {
  const [raw, setRaw] = useState(`{\n  "id": 42,\n  "name": "INeedThis",\n  "free": true,\n  "tags": ["pdf", "image", "audio"],\n  "author": { "name": "Sumit", "handle": "@sumitthq" }\n}`);
  const [format, setFormat] = useState<"ts" | "schema">("ts");
  const [rootName, setRootName] = useState("Root");

  const { out, err } = useMemo(() => {
    try {
      const parsed = JSON.parse(raw);
      if (format === "ts") {
        const defs: string[] = [];
        const root = inferTs(parsed, rootName || "Root", defs);
        return { out: defs.length ? defs.reverse().join("\n\n") : `export type ${rootName || "Root"} = ${root};`, err: "" };
      }
      return {
        out: JSON.stringify({ $schema: "http://json-schema.org/draft-07/schema#", title: rootName || "Root", ...inferSchema(parsed) }, null, 2),
        err: "",
      };
    } catch (e) {
      return { out: "", err: e instanceof Error ? e.message : "Invalid JSON" };
    }
  }, [raw, format, rootName]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <Segmented
          label="Output format"
          value={format}
          onChange={setFormat}
          options={[
            { value: "ts", label: "TypeScript Interfaces" },
            { value: "schema", label: "JSON Schema" },
          ]}
        />
        <input value={rootName} onChange={(e) => setRootName(e.target.value)} placeholder="Root interface name" className={`${fieldCls} w-44`} />
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="JSON sample">
          <textarea rows={12} value={raw} onChange={(e) => setRaw(e.target.value)} spellCheck={false} className={monoCls} />
        </Field>
        <Field label={format === "ts" ? "TypeScript" : "JSON Schema"} aside={<CopyButton text={out} />}>
          <textarea rows={12} readOnly value={out} spellCheck={false} className={monoCls} />
        </Field>
      </div>
      <ErrorBanner message={err} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 9. JSON Diff Checker                                                */
/* ------------------------------------------------------------------ */

type JsonChange = { path: string; kind: "added" | "removed" | "changed"; before?: unknown; after?: unknown };

function diffJson(a: unknown, b: unknown, path = "$"): JsonChange[] {
  if (Object.is(a, b)) return [];
  if (typeof a !== typeof b || a === null || b === null || Array.isArray(a) !== Array.isArray(b)) {
    return [{ path, kind: "changed", before: a, after: b }];
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    const out: JsonChange[] = [];
    const max = Math.max(a.length, b.length);
    for (let i = 0; i < max; i++) {
      if (i >= a.length) out.push({ path: `${path}[${i}]`, kind: "added", after: b[i] });
      else if (i >= b.length) out.push({ path: `${path}[${i}]`, kind: "removed", before: a[i] });
      else out.push(...diffJson(a[i], b[i], `${path}[${i}]`));
    }
    return out;
  }
  const oa = a as Record<string, unknown>;
  const ob = b as Record<string, unknown>;
  const keys = new Set([...Object.keys(oa), ...Object.keys(ob)]);
  const out: JsonChange[] = [];
  for (const k of keys) {
    const p = `${path}.${k}`;
    if (!(k in oa)) out.push({ path: p, kind: "added", after: ob[k] });
    else if (!(k in ob)) out.push({ path: p, kind: "removed", before: oa[k] });
    else out.push(...diffJson(oa[k], ob[k], p));
  }
  return out;
}

function JsonDiff() {
  const [left, setLeft] = useState(`{\n  "name": "INeedThis",\n  "tools": 85,\n  "offline": true\n}`);
  const [right, setRight] = useState(`{\n  "name": "INeedThis",\n  "tools": 137,\n  "offline": true,\n  "commandPalette": "Ctrl+K"\n}`);

  const { changes, err } = useMemo(() => {
    try {
      return { changes: diffJson(JSON.parse(left), JSON.parse(right)), err: "" };
    } catch (e) {
      return { changes: [], err: e instanceof Error ? e.message : "Invalid JSON" };
    }
  }, [left, right]);

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Original JSON">
          <textarea rows={8} value={left} onChange={(e) => setLeft(e.target.value)} spellCheck={false} className={monoCls} />
        </Field>
        <Field label="Updated JSON">
          <textarea rows={8} value={right} onChange={(e) => setRight(e.target.value)} spellCheck={false} className={monoCls} />
        </Field>
      </div>
      <ErrorBanner message={err} />
      {!err && (
        <div className="rounded-xl border border-border bg-background p-3">
          {changes.length === 0 ? (
            <p className="text-[13px] font-medium text-success">Both JSON objects are structurally identical.</p>
          ) : (
            <ul className="flex flex-col gap-1.5 font-mono text-[12px]">
              {changes.map((c, i) => (
                <li
                  key={i}
                  className={`rounded-lg px-2.5 py-1.5 ${
                    c.kind === "added" ? "bg-success/15 text-success" : c.kind === "removed" ? "bg-destructive/15 text-destructive" : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                  }`}
                >
                  <strong>{c.kind.toUpperCase()}</strong> {c.path}
                  {c.kind === "changed" && `: ${JSON.stringify(c.before)} → ${JSON.stringify(c.after)}`}
                  {c.kind === "added" && `: ${JSON.stringify(c.after)}`}
                  {c.kind === "removed" && `: ${JSON.stringify(c.before)}`}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 10. Markdown Table Generator                                        */
/* ------------------------------------------------------------------ */

function MarkdownTableGenerator() {
  const [rows, setRows] = useState<string[][]>([
    ["Feature", "INeedThis", "Cloud Sites"],
    ["Privacy", "100% local", "Server upload"],
    ["Sign-up", "None", "Required"],
    ["Offline", "Yes (PWA)", "No"],
  ]);
  const [aligns, setAligns] = useState<Array<"left" | "center" | "right">>(["left", "center", "center"]);

  const md = useMemo(() => {
    const esc = (s: string) => s.replace(/\|/g, "\\|").trim() || " ";
    const header = `| ${rows[0].map(esc).join(" | ")} |`;
    const sep = `| ${rows[0].map((_, c) => (aligns[c] === "center" ? ":---:" : aligns[c] === "right" ? "---:" : "---")).join(" | ")} |`;
    const body = rows.slice(1).map((r) => `| ${r.map(esc).join(" | ")} |`);
    return [header, sep, ...body].join("\n");
  }, [rows, aligns]);

  const setCell = (r: number, c: number, v: string) =>
    setRows((prev) => prev.map((row, ri) => (ri === r ? row.map((cell, ci) => (ci === c ? v : cell)) : row)));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1.5">
        <Button size="xs" variant="secondary" onClick={() => setRows((r) => [...r, Array(r[0].length).fill("")])}>
          + Add row
        </Button>
        <Button
          size="xs"
          variant="secondary"
          onClick={() => {
            setRows((r) => r.map((row, i) => [...row, i === 0 ? `Column ${row.length + 1}` : ""]));
            setAligns((a) => [...a, "left"]);
          }}
        >
          + Add column
        </Button>
        {rows.length > 2 && (
          <Button size="xs" variant="ghost" onClick={() => setRows((r) => r.slice(0, -1))}>
            − Row
          </Button>
        )}
        {rows[0].length > 2 && (
          <Button
            size="xs"
            variant="ghost"
            onClick={() => {
              setRows((r) => r.map((row) => row.slice(0, -1)));
              setAligns((a) => a.slice(0, -1));
            }}
          >
            − Column
          </Button>
        )}
      </div>

      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full text-left text-[12.5px]">
          <thead className="bg-secondary/50">
            <tr>
              {rows[0].map((_, c) => (
                <th key={c} className="p-1.5">
                  <select
                    value={aligns[c] ?? "left"}
                    onChange={(e) => setAligns((prev) => prev.map((a, i) => (i === c ? (e.target.value as "left" | "center" | "right") : a)))}
                    className="mb-1 w-full rounded border border-input bg-background px-1.5 py-0.5 text-[11px]"
                  >
                    <option value="left">Left</option>
                    <option value="center">Center</option>
                    <option value="right">Right</option>
                  </select>
                  <input value={rows[0][c]} onChange={(e) => setCell(0, c, e.target.value)} className={`${fieldCls} font-semibold`} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.slice(1).map((row, ri) => (
              <tr key={ri}>
                {row.map((cell, ci) => (
                  <td key={ci} className="p-1.5">
                    <input value={cell} onChange={(e) => setCell(ri + 1, ci, e.target.value)} className={fieldCls} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Field label="Markdown output" aside={<CopyButton text={md} />}>
        <textarea rows={7} readOnly value={md} className={monoCls} />
      </Field>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 11. HTML to Markdown Converter                                      */
/* ------------------------------------------------------------------ */

function nodeToMd(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? "";
  if (node.nodeType !== Node.ELEMENT_NODE) return "";
  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();
  const children = () => Array.from(el.childNodes).map(nodeToMd).join("");
  switch (tag) {
    case "h1": return `# ${children().trim()}\n\n`;
    case "h2": return `## ${children().trim()}\n\n`;
    case "h3": return `### ${children().trim()}\n\n`;
    case "h4": return `#### ${children().trim()}\n\n`;
    case "p": return `${children().trim()}\n\n`;
    case "br": return "  \n";
    case "strong":
    case "b": return `**${children()}**`;
    case "em":
    case "i": return `*${children()}*`;
    case "code": return el.parentElement?.tagName.toLowerCase() === "pre" ? children() : `\`${children()}\``;
    case "pre": return `\`\`\`\n${el.textContent?.trim() ?? ""}\n\`\`\`\n\n`;
    case "a": return `[${children()}](${el.getAttribute("href") ?? ""})`;
    case "img": return `![${el.getAttribute("alt") ?? ""}](${el.getAttribute("src") ?? ""})`;
    case "ul": return `${Array.from(el.children).map((li) => `- ${nodeToMd(li).trim()}`).join("\n")}\n\n`;
    case "ol": return `${Array.from(el.children).map((li, i) => `${i + 1}. ${nodeToMd(li).trim()}`).join("\n")}\n\n`;
    case "blockquote": return `${children().trim().split("\n").map((l) => `> ${l}`).join("\n")}\n\n`;
    case "hr": return `---\n\n`;
    default: return children();
  }
}

function HtmlToMarkdown() {
  const [html, setHtml] = useState(`<h1>Release Notes</h1>\n<p><strong>Fast</strong>, <em>private</em> tools that run locally.</p>\n<ul><li>Zero uploads</li><li>Works offline</li></ul>\n<p>Visit <a href="https://ineedthis.site">INeedThis</a>.</p>`);
  const md = useMemo(() => {
    const doc = new DOMParser().parseFromString(html, "text/html");
    return nodeToMd(doc.body).replace(/\n{3,}/g, "\n\n").trim();
  }, [html]);

  return (
    <div className="grid gap-3 md:grid-cols-2">
      <Field label="HTML">
        <textarea rows={12} value={html} onChange={(e) => setHtml(e.target.value)} spellCheck={false} className={monoCls} />
      </Field>
      <Field label="Markdown" aside={<CopyButton text={md} />}>
        <textarea rows={12} readOnly value={md} spellCheck={false} className={monoCls} />
      </Field>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 12. .gitignore Generator                                            */
/* ------------------------------------------------------------------ */

const GITIGNORE_TEMPLATES: Record<string, string> = {
  Node: "node_modules/\nnpm-debug.log*\nyarn-error.log*\n.pnpm-store/\n.env\n.env.local\n.env.*.local\ndist/\nbuild/\ncoverage/",
  "Next.js": ".next/\nout/\n.vercel/\nnext-env.d.ts",
  Python: "__pycache__/\n*.py[cod]\n.venv/\nvenv/\n.pytest_cache/\n.mypy_cache/\n*.egg-info/\ndist/",
  Go: "*.exe\n*.test\n*.out\nvendor/\nbin/",
  Rust: "/target/\n**/*.rs.bk",
  Java: "*.class\n*.jar\n*.war\ntarget/\n.gradle/\nbuild/",
  Docker: ".docker/\ndocker-compose.override.yml",
  macOS: ".DS_Store\n.AppleDouble\n._*",
  Windows: "Thumbs.db\nDesktop.ini\n$RECYCLE.BIN/",
  "VS Code": ".vscode/*\n!.vscode/extensions.json\n!.vscode/settings.json",
  JetBrains: ".idea/\n*.iml",
};

function GitignoreGenerator() {
  const [selected, setSelected] = useState<string[]>(["Node", "Next.js", "macOS", "Windows", "VS Code"]);
  const toggle = (k: string) => setSelected((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k]));
  const out = selected.map((k) => `# ${k}\n${GITIGNORE_TEMPLATES[k]}`).join("\n\n");

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1.5">
        {Object.keys(GITIGNORE_TEMPLATES).map((k) => (
          <Button key={k} size="xs" variant={selected.includes(k) ? "primary" : "secondary"} onClick={() => toggle(k)}>
            {k}
          </Button>
        ))}
      </div>
      <Field
        label=".gitignore"
        aside={
          <div className="flex gap-1.5">
            <CopyButton text={out} />
            <Button size="xs" variant="secondary" disabled={!out} onClick={() => downloadText(out, ".gitignore")}>
              Download
            </Button>
          </div>
        }
      >
        <textarea rows={12} readOnly value={out} className={monoCls} />
      </Field>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 13. HTTP Status & MIME Cheat Sheet                                  */
/* ------------------------------------------------------------------ */

const HTTP_CODES: Array<[number, string, string]> = [
  [100, "Continue", "Client should continue sending request body."],
  [101, "Switching Protocols", "Server upgrades protocol (e.g. WebSocket)."],
  [200, "OK", "Standard success response."],
  [201, "Created", "Resource successfully created."],
  [202, "Accepted", "Request accepted for async processing."],
  [204, "No Content", "Success with empty response body."],
  [206, "Partial Content", "Range request succeeded (video streaming/resumes)."],
  [301, "Moved Permanently", "Permanent SEO redirect to new URL."],
  [302, "Found", "Temporary redirect."],
  [304, "Not Modified", "Cached version is still fresh."],
  [307, "Temporary Redirect", "Temporary redirect preserving HTTP method."],
  [308, "Permanent Redirect", "Permanent redirect preserving HTTP method."],
  [400, "Bad Request", "Malformed request syntax or invalid parameters."],
  [401, "Unauthorized", "Authentication required or token invalid."],
  [403, "Forbidden", "Authenticated but lacks permission."],
  [404, "Not Found", "Requested resource does not exist."],
  [405, "Method Not Allowed", "HTTP verb not supported on this endpoint."],
  [409, "Conflict", "Resource state conflict (e.g. duplicate key)."],
  [410, "Gone", "Resource permanently removed."],
  [413, "Payload Too Large", "Request body exceeds server limit."],
  [415, "Unsupported Media Type", "Content-Type header not supported."],
  [422, "Unprocessable Entity", "Validation failed on request payload."],
  [429, "Too Many Requests", "Rate limit exceeded."],
  [500, "Internal Server Error", "Unhandled server error."],
  [502, "Bad Gateway", "Upstream proxy/server returned invalid response."],
  [503, "Service Unavailable", "Server overloaded or in maintenance."],
  [504, "Gateway Timeout", "Upstream server timed out."],
];

function HttpStatusReference() {
  const [q, setQ] = useState("");
  const filtered = HTTP_CODES.filter(([c, name, desc]) => `${c} ${name} ${desc}`.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div className="flex flex-col gap-3">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by code (e.g. 429) or meaning (e.g. redirect, auth)…" className={fieldCls} />
      <div className="max-h-96 overflow-auto rounded-xl border border-border">
        <table className="w-full text-left text-[12.5px]">
          <thead className="sticky top-0 bg-secondary text-muted-foreground">
            <tr>
              <th className="w-20 px-3 py-2 font-medium">Code</th>
              <th className="w-48 px-3 py-2 font-medium">Name</th>
              <th className="px-3 py-2 font-medium">Meaning</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.map(([code, name, desc]) => (
              <tr key={code}>
                <td className="px-3 py-2 font-mono font-semibold text-primary">{code}</td>
                <td className="px-3 py-2 font-medium text-foreground">{name}</td>
                <td className="px-3 py-2 text-muted-foreground">{desc}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 14. UTM Campaign URL Builder                                        */
/* ------------------------------------------------------------------ */

function UtmBuilder() {
  const [base, setBase] = useState("https://ineedthis.site/compress-pdf");
  const [source, setSource] = useState("twitter");
  const [medium, setMedium] = useState("social");
  const [campaign, setCampaign] = useState("launch_2026");
  const [term, setTerm] = useState("");
  const [content, setContent] = useState("");

  const { url, err } = useMemo(() => {
    try {
      const u = new URL(base.trim());
      if (source.trim()) u.searchParams.set("utm_source", source.trim());
      if (medium.trim()) u.searchParams.set("utm_medium", medium.trim());
      if (campaign.trim()) u.searchParams.set("utm_campaign", campaign.trim());
      if (term.trim()) u.searchParams.set("utm_term", term.trim());
      if (content.trim()) u.searchParams.set("utm_content", content.trim());
      return { url: u.toString(), err: "" };
    } catch {
      return { url: "", err: "Enter a valid URL starting with https://" };
    }
  }, [base, source, medium, campaign, term, content]);

  return (
    <div className="flex flex-col gap-3">
      <Field label="Destination URL">
        <input value={base} onChange={(e) => setBase(e.target.value)} className={fieldCls} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="utm_source *"><input value={source} onChange={(e) => setSource(e.target.value)} className={fieldCls} /></Field>
        <Field label="utm_medium *"><input value={medium} onChange={(e) => setMedium(e.target.value)} className={fieldCls} /></Field>
        <Field label="utm_campaign *"><input value={campaign} onChange={(e) => setCampaign(e.target.value)} className={fieldCls} /></Field>
        <Field label="utm_term (optional)"><input value={term} onChange={(e) => setTerm(e.target.value)} className={fieldCls} /></Field>
        <Field label="utm_content (optional)"><input value={content} onChange={(e) => setContent(e.target.value)} className={fieldCls} /></Field>
      </div>
      <ErrorBanner message={err} />
      <Field label="Campaign URL" aside={<CopyButton text={url} label="Copy URL" />}>
        <textarea rows={3} readOnly value={url} className={monoCls} />
      </Field>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 15. Chmod Permissions Calculator                                    */
/* ------------------------------------------------------------------ */

function ChmodCalculator() {
  const [bits, setBits] = useState([7, 5, 5]);
  const toggleBit = (who: number, mask: number) =>
    setBits((prev) => prev.map((v, i) => (i === who ? v ^ mask : v)));

  const octal = bits.join("");
  const sym = bits.map((v) => `${v & 4 ? "r" : "-"}${v & 2 ? "w" : "-"}${v & 1 ? "x" : "-"}`).join("");
  const cmd = `chmod ${octal} filename`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-1.5">
        {[["644 (Files)", [6, 4, 4]], ["755 (Dirs/Scripts)", [7, 5, 5]], ["600 (Private Key)", [6, 0, 0]], ["777 (All)", [7, 7, 7]]].map(([lbl, b]) => (
          <Button key={String(lbl)} size="xs" variant="secondary" onClick={() => setBits(b as number[])}>
            {lbl}
          </Button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {["Owner", "Group", "Public"].map((role, idx) => (
          <div key={role} className="flex flex-col gap-2 rounded-xl border border-border bg-background p-3">
            <span className="text-[13px] font-semibold text-foreground">{role} ({bits[idx]})</span>
            {([["Read (4)", 4], ["Write (2)", 2], ["Execute (1)", 1]] as const).map(([label, mask]) => (
              <label key={label} className="flex cursor-pointer items-center gap-2 text-[13px]">
                <input type="checkbox" checked={!!(bits[idx] & mask)} onChange={() => toggleBit(idx, mask)} />
                <span>{label}</span>
              </label>
            ))}
          </div>
        ))}
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <div className="flex items-center justify-between gap-2 overflow-hidden rounded-xl border border-border bg-background px-3 py-2">
          <div className="min-w-0 flex-1"><span className="block text-[11px] text-muted-foreground">Octal</span><code className="block truncate font-mono text-[16px] font-semibold">{octal}</code></div>
          <div className="shrink-0"><CopyButton text={octal} /></div>
        </div>
        <div className="flex items-center justify-between gap-2 overflow-hidden rounded-xl border border-border bg-background px-3 py-2">
          <div className="min-w-0 flex-1"><span className="block text-[11px] text-muted-foreground">Symbolic</span><code className="block truncate font-mono text-[15px] font-semibold">-{sym}</code></div>
          <div className="shrink-0"><CopyButton text={`-${sym}`} /></div>
        </div>
        <div className="flex items-center justify-between gap-2 overflow-hidden rounded-xl border border-border bg-background px-3 py-2 sm:col-span-2 lg:col-span-1">
          <div className="min-w-0 flex-1"><span className="block text-[11px] text-muted-foreground">Command</span><code className="block truncate font-mono text-[13px] font-semibold" title={cmd}>{cmd}</code></div>
          <div className="shrink-0"><CopyButton text={cmd} /></div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 16. Passphrase, PIN & Secret Key Generator                          */
/* ------------------------------------------------------------------ */

const WORDS = [
  "anchor", "apricot", "atlas", "aurora", "bamboo", "beacon", "breeze", "canyon", "cedar", "cipher",
  "cobalt", "comet", "compass", "coral", "cricket", "delta", "ember", "falcon", "fjord", "forest",
  "galaxy", "glacier", "harbor", "horizon", "indigo", "island", "jasper", "kelp", "lantern", "linden",
  "marble", "meadow", "meteor", "monsoon", "nebula", "nectar", "oasis", "obsidian", "olive", "orchid",
  "pebble", "phoenix", "pixel", "planet", "prism", "quartz", "raven", "redwood", "river", "saffron",
  "sapphire", "sequoia", "shadow", "silver", "solstice", "spruce", "summit", "timber", "topaz", "velvet",
  "verbena", "voyage", "willow", "zephyr",
];

function randByte(max: number) {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] % max;
}

function makeHex(bytes: number) {
  const b = new Uint8Array(bytes);
  crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
}

function makeBase64Key(bytes: number) {
  const b = new Uint8Array(bytes);
  crypto.getRandomValues(b);
  let bin = "";
  b.forEach((x) => (bin += String.fromCharCode(x)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function PassphrasePinGenerator() {
  const [wordCount, setWordCount] = useState(5);
  const [sep, setSep] = useState("-");
  const [pinLen, setPinLen] = useState(6);
  const [seed, setSeed] = useState(0);

  const generated = useMemo(() => {
    void seed;
    const passphrase = Array.from({ length: wordCount }, () => WORDS[randByte(WORDS.length)]).join(sep);
    const pin = Array.from({ length: pinLen }, () => String(randByte(10))).join("");
    const hex256 = makeHex(32);
    const b64Key = makeBase64Key(32);
    const nano = Array.from({ length: 21 }, () => "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_-"[randByte(64)]).join("");
    return { passphrase, pin, hex256, b64Key, nano };
  }, [wordCount, sep, pinLen, seed]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <Field label={`Words: ${wordCount}`}>
          <input type="range" min={3} max={8} value={wordCount} onChange={(e) => setWordCount(Number(e.target.value))} className="accent-[var(--primary)]" />
        </Field>
        <Field label="Separator">
          <input value={sep} onChange={(e) => setSep(e.target.value)} className={`${fieldCls} w-16`} />
        </Field>
        <Field label={`PIN digits: ${pinLen}`}>
          <input type="range" min={4} max={12} value={pinLen} onChange={(e) => setPinLen(Number(e.target.value))} className="accent-[var(--primary)]" />
        </Field>
        <Button size="xs" variant="primary" onClick={() => setSeed((s) => s + 1)}>
          Regenerate all
        </Button>
      </div>

      <div className="flex flex-col gap-2">
        {[
          ["Memorable Passphrase", generated.passphrase],
          [`${pinLen}-Digit PIN`, generated.pin],
          ["Nano ID (21 chars)", generated.nano],
          ["256-bit Hex Secret", generated.hex256],
          ["256-bit Base64URL API/JWT Secret", generated.b64Key],
        ].map(([lbl, val]) => (
          <div key={lbl} className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background px-3.5 py-2.5">
            <div className="min-w-0 flex-1">
              <span className="block text-[11px] font-medium text-muted-foreground">{lbl}</span>
              <code className="block break-all font-mono text-[13px] font-semibold text-foreground">{val}</code>
            </div>
            <CopyButton text={val} />
          </div>
        ))}
      </div>
    </div>
  );
}

export const DEV_MORE_PANEL_TOOLS = {
  "cron-explainer": CronExplainer,
  "sql-formatter": SqlFormatter,
  "yaml-json-converter": YamlJsonConverter,
  "xml-formatter": XmlFormatter,
  "html-playground": HtmlPlayground,
  "curl-converter": CurlConverter,
  "html-entities": HtmlEntitiesTool,
  "json-to-typescript": JsonToTypeScript,
  "json-diff": JsonDiff,
  "markdown-table-generator": MarkdownTableGenerator,
  "html-to-markdown": HtmlToMarkdown,
  "gitignore-generator": GitignoreGenerator,
  "http-status-reference": HttpStatusReference,
  "utm-builder": UtmBuilder,
  "chmod-calculator": ChmodCalculator,
  "passphrase-pin-generator": PassphrasePinGenerator,
};
