"use client";

import { useEffect, useMemo, useState } from "react";
import Button from "@/components/_ui/button";
import { formatBytes } from "@/lib/utils";
import { CopyButton, Field, Segmented, StatCard, downloadBlob, downloadText, fieldCls, monoCls } from "./panel-shared";

/* ------------------------------------------------------------------ */
/* 1. CSV Viewer & Editor Studio                                       */
/* ------------------------------------------------------------------ */

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else cell += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell.replace(/\r$/, ""));
      if (row.some((c) => c !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  row.push(cell.replace(/\r$/, ""));
  if (row.some((c) => c !== "")) rows.push(row);
  return rows;
}

function serializeCsv(rows: string[][]): string {
  return rows
    .map((r) => r.map((c) => (/[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(","))
    .join("\n");
}

function CsvStudio({ initialFiles }: { initialFiles?: File[] }) {
  const [rows, setRows] = useState<string[][]>([
    ["Name", "Role", "City", "Score"],
    ["Aarav", "Engineer", "Bengaluru", "94"],
    ["Maya", "Designer", "London", "98"],
    ["Noah", "Founder", "New York", "91"],
  ]);
  const [filter, setFilter] = useState("");
  const [sortCol, setSortCol] = useState<number | null>(null);
  const [sortAsc, setSortAsc] = useState(true);

  useEffect(() => {
    const f = initialFiles?.[0];
    if (!f) return;
    let live = true;
    f.text().then((txt) => {
      const parsed = parseCsvRows(txt);
      if (live && parsed.length) setRows(parsed);
    });
    return () => {
      live = false;
    };
  }, [initialFiles]);

  const headers = rows[0] ?? [];
  const dataRows = rows.slice(1);
  const displayed = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const list = dataRows
      .map((r, idx) => ({ r, idx: idx + 1 }))
      .filter(({ r }) => !q || r.some((c) => c.toLowerCase().includes(q)));
    if (sortCol !== null) {
      list.sort((a, b) => {
        const av = a.r[sortCol] ?? "";
        const bv = b.r[sortCol] ?? "";
        const an = Number(av), bn = Number(bv);
        const cmp = !Number.isNaN(an) && !Number.isNaN(bn) && av !== "" && bv !== "" ? an - bn : av.localeCompare(bv);
        return sortAsc ? cmp : -cmp;
      });
    }
    return list;
  }, [dataRows, filter, sortCol, sortAsc]);

  const exportJson = () => {
    const objs = dataRows.map((r) => Object.fromEntries(headers.map((h, i) => [h || `col_${i + 1}`, r[i] ?? ""])));
    downloadText(JSON.stringify(objs, null, 2), "data.json", "application/json");
  };

  const exportSql = () => {
    const cols = headers.map((h) => `"${h.replace(/"/g, '""')}"`).join(", ");
    const stmts = dataRows
      .map((r) => `INSERT INTO data (${cols}) VALUES (${headers.map((_, i) => `'${(r[i] ?? "").replace(/'/g, "''")}'`).join(", ")});`)
      .join("\n");
    downloadText(stmts, "data.sql", "text/sql");
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <input
          type="file"
          accept=".csv,.tsv,.txt,text/csv"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const parsed = parseCsvRows(await f.text());
            if (parsed.length) setRows(parsed);
          }}
          className="text-[12px] text-muted-foreground file:mr-2 file:rounded-md file:border file:border-border file:bg-secondary file:px-2.5 file:py-1 file:text-foreground"
        />
        <div className="flex flex-wrap gap-1.5">
          <Button size="xs" variant="secondary" onClick={() => setRows((r) => [...r, Array(headers.length).fill("")])}>
            + Row
          </Button>
          <Button size="xs" variant="secondary" onClick={() => downloadText(serializeCsv(rows), "edited.csv", "text/csv")}>
            Export CSV
          </Button>
          <Button size="xs" variant="secondary" onClick={exportJson}>
            Export JSON
          </Button>
          <Button size="xs" variant="secondary" onClick={exportSql}>
            Export SQL
          </Button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter rows…" className={`${fieldCls} max-w-xs`} />
        <span className="text-[12px] tabular-nums text-muted-foreground">
          {displayed.length} / {dataRows.length} rows · {headers.length} columns
        </span>
      </div>

      <div className="max-h-96 overflow-auto rounded-xl border border-border">
        <table className="w-full text-left text-[12.5px]">
          <thead className="sticky top-0 bg-secondary text-foreground">
            <tr>
              {headers.map((h, ci) => (
                <th key={ci} className="px-2.5 py-2 font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      if (sortCol === ci) setSortAsc(!sortAsc);
                      else {
                        setSortCol(ci);
                        setSortAsc(true);
                      }
                    }}
                    className="flex items-center gap-1 hover:text-primary"
                  >
                    <span>{h || `Col ${ci + 1}`}</span>
                    {sortCol === ci && <span className="text-[10px]">{sortAsc ? "▲" : "▼"}</span>}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {displayed.slice(0, 200).map(({ r, idx }) => (
              <tr key={idx}>
                {headers.map((_, ci) => (
                  <td key={ci} className="p-1">
                    <input
                      value={r[ci] ?? ""}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((row, ri) => (ri === idx ? headers.map((__, j) => (j === ci ? e.target.value : row[j] ?? "")) : row))
                        )
                      }
                      className="w-full rounded border border-transparent bg-transparent px-1.5 py-1 text-[12.5px] focus:border-input focus:bg-background focus:outline-none"
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Mock Data Generator                                              */
/* ------------------------------------------------------------------ */

const FIRST = ["Aarav", "Maya", "Liam", "Sofia", "Rohan", "Chloe", "Kenji", "Priya", "Lucas", "Zara", "Noah", "Ananya"];
const LAST = ["Sharma", "Patel", "Chen", "Kim", "Rivera", "Okafor", "Miller", "Tanaka", "Silva", "Kowalski", "Singh", "Brooks"];
const CITIES = ["Bengaluru", "New York", "London", "Tokyo", "Toronto", "Berlin", "Singapore", "Sydney", "Austin", "Mumbai"];
const COMPANIES = ["Northstar Labs", "Cobalt Cloud", "Verve Systems", "Lumen Data", "Apex Craft", "Kiteworks", "Helios AI"];

type FieldKind = "uuid" | "name" | "email" | "city" | "company" | "price" | "boolean" | "date";
const ALL_FIELDS: Array<{ id: FieldKind; label: string }> = [
  { id: "uuid", label: "UUID" },
  { id: "name", label: "Full Name" },
  { id: "email", label: "Email" },
  { id: "company", label: "Company" },
  { id: "city", label: "City" },
  { id: "price", label: "Price ($)" },
  { id: "boolean", label: "Active (bool)" },
  { id: "date", label: "ISO Date" },
];

function makeRng(seed: number) {
  let s = (seed + 1) * 2654435761;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(arr: T[], rand: () => number) {
  return arr[Math.floor(rand() * arr.length)];
}

function fakeUuid(rand: () => number) {
  const hex = (n: number) => Array.from({ length: n }, () => Math.floor(rand() * 16).toString(16)).join("");
  return `${hex(8)}-${hex(4)}-4${hex(3)}-a${hex(3)}-${hex(12)}`;
}

const BASE_EPOCH = Date.UTC(2026, 0, 1);

function MockDataGenerator() {
  const [count, setCount] = useState(15);
  const [format, setFormat] = useState<"json" | "csv" | "sql">("json");
  const [fields, setFields] = useState<FieldKind[]>(["uuid", "name", "email", "company", "city", "price"]);
  const [seed, setSeed] = useState(1);

  const out = useMemo(() => {
    const rand = makeRng(seed);
    const n = Math.min(500, Math.max(1, count));
    const records = Array.from({ length: n }, (_, i) => {
      const fn = pick(FIRST, rand), ln = pick(LAST, rand);
      const rec: Record<string, unknown> = {};
      for (const f of fields) {
        if (f === "uuid") rec.id = fakeUuid(rand);
        if (f === "name") rec.name = `${fn} ${ln}`;
        if (f === "email") rec.email = `${fn.toLowerCase()}.${ln.toLowerCase()}${i + 1}@example.com`;
        if (f === "company") rec.company = pick(COMPANIES, rand);
        if (f === "city") rec.city = pick(CITIES, rand);
        if (f === "price") rec.price = Number((10 + rand() * 490).toFixed(2));
        if (f === "boolean") rec.active = rand() > 0.3;
        if (f === "date") rec.created_at = new Date(BASE_EPOCH - Math.floor(rand() * 365 * 86400000)).toISOString().slice(0, 10);
      }
      return rec;
    });
    if (format === "json") return JSON.stringify(records, null, 2);
    const cols = Object.keys(records[0] ?? {});
    if (format === "csv") {
      return [cols.join(","), ...records.map((r) => cols.map((c) => JSON.stringify(r[c] ?? "")).join(","))].join("\n");
    }
    return records
      .map((r) => `INSERT INTO mock_data (${cols.join(", ")}) VALUES (${cols.map((c) => (typeof r[c] === "number" || typeof r[c] === "boolean" ? String(r[c]) : `'${String(r[c]).replace(/'/g, "''")}'`)).join(", ")});`)
      .join("\n");
  }, [count, format, fields, seed]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {ALL_FIELDS.map((f) => {
          const on = fields.includes(f.id);
          return (
            <Button
              key={f.id}
              size="xs"
              variant={on ? "primary" : "secondary"}
              onClick={() => setFields((prev) => (on ? (prev.length > 1 ? prev.filter((x) => x !== f.id) : prev) : [...prev, f.id]))}
            >
              {f.label}
            </Button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-[12px] text-muted-foreground">
          Rows
          <input type="number" min={1} max={500} value={count} onChange={(e) => setCount(Number(e.target.value) || 1)} className="h-8 w-20 rounded-md border border-input bg-background px-2 tabular-nums text-foreground" />
        </label>
        <Segmented
          label="Format"
          value={format}
          onChange={setFormat}
          options={[
            { value: "json", label: "JSON" },
            { value: "csv", label: "CSV" },
            { value: "sql", label: "SQL INSERT" },
          ]}
        />
        <Button size="xs" variant="primary" onClick={() => setSeed((s) => s + 1)}>
          Regenerate
        </Button>
      </div>

      <Field
        label="Generated data"
        aside={
          <div className="flex gap-1.5">
            <CopyButton text={out} />
            <Button size="xs" variant="secondary" onClick={() => downloadText(out, `mock-data.${format}`)}>
              Download .{format}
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
/* 3. File Inspector & Magic Bytes                                     */
/* ------------------------------------------------------------------ */

const MAGIC_SIGS: Array<[number[], string, string]> = [
  [[0x25, 0x50, 0x44, 0x46], "PDF Document", "pdf"],
  [[0x89, 0x50, 0x4e, 0x47], "PNG Image", "png"],
  [[0xff, 0xd8, 0xff], "JPEG Image", "jpg"],
  [[0x47, 0x49, 0x46, 0x38], "GIF Image", "gif"],
  [[0x50, 0x4b, 0x03, 0x04], "ZIP / Office Archive", "zip"],
  [[0x1f, 0x8b], "GZIP Archive", "gz"],
  [[0x49, 0x44, 0x33], "MP3 Audio (ID3)", "mp3"],
  [[0x66, 0x4c, 0x61, 0x43], "FLAC Audio", "flac"],
  [[0x00, 0x61, 0x73, 0x6d], "WebAssembly Binary", "wasm"],
  [[0x7f, 0x45, 0x4c, 0x46], "ELF Executable", "elf"],
  [[0x4d, 0x5a], "Windows PE/EXE", "exe"],
];

function shannonEntropy(bytes: Uint8Array): number {
  if (!bytes.length) return 0;
  const freq = new Uint32Array(256);
  for (const b of bytes) freq[b]++;
  let h = 0;
  for (let i = 0; i < 256; i++) {
    if (!freq[i]) continue;
    const p = freq[i] / bytes.length;
    h -= p * Math.log2(p);
  }
  return h;
}

type FileInfo = {
  name: string;
  size: number;
  mime: string;
  detected: string;
  entropy: string;
  sha256: string;
  hexDump: string;
};

async function analyzeFile(f: File): Promise<FileInfo> {
  const headBuf = await f.slice(0, 256).arrayBuffer();
  const head = new Uint8Array(headBuf);
  const hit = MAGIC_SIGS.find(([sig]) => sig.every((b, i) => head[i] === b));
  const sampleBuf = await f.slice(0, Math.min(f.size, 256 * 1024)).arrayBuffer();
  const entropy = shannonEntropy(new Uint8Array(sampleBuf)).toFixed(3);
  const fullBuf = f.size <= 50 * 1024 * 1024 ? await f.arrayBuffer() : headBuf;
  const digest = await crypto.subtle.digest("SHA-256", fullBuf);
  const sha256 = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");

  const lines: string[] = [];
  for (let i = 0; i < Math.min(head.length, 128); i += 16) {
    const slice = head.slice(i, i + 16);
    const hex = [...slice].map((b) => b.toString(16).padStart(2, "0")).join(" ").padEnd(47, " ");
    const ascii = [...slice].map((b) => (b >= 32 && b <= 126 ? String.fromCharCode(b) : ".")).join("");
    lines.push(`${i.toString(16).padStart(4, "0")}  ${hex}  ${ascii}`);
  }

  return {
    name: f.name,
    size: f.size,
    mime: f.type || "unknown",
    detected: hit ? `${hit[1]} (.${hit[2]})` : "Text / Unrecognized binary",
    entropy: `${entropy} bits/byte`,
    sha256: f.size <= 50 * 1024 * 1024 ? sha256 : "(Skipped >50 MB)",
    hexDump: lines.join("\n"),
  };
}

function FileInspector({ initialFiles }: { initialFiles?: File[] }) {
  const [info, setInfo] = useState<FileInfo | null>(null);

  const inspect = async (f: File) => {
    setInfo(await analyzeFile(f));
  };

  useEffect(() => {
    const f = initialFiles?.[0];
    if (!f) return;
    let live = true;
    analyzeFile(f).then((res) => {
      if (live) setInfo(res);
    });
    return () => {
      live = false;
    };
  }, [initialFiles]);

  return (
    <div className="flex flex-col gap-4">
      <input
        type="file"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void inspect(f);
        }}
        className="text-[12px] text-muted-foreground file:mr-2 file:rounded-md file:border file:border-border file:bg-secondary file:px-3 file:py-1.5 file:text-foreground"
      />
      {info && (
        <>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Magic Signature" value={info.detected} />
            <StatCard label="File Size" value={formatBytes(info.size)} />
            <StatCard label="Reported MIME" value={<span className="block truncate font-mono text-[13px]" title={info.mime}>{info.mime}</span>} />
            <StatCard label="Entropy" value={info.entropy} sub=">7.5 = compressed/encrypted" />
          </div>
          <Field label="SHA-256" aside={<CopyButton text={info.sha256} />}>
            <input readOnly value={info.sha256} className={monoCls} />
          </Field>
          <Field label="Header Hex & ASCII Dump (first 128 bytes)" aside={<CopyButton text={info.hexDump} />}>
            <pre className={`${monoCls} overflow-x-auto`}>{info.hexDump}</pre>
          </Field>
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 4. Duplicate File Finder                                            */
/* ------------------------------------------------------------------ */

function DuplicateFileFinder() {
  const [groups, setGroups] = useState<Array<{ hash: string; size: number; names: string[] }>>([]);
  const [totalChecked, setTotalChecked] = useState(0);
  const [busy, setBusy] = useState(false);

  const scan = async (list: FileList | null) => {
    if (!list?.length) return;
    setBusy(true);
    try {
      const map = new Map<string, { size: number; names: string[] }>();
      for (const f of Array.from(list)) {
        const digest = await crypto.subtle.digest("SHA-256", await f.arrayBuffer());
        const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
        const entry = map.get(hash) ?? { size: f.size, names: [] };
        entry.names.push(f.name);
        map.set(hash, entry);
      }
      setTotalChecked(list.length);
      setGroups([...map.entries()].filter(([, v]) => v.names.length > 1).map(([hash, v]) => ({ hash, ...v })));
    } finally {
      setBusy(false);
    }
  };

  const wasted = groups.reduce((sum, g) => sum + g.size * (g.names.length - 1), 0);

  return (
    <div className="flex flex-col gap-4">
      <input
        type="file"
        multiple
        onChange={(e) => void scan(e.target.files)}
        className="text-[12px] text-muted-foreground file:mr-2 file:rounded-md file:border file:border-border file:bg-secondary file:px-3 file:py-1.5 file:text-foreground"
      />
      {busy && <p className="text-[13px] text-muted-foreground">Hashing files locally with SHA-256…</p>}
      {totalChecked > 0 && !busy && (
        <>
          <div className="grid grid-cols-3 gap-2.5">
            <StatCard label="Files Checked" value={totalChecked} />
            <StatCard label="Duplicate Groups" value={groups.length} />
            <StatCard label="Duplicate Space" value={formatBytes(wasted)} />
          </div>
          {groups.length === 0 ? (
            <p className="text-[13px] font-medium text-success">No byte-identical duplicate files found.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {groups.map((g) => (
                <li key={g.hash} className="rounded-xl border border-border bg-background p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted-foreground">
                    <span className="truncate font-mono">{g.hash.slice(0, 16)}…</span>
                    <span className="shrink-0">{formatBytes(g.size)} each · {g.names.length} copies</span>
                  </div>
                  <p className="mt-1 break-words text-[13px] font-medium text-foreground">{g.names.join(", ")}</p>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 5. Batch File Renamer (ZIP download)                                */
/* ------------------------------------------------------------------ */

function BatchFileRename() {
  const [files, setFiles] = useState<File[]>([]);
  const [prefix, setPrefix] = useState("");
  const [suffix, setSuffix] = useState("");
  const [find, setFind] = useState("");
  const [replace, setReplace] = useState("");
  const [numbering, setNumbering] = useState(true);
  const [lowercase, setLowercase] = useState(false);
  const [busy, setBusy] = useState(false);

  const renamed = useMemo(() => {
    return files.map((f, i) => {
      const dot = f.name.lastIndexOf(".");
      let base = dot > 0 ? f.name.slice(0, dot) : f.name;
      const ext = dot > 0 ? f.name.slice(dot) : "";
      if (find) base = base.split(find).join(replace);
      if (lowercase) base = base.toLowerCase().replace(/\s+/g, "-");
      const num = numbering ? `_${String(i + 1).padStart(3, "0")}` : "";
      return { file: f, nextName: `${prefix}${base}${suffix}${num}${ext}` };
    });
  }, [files, prefix, suffix, find, replace, numbering, lowercase]);

  const downloadZip = async () => {
    if (!renamed.length) return;
    setBusy(true);
    try {
      const JSZip = (await import("jszip")).default;
      const zip = new JSZip();
      for (const item of renamed) {
        zip.file(item.nextName, await item.file.arrayBuffer());
      }
      const blob = await zip.generateAsync({ type: "blob" });
      downloadBlob(blob, "renamed-files.zip");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <input
        type="file"
        multiple
        onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
        className="text-[12px] text-muted-foreground file:mr-2 file:rounded-md file:border file:border-border file:bg-secondary file:px-3 file:py-1.5 file:text-foreground"
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Prefix"><input value={prefix} onChange={(e) => setPrefix(e.target.value)} placeholder="e.g. project-" className={fieldCls} /></Field>
        <Field label="Suffix"><input value={suffix} onChange={(e) => setSuffix(e.target.value)} placeholder="e.g. -final" className={fieldCls} /></Field>
        <Field label="Find text"><input value={find} onChange={(e) => setFind(e.target.value)} className={fieldCls} /></Field>
        <Field label="Replace with"><input value={replace} onChange={(e) => setReplace(e.target.value)} className={fieldCls} /></Field>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="xs" variant={numbering ? "primary" : "secondary"} onClick={() => setNumbering(!numbering)}>
          Numbering (_001): {numbering ? "On" : "Off"}
        </Button>
        <Button size="xs" variant={lowercase ? "primary" : "secondary"} onClick={() => setLowercase(!lowercase)}>
          Lowercase & slug: {lowercase ? "On" : "Off"}
        </Button>
      </div>
      {renamed.length > 0 && (
        <>
          <ul className="max-h-56 divide-y divide-border overflow-auto rounded-xl border border-border bg-background text-[12px]">
            {renamed.map((r, i) => (
              <li key={i} className="flex items-center justify-between gap-2 px-3 py-1.5 font-mono">
                <span className="min-w-0 flex-1 truncate text-muted-foreground" title={r.file.name}>{r.file.name}</span>
                <span className="shrink-0 text-muted-foreground">→</span>
                <span className="min-w-0 flex-1 truncate text-right font-semibold text-foreground" title={r.nextName}>{r.nextName}</span>
              </li>
            ))}
          </ul>
          <div className="flex justify-end">
            <Button size="sm" variant="primary" disabled={busy} onClick={downloadZip}>
              {busy ? "Zipping…" : `Download ${renamed.length} Renamed Files (.zip)`}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

export const DATA_MORE_PANEL_TOOLS = {
  "csv-studio": CsvStudio,
  "mock-data-generator": MockDataGenerator,
  "file-inspector": FileInspector,
  "duplicate-file-finder": DuplicateFileFinder,
  "batch-file-rename": BatchFileRename,
};
