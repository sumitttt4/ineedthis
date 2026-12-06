"use client";

/**
 * Lock a file with a password, merge videos, open RAR/7z archives, make WhatsApp chat links,
 * and split/join big files. All of it runs in the browser: nothing is uploaded.
 */

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Button from "@/components/_ui/button";
import { formatBytes } from "@/lib/utils";
import { CopyButton, ErrorBanner, Field, Segmented, StatCard, downloadBlob, fieldCls } from "./panel-shared";

/* ------------------------------------------------------------------ */
/* Shared: a simple file picker that also takes drops                  */
/* ------------------------------------------------------------------ */

function FilePick({
  onFiles,
  multiple = false,
  accept,
  title,
  hint,
  disabled,
}: {
  onFiles: (files: File[]) => void;
  multiple?: boolean;
  accept?: string;
  title: ReactNode;
  hint?: ReactNode;
  disabled?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled}
      onClick={() => !disabled && ref.current?.click()}
      onKeyDown={(e) => {
        if (disabled) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          ref.current?.click();
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (disabled) return;
        const list = Array.from(e.dataTransfer.files ?? []);
        if (list.length) onFiles(multiple ? list : list.slice(0, 1));
      }}
      className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed p-6 text-center outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary/50 ${
        over ? "border-primary bg-primary/5" : "border-border bg-secondary/40 hover:border-primary/50"
      } ${disabled ? "pointer-events-none opacity-60" : ""}`}
    >
      <input
        ref={ref}
        type="file"
        multiple={multiple}
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const list = Array.from(e.target.files ?? []);
          if (list.length) onFiles(list);
          e.target.value = "";
        }}
      />
      <p className="text-[14px] font-semibold text-foreground">{title}</p>
      {hint && <p className="text-[12px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

const stripExt = (name: string) => name.replace(/\.[^.]+$/, "");

/* ------------------------------------------------------------------ */
/* 1. Lock a file with a password (AES-256-GCM, PBKDF2)               */
/* ------------------------------------------------------------------ */

const LOCK_MAGIC = new TextEncoder().encode("INTLOCK1");
const PBKDF2_ITERATIONS = 600_000;
const LOCK_WARN_BYTES = 1024 * 1024 * 1024;

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>, usage: KeyUsage) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: PBKDF2_ITERATIONS },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    [usage],
  );
}

async function isLockedFile(file: File): Promise<boolean> {
  const head = new Uint8Array(await file.slice(0, LOCK_MAGIC.length).arrayBuffer());
  return head.length === LOCK_MAGIC.length && head.every((b, i) => b === LOCK_MAGIC[i]);
}

/** Layout: magic(8) | salt(16) | iv(12) | AES-GCM( u32 headerLen | header JSON | file bytes ). */
async function lockFile(file: File, password: string): Promise<Blob> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, "encrypt");
  const header = new TextEncoder().encode(JSON.stringify({ name: file.name, type: file.type, size: file.size }));
  const body = new Uint8Array(4 + header.length + file.size);
  new DataView(body.buffer).setUint32(0, header.length);
  body.set(header, 4);
  body.set(new Uint8Array(await file.arrayBuffer()), 4 + header.length);
  const sealed = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, body);
  return new Blob([LOCK_MAGIC, salt, iv, sealed], { type: "application/octet-stream" });
}

async function unlockFile(file: File, password: string): Promise<{ blob: Blob; name: string }> {
  const all = new Uint8Array(await file.arrayBuffer());
  const off = LOCK_MAGIC.length;
  const salt = all.slice(off, off + 16);
  const iv = all.slice(off + 16, off + 28);
  const key = await deriveKey(password, salt, "decrypt");
  let plain: ArrayBuffer;
  try {
    plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, all.subarray(off + 28));
  } catch {
    throw new Error("That password doesn't match this file.");
  }
  const view = new DataView(plain);
  const headerLen = view.getUint32(0);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(plain, 4, headerLen))) as { name?: string; type?: string };
  const name = header.name || stripExt(file.name) || "unlocked-file";
  return { blob: new Blob([new Uint8Array(plain, 4 + headerLen)], { type: header.type || "application/octet-stream" }), name };
}

function passwordStrength(pw: string): { label: string; tone: string } {
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  if (pw.length < 6) return { label: "Too short", tone: "text-destructive" };
  if (score <= 2) return { label: "Weak", tone: "text-destructive" };
  if (score === 3) return { label: "Okay", tone: "text-warning" };
  return { label: "Strong", tone: "text-success" };
}

function FileLock({ initialFiles }: { initialFiles?: File[] }) {
  const [file, setFile] = useState<File | null>(initialFiles?.[0] ?? null);
  const [locked, setLocked] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  // Is the chosen file one we locked earlier? Then this becomes "unlock".
  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    void isLockedFile(file).then((v) => !cancelled && setLocked(v));
    return () => {
      cancelled = true;
    };
  }, [file]);

  const choose = (f: File | undefined) => {
    if (!f) return;
    setFile(f);
    setLocked(false);
    setError("");
    setDone("");
    setPassword("");
    setConfirm("");
  };

  const strength = passwordStrength(password);
  const canLock = !!file && password.length >= 6 && password === confirm;
  const canUnlock = !!file && password.length > 0;

  const run = async () => {
    if (!file) return;
    setBusy(true);
    setError("");
    setDone("");
    // Let the "working" state paint before the key derivation blocks for a moment.
    await new Promise((r) => setTimeout(r, 30));
    try {
      if (locked) {
        const { blob, name } = await unlockFile(file, password);
        downloadBlob(blob, name);
        setDone(`Unlocked. "${name}" is downloading.`);
      } else {
        const blob = await lockFile(file, password);
        downloadBlob(blob, `${file.name}.locked`);
        setDone(`Locked. "${file.name}.locked" is downloading. Keep the password safe: without it the file can't be opened.`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <FilePick
        onFiles={(fs) => choose(fs[0])}
        disabled={busy}
        title={file ? file.name : "Choose any file to lock, or a .locked file to open"}
        hint={file ? `${formatBytes(file.size)} · ${locked ? "Locked file" : "Will be locked"}` : "Photos, PDFs, documents, anything."}
      />

      {file && (
        <>
          {file.size > LOCK_WARN_BYTES && (
            <p className="text-[12px] text-muted-foreground">This is a big file. Locking it needs about twice its size in free memory.</p>
          )}
          <Field label={locked ? "Password" : "Choose a password"} htmlFor="lock-pw" aside={!locked && password ? <span className={`text-[11px] font-medium ${strength.tone}`}>{strength.label}</span> : null}>
            <div className="flex gap-2">
              <input
                id="lock-pw"
                type={show ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={locked ? "current-password" : "new-password"}
                className={`${fieldCls} h-9 py-0`}
                onKeyDown={(e) => e.key === "Enter" && (locked ? canUnlock : canLock) && void run()}
              />
              <Button size="sm" variant="secondary" onClick={() => setShow((s) => !s)} aria-pressed={show}>
                {show ? "Hide" : "Show"}
              </Button>
            </div>
          </Field>
          {!locked && (
            <Field label="Type it again" htmlFor="lock-pw2">
              <input
                id="lock-pw2"
                type={show ? "text" : "password"}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="new-password"
                className={`${fieldCls} h-9 py-0`}
                onKeyDown={(e) => e.key === "Enter" && canLock && void run()}
              />
              {confirm && confirm !== password && <span className="text-[11px] text-destructive">The two passwords don&apos;t match.</span>}
            </Field>
          )}
          <Button variant="primary" onClick={() => void run()} disabled={busy || !(locked ? canUnlock : canLock)}>
            {busy ? (locked ? "Unlocking…" : "Locking…") : locked ? "Unlock file" : "Lock file"}
          </Button>
          <p className="text-[11.5px] text-muted-foreground">
            Uses AES-256 encryption. We never see your file or password, so we can&apos;t recover a forgotten password.
            Open a locked file here again with the same password.
          </p>
        </>
      )}
      <ErrorBanner message={error} />
      {done && <p role="status" className="rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-[12.5px] text-foreground">{done}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Merge videos (ffmpeg.wasm)                                       */
/* ------------------------------------------------------------------ */

interface Probe {
  width: number;
  height: number;
  hasAudio: boolean;
  duration: number;
}

function parseProbe(log: string): Probe {
  const size = /Stream #.*Video:.*?(\d{2,5})x(\d{2,5})/.exec(log);
  const dur = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(log);
  const rot = /rotate\s*:\s*(-?\d+)|rotation of (-?\d+)/.exec(log);
  let width = size ? Number(size[1]) : 1280;
  let height = size ? Number(size[2]) : 720;
  const angle = rot ? Math.abs(Number(rot[1] ?? rot[2])) : 0;
  if (angle === 90 || angle === 270) [width, height] = [height, width];
  return {
    width,
    height,
    hasAudio: /Stream #.*Audio:/.test(log),
    duration: dur ? Number(dur[1]) * 3600 + Number(dur[2]) * 60 + Number(dur[3]) : 0,
  };
}

/** Fit inside 1920 on the long side and keep both sides even (x264 needs that). */
function outputSize(p: Probe): [number, number] {
  const scale = Math.min(1, 1920 / Math.max(p.width, p.height));
  const even = (n: number) => Math.max(2, Math.round((n * scale) / 2) * 2);
  return [even(p.width), even(p.height)];
}

function VideoMerge({ initialFiles }: { initialFiles?: File[] }) {
  const [clips, setClips] = useState<File[]>(() => (initialFiles ?? []).filter((f) => f.type.startsWith("video/") || /\.(mp4|mov|webm|mkv|m4v|avi)$/i.test(f.name)));
  const [mode, setMode] = useState<"best" | "quick">("best");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [percent, setPercent] = useState(-1);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ url: string; name: string; size: number } | null>(null);

  useEffect(() => () => {
    if (result) URL.revokeObjectURL(result.url);
  }, [result]);

  const total = clips.reduce((s, f) => s + f.size, 0);
  const move = (i: number, d: -1 | 1) =>
    setClips((list) => {
      const next = [...list];
      const j = i + d;
      if (j < 0 || j >= next.length) return list;
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const merge = async () => {
    if (clips.length < 2) return;
    setBusy(true);
    setError("");
    setResult(null);
    setPercent(-1);
    const { ffmpegManager } = await import("@/engines/media/media-engine");
    const names: string[] = [];
    try {
      setStatus("Loading the video engine (first time takes a moment)…");
      const ff = await ffmpegManager.ensureLoaded();
      const probes: Probe[] = [];
      for (let i = 0; i < clips.length; i++) {
        setStatus(`Reading clip ${i + 1} of ${clips.length}…`);
        const ext = (clips[i].name.split(".").pop() || "mp4").toLowerCase();
        const name = `clip${i}.${ext}`;
        await ffmpegManager.writeFile(name, clips[i]);
        names.push(name);
        if (mode === "best") {
          const lines: string[] = [];
          const onLog = ({ message }: { message: string }) => lines.push(message);
          ff.on("log", onLog);
          try {
            await ff.exec(["-hide_banner", "-i", name]); // exits non-zero by design: it only prints info
          } finally {
            ff.off("log", onLog);
          }
          probes.push(parseProbe(lines.join("\n")));
        }
      }

      const firstExt = names[0].split(".").pop() || "mp4";
      const outName = mode === "quick" ? `merged.${firstExt}` : "merged.mp4";
      const totalDur = probes.reduce((s, p) => s + p.duration, 0);
      const onProgress = ({ message }: { message: string }) => {
        const m = /time=(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(message);
        if (!m || !totalDur) return;
        const t = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
        setPercent(Math.min(99, Math.round((t / totalDur) * 100)));
      };

      let args: string[];
      if (mode === "quick") {
        const list = names.map((n) => `file '${n}'`).join("\n");
        await ff.writeFile("list.txt", new TextEncoder().encode(list));
        names.push("list.txt");
        args = ["-f", "concat", "-safe", "0", "-i", "list.txt", "-c", "copy", "-movflags", "+faststart", "-y", outName];
        setStatus("Joining clips…");
      } else {
        const [w, h] = outputSize(probes[0]);
        const inputs: string[] = [];
        names.forEach((n) => inputs.push("-i", n));
        const parts: string[] = [];
        let extra = names.length;
        const silent: string[] = [];
        probes.forEach((p, i) => {
          parts.push(
            `[${i}:v]scale=${w}:${h}:force_original_aspect_ratio=decrease,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30,format=yuv420p[v${i}]`,
          );
          if (p.hasAudio) {
            parts.push(`[${i}:a]aformat=sample_rates=44100:channel_layouts=stereo[a${i}]`);
          } else {
            silent.push("-f", "lavfi", "-t", String(Math.max(0.1, p.duration || 1)), "-i", "anullsrc=r=44100:cl=stereo");
            parts.push(`[${extra}:a]anull[a${i}]`);
            extra++;
          }
        });
        const chain = probes.map((_, i) => `[v${i}][a${i}]`).join("");
        parts.push(`${chain}concat=n=${probes.length}:v=1:a=1[v][a]`);
        args = [
          ...inputs,
          ...silent,
          "-filter_complex", parts.join(";"),
          "-map", "[v]", "-map", "[a]",
          "-c:v", "libx264", "-preset", "veryfast", "-crf", "23",
          "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-y", outName,
        ];
        setStatus(`Merging ${clips.length} clips into one ${w}×${h} video…`);
      }

      ff.on("log", onProgress);
      try {
        await ffmpegManager.exec(args);
      } finally {
        ff.off("log", onProgress);
      }
      const data = await ffmpegManager.readFile(outName);
      names.push(outName);
      const mime = outName.endsWith(".webm") ? "video/webm" : outName.endsWith(".mov") ? "video/quicktime" : "video/mp4";
      const blob = new Blob([new Uint8Array(data)], { type: mime });
      setResult({ url: URL.createObjectURL(blob), name: `${stripExt(clips[0].name)}_merged.${outName.split(".").pop()}`, size: blob.size });
      setStatus("");
      setPercent(100);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Merging failed.";
      setError(
        mode === "quick"
          ? `Quick join didn't work for these clips (${msg}). They probably come from different cameras or apps. Try "Best quality" instead.`
          : msg,
      );
      setStatus("");
    } finally {
      for (const n of names) await ffmpegManager.deleteFile(n);
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <FilePick
        multiple
        accept="video/*,.mp4,.mov,.webm,.mkv,.m4v,.avi"
        disabled={busy}
        onFiles={(fs) => setClips((list) => [...list, ...fs])}
        title={clips.length ? "Add more clips" : "Choose the videos to join"}
        hint="Pick two or more. You can change the order below."
      />

      {clips.length > 0 && (
        <ol className="flex flex-col gap-1.5">
          {clips.map((f, i) => (
            <li key={`${f.name}-${f.size}-${f.lastModified}-${i}`} className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2">
              <span className="w-5 text-[12px] tabular-nums text-muted-foreground">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate text-[13px] text-foreground" title={f.name}>{f.name}</span>
              <span className="text-[11.5px] tabular-nums text-muted-foreground">{formatBytes(f.size)}</span>
              <Button size="xs" variant="ghost" aria-label={`Move ${f.name} up`} disabled={busy || i === 0} onClick={() => move(i, -1)}>↑</Button>
              <Button size="xs" variant="ghost" aria-label={`Move ${f.name} down`} disabled={busy || i === clips.length - 1} onClick={() => move(i, 1)}>↓</Button>
              <Button size="xs" variant="ghost" aria-label={`Remove ${f.name}`} disabled={busy} onClick={() => setClips((l) => l.filter((_, j) => j !== i))}>✕</Button>
            </li>
          ))}
        </ol>
      )}

      {clips.length > 0 && (
        <Field label="How to join">
          <Segmented
            label="How to join"
            value={mode}
            onChange={setMode}
            options={[
              { value: "best", label: "Best quality (works with any clips)" },
              { value: "quick", label: "Quick (clips from the same phone or app)" },
            ]}
          />
        </Field>
      )}
      {total > 1.5 * 1024 * 1024 * 1024 && (
        <p className="text-[12px] text-muted-foreground">These clips add up to {formatBytes(total)}. Very large videos may run out of browser memory.</p>
      )}

      <Button variant="primary" onClick={() => void merge()} disabled={busy || clips.length < 2}>
        {busy ? "Merging…" : clips.length < 2 ? "Add at least 2 videos" : `Merge ${clips.length} videos`}
      </Button>

      {busy && (
        <div className="flex flex-col gap-1.5" role="status">
          <p className="text-[12.5px] text-muted-foreground">{status}</p>
          {percent >= 0 && (
            <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
              <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${percent}%` }} />
            </div>
          )}
        </div>
      )}
      <ErrorBanner message={error} />

      {result && (
        <div className="flex flex-col gap-3">
          <video src={result.url} controls playsInline className="max-h-[360px] w-full rounded-xl bg-black" />
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" onClick={() => fetch(result.url).then((r) => r.blob()).then((b) => downloadBlob(b, result.name))}>
              Download ({formatBytes(result.size)})
            </Button>
            <span className="text-[12px] text-muted-foreground">{result.name}</span>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Open RAR / 7z / TAR / ISO (7-Zip compiled to WebAssembly)        */
/* ------------------------------------------------------------------ */

interface Extracted {
  path: string;
  data: Uint8Array;
}

type SevenZipFS = {
  mkdir(path: string): void;
  writeFile(path: string, data: Uint8Array): void;
  readFile(path: string): Uint8Array;
  readdir(path: string): string[];
  stat(path: string): { mode: number };
  isDir(mode: number): boolean;
};

async function extractArchive(file: File, password: string): Promise<Extracted[]> {
  // The ~1.6 MB 7-Zip wasm is emitted by webpack next to this chunk and fetched on first use.
  const { default: SevenZip } = await import("7z-wasm");
  const out: string[] = [];
  const sz = await SevenZip({
    print: (s: string) => out.push(s),
    printErr: (s: string) => out.push(s),
  });
  const fs = sz.FS as unknown as SevenZipFS;
  const ext = (file.name.split(".").pop() || "bin").toLowerCase();
  const inPath = `/archive.${ext}`;
  fs.writeFile(inPath, new Uint8Array(await file.arrayBuffer()));
  fs.mkdir("/out");
  // A dummy password keeps 7-Zip from waiting on stdin when the archive turns out to be locked.
  try {
    sz.callMain(["x", inPath, "-o/out", "-y", "-bd", `-p${password || "no-password-given"}`]);
  } catch {
    /* exit status is read from the log below */
  }
  const log = out.join("\n");

  const files: Extracted[] = [];
  const walk = (dir: string, rel: string) => {
    for (const name of fs.readdir(dir)) {
      if (name === "." || name === "..") continue;
      const full = `${dir}/${name}`;
      const path = rel ? `${rel}/${name}` : name;
      if (fs.isDir(fs.stat(full).mode)) walk(full, path);
      else files.push({ path, data: fs.readFile(full) });
    }
  };
  walk("/out", "");

  if (/Wrong password|Can not open encrypted archive/i.test(log)) {
    throw new Error(password ? "That password is wrong." : "This archive is locked. Type its password and try again.");
  }
  if (!files.length) {
    if (/Can not open the file as archive|Cannot open the file as archive|is not archive/i.test(log)) {
      throw new Error("This doesn't look like an archive we can open.");
    }
    throw new Error("Nothing could be extracted from this archive.");
  }
  return files;
}

function ArchiveExtractor({ initialFiles }: { initialFiles?: File[] }) {
  const [file, setFile] = useState<File | null>(initialFiles?.[0] ?? null);
  const [password, setPassword] = useState("");
  const [needsPassword, setNeedsPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [items, setItems] = useState<Extracted[]>([]);
  const [zipping, setZipping] = useState(false);

  const open = async (f: File | null, pw = password) => {
    if (!f) return;
    setBusy(true);
    setError("");
    setItems([]);
    await new Promise((r) => setTimeout(r, 30));
    try {
      setItems(await extractArchive(f, pw));
      setNeedsPassword(false);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Couldn't open this archive.";
      if (/password|locked/i.test(msg)) setNeedsPassword(true);
      setError(msg);
    } finally {
      setBusy(false);
    }
  };

  const ranInitial = useRef(false);
  useEffect(() => {
    if (ranInitial.current || !initialFiles?.[0]) return;
    ranInitial.current = true;
    void open(initialFiles[0], "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFiles]);

  const totalSize = items.reduce((s, it) => s + it.data.byteLength, 0);
  const saveOne = (it: Extracted) => downloadBlob(new Blob([new Uint8Array(it.data)]), it.path.split("/").pop() || "file");
  const saveZip = async () => {
    if (!file) return;
    setZipping(true);
    try {
      const { zip } = await import("fflate");
      const tree: Record<string, Uint8Array> = {};
      for (const it of items) tree[it.path] = it.data;
      const bytes = await new Promise<Uint8Array>((res, rej) => zip(tree, { level: 0 }, (err, d) => (err ? rej(err) : res(d))));
      downloadBlob(new Blob([new Uint8Array(bytes)], { type: "application/zip" }), `${stripExt(file.name)}.zip`);
    } finally {
      setZipping(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <FilePick
        accept=".rar,.7z,.zip,.tar,.gz,.tgz,.bz2,.xz,.iso,.cab,.001"
        disabled={busy}
        onFiles={(fs) => {
          setFile(fs[0]);
          setPassword("");
          setNeedsPassword(false);
          void open(fs[0], "");
        }}
        title={file ? file.name : "Choose a RAR, 7z, ZIP, TAR or ISO file"}
        hint={file ? formatBytes(file.size) : "We open it right here and let you save what's inside."}
      />

      {needsPassword && file && (
        <Field label="Archive password" htmlFor="arc-pw">
          <div className="flex gap-2">
            <input
              id="arc-pw"
              type="password"
              value={password}
              autoComplete="off"
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && password && void open(file)}
              className={`${fieldCls} h-9 py-0`}
            />
            <Button variant="primary" size="sm" disabled={busy || !password} onClick={() => void open(file)}>Open</Button>
          </div>
        </Field>
      )}

      {busy && <p role="status" className="text-[12.5px] text-muted-foreground">Opening the archive… big files can take a little while.</p>}
      <ErrorBanner message={error} />

      {items.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-2.5">
            <StatCard label="Files inside" value={items.length} />
            <StatCard label="Total size" value={formatBytes(totalSize)} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void saveZip()} disabled={zipping}>
              {zipping ? "Preparing ZIP…" : "Download everything as ZIP"}
            </Button>
          </div>
          <ul className="flex max-h-[320px] flex-col divide-y divide-border overflow-auto rounded-xl border border-border bg-background">
            {items.map((it) => (
              <li key={it.path} className="flex items-center gap-3 px-3 py-2">
                <span className="min-w-0 flex-1 truncate text-[13px] text-foreground" title={it.path}>{it.path}</span>
                <span className="text-[11.5px] tabular-nums text-muted-foreground">{formatBytes(it.data.byteLength)}</span>
                <Button size="xs" variant="secondary" onClick={() => saveOne(it)}>Save</Button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 4. WhatsApp chat link + QR                                          */
/* ------------------------------------------------------------------ */

const DIAL_CODES: Array<[code: string, country: string, region: string]> = [
  ["91", "India", "IN"], ["1", "United States / Canada", "US"], ["44", "United Kingdom", "GB"], ["971", "UAE", "AE"],
  ["966", "Saudi Arabia", "SA"], ["92", "Pakistan", "PK"], ["880", "Bangladesh", "BD"], ["977", "Nepal", "NP"],
  ["94", "Sri Lanka", "LK"], ["62", "Indonesia", "ID"], ["60", "Malaysia", "MY"], ["65", "Singapore", "SG"],
  ["63", "Philippines", "PH"], ["55", "Brazil", "BR"], ["52", "Mexico", "MX"], ["54", "Argentina", "AR"],
  ["57", "Colombia", "CO"], ["34", "Spain", "ES"], ["351", "Portugal", "PT"], ["33", "France", "FR"],
  ["49", "Germany", "DE"], ["39", "Italy", "IT"], ["31", "Netherlands", "NL"], ["7", "Russia", "RU"],
  ["90", "Turkey", "TR"], ["20", "Egypt", "EG"], ["234", "Nigeria", "NG"], ["254", "Kenya", "KE"],
  ["27", "South Africa", "ZA"], ["61", "Australia", "AU"], ["64", "New Zealand", "NZ"], ["81", "Japan", "JP"],
  ["82", "South Korea", "KR"], ["86", "China", "CN"], ["852", "Hong Kong", "HK"], ["84", "Vietnam", "VN"],
  ["66", "Thailand", "TH"],
];

function guessDialCode(): string {
  if (typeof navigator === "undefined") return "91";
  for (const lang of navigator.languages ?? [navigator.language]) {
    const region = lang.split("-")[1]?.toUpperCase();
    const hit = DIAL_CODES.find((d) => d[2] === region);
    if (hit) return hit[0];
  }
  return "91";
}

function WhatsappLink() {
  const [dial, setDial] = useState(guessDialCode);
  const [number, setNumber] = useState("");
  const [message, setMessage] = useState("");
  const [qr, setQr] = useState("");

  const digits = number.replace(/\D/g, "").replace(/^0+/, "");
  const link = useMemo(() => {
    const target = digits ? `${dial}${digits}` : "";
    const text = message.trim() ? `?text=${encodeURIComponent(message.trim())}` : "";
    return `https://wa.me/${target}${text}`;
  }, [dial, digits, message]);
  const tooShort = digits.length > 0 && digits.length < 6;

  useEffect(() => {
    let cancelled = false;
    void import("qrcode").then((QR) =>
      QR.toDataURL(link, { margin: 1, width: 512, errorCorrectionLevel: "M" }).then((url) => !cancelled && setQr(url)),
    );
    return () => {
      cancelled = true;
    };
  }, [link]);

  return (
    <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_220px]">
      <div className="flex flex-col gap-4">
        <Field label="WhatsApp number" htmlFor="wa-num">
          <div className="flex gap-2">
            <select aria-label="Country code" value={dial} onChange={(e) => setDial(e.target.value)} className={`${fieldCls} h-9 w-[7.5rem] py-0`}>
              {DIAL_CODES.map(([code, country]) => (
                <option key={`${code}-${country}`} value={code}>+{code} {country}</option>
              ))}
            </select>
            <input
              id="wa-num"
              inputMode="tel"
              autoComplete="tel-national"
              placeholder="98765 43210"
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              className={`${fieldCls} h-9 py-0`}
            />
          </div>
          <span className="text-[11.5px] text-muted-foreground">
            {tooShort ? "That number looks too short." : "Leave it empty and people can pick who to send the message to."}
          </span>
        </Field>
        <Field label="Message (optional)" htmlFor="wa-msg" aside={<span className="text-[11px] tabular-nums text-muted-foreground">{message.length}</span>}>
          <textarea
            id="wa-msg"
            rows={4}
            placeholder="Hi! I saw your shop online and wanted to ask…"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className={fieldCls}
          />
        </Field>
        <Field label="Your link" aside={<CopyButton text={link} label="Copy link" />}>
          <input readOnly value={link} onFocus={(e) => e.target.select()} className={`${fieldCls} h-9 py-0 font-mono text-[12.5px]`} />
        </Field>
        <div className="flex flex-wrap gap-2">
          <a
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-[13px] font-medium text-primary-foreground transition-transform active:scale-[0.97]"
          >
            Test in WhatsApp
          </a>
        </div>
      </div>
      <div className="flex flex-col items-center gap-2">
        {qr ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={qr} alt="QR code that opens this WhatsApp chat" className="size-[200px] rounded-xl border border-border bg-white p-2" />
        ) : (
          <div className="size-[200px] animate-pulse rounded-xl bg-muted" />
        )}
        <p className="text-center text-[11.5px] text-muted-foreground">Print it on a poster or card. Scanning it opens the chat.</p>
        <Button size="sm" variant="secondary" disabled={!qr} onClick={() => fetch(qr).then((r) => r.blob()).then((b) => downloadBlob(b, "whatsapp-qr.png"))}>
          Download QR
        </Button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 5. Split a big file into parts / join parts back                    */
/* ------------------------------------------------------------------ */

const MB = 1024 * 1024;
const SIZE_PRESETS: Array<{ value: string; label: string; bytes: number }> = [
  { value: "10", label: "10 MB", bytes: 10 * MB },
  { value: "20", label: "20 MB (email)", bytes: 20 * MB },
  { value: "25", label: "25 MB", bytes: 25 * MB },
  { value: "100", label: "100 MB", bytes: 100 * MB },
  { value: "500", label: "500 MB", bytes: 500 * MB },
  { value: "custom", label: "Other", bytes: 0 },
];
const PART_RE = /\.(\d{3})$/;

function FileSplitter({ initialFiles }: { initialFiles?: File[] }) {
  const [mode, setMode] = useState<"split" | "join">(() => (initialFiles?.[0] && PART_RE.test(initialFiles[0].name) ? "join" : "split"));
  const [file, setFile] = useState<File | null>(() => (initialFiles?.[0] && !PART_RE.test(initialFiles[0].name) ? initialFiles[0] : null));
  const [parts, setParts] = useState<File[]>(() => (initialFiles ?? []).filter((f) => PART_RE.test(f.name)));
  const [preset, setPreset] = useState("20");
  const [customMb, setCustomMb] = useState("50");
  const [error, setError] = useState("");
  const [zipping, setZipping] = useState(false);

  const partBytes = preset === "custom" ? Math.max(1, Number(customMb) || 0) * MB : SIZE_PRESETS.find((p) => p.value === preset)!.bytes;
  const pieces = useMemo(() => {
    if (!file) return [];
    const count = Math.max(1, Math.ceil(file.size / partBytes));
    if (count > 999) return [];
    return Array.from({ length: count }, (_, i) => ({
      name: `${file.name}.${String(i + 1).padStart(3, "0")}`,
      blob: file.slice(i * partBytes, Math.min(file.size, (i + 1) * partBytes)),
    }));
  }, [file, partBytes]);

  const sortedParts = useMemo(
    () => [...parts].sort((a, b) => Number(PART_RE.exec(a.name)?.[1] ?? 0) - Number(PART_RE.exec(b.name)?.[1] ?? 0)),
    [parts],
  );
  const joinProblem = useMemo(() => {
    if (!sortedParts.length) return "";
    const base = sortedParts[0].name.replace(PART_RE, "");
    if (sortedParts.some((p) => !PART_RE.test(p.name))) return "Some files aren't numbered parts (like .001, .002).";
    if (sortedParts.some((p) => p.name.replace(PART_RE, "") !== base)) return "These parts come from different files.";
    const nums = sortedParts.map((p) => Number(PART_RE.exec(p.name)![1]));
    for (let i = 0; i < nums.length; i++) {
      if (nums[i] !== i + 1) return `Part ${String(i + 1).padStart(3, "0")} is missing.`;
    }
    return "";
  }, [sortedParts]);

  const zipAll = async () => {
    if (!file) return;
    setZipping(true);
    setError("");
    try {
      const { zip } = await import("fflate");
      const tree: Record<string, Uint8Array> = {};
      for (const p of pieces) tree[p.name] = new Uint8Array(await p.blob.arrayBuffer());
      const bytes = await new Promise<Uint8Array>((res, rej) => zip(tree, { level: 0 }, (err, d) => (err ? rej(err) : res(d))));
      downloadBlob(new Blob([new Uint8Array(bytes)], { type: "application/zip" }), `${file.name}.parts.zip`);
    } catch {
      setError("Not enough memory to zip all parts. Save them one by one instead.");
    } finally {
      setZipping(false);
    }
  };

  const join = () => {
    if (!sortedParts.length || joinProblem) return;
    downloadBlob(new Blob(sortedParts), sortedParts[0].name.replace(PART_RE, ""));
  };

  return (
    <div className="flex flex-col gap-4">
      <Segmented
        label="Split or join"
        value={mode}
        onChange={(v) => {
          setMode(v);
          setError("");
        }}
        options={[
          { value: "split", label: "Split a file" },
          { value: "join", label: "Join parts back" },
        ]}
      />

      {mode === "split" ? (
        <>
          <FilePick
            onFiles={(fs) => setFile(fs[0])}
            title={file ? file.name : "Choose a big file to split"}
            hint={file ? formatBytes(file.size) : "Any file: videos, backups, ZIPs, anything."}
          />
          <Field label="Size of each part">
            <Segmented label="Size of each part" value={preset} onChange={setPreset} options={SIZE_PRESETS.map(({ value, label }) => ({ value, label }))} />
          </Field>
          {preset === "custom" && (
            <Field label="Part size in MB" htmlFor="split-mb">
              <input id="split-mb" type="number" min={1} inputMode="numeric" value={customMb} onChange={(e) => setCustomMb(e.target.value)} className={`${fieldCls} h-9 w-32 py-0`} />
            </Field>
          )}
          {file && pieces.length === 0 && <ErrorBanner message="That would make more than 999 parts. Choose a bigger part size." />}
          {file && pieces.length > 0 && (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                <StatCard label="Parts" value={pieces.length} />
                <StatCard label="Each part up to" value={formatBytes(partBytes)} />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" onClick={() => void zipAll()} disabled={zipping || file.size > 1024 * MB}>
                  {zipping ? "Preparing ZIP…" : "Download all parts as ZIP"}
                </Button>
              </div>
              {file.size > 1024 * MB && <p className="text-[12px] text-muted-foreground">For files over 1 GB, save the parts one by one.</p>}
              <ul className="flex max-h-[280px] flex-col divide-y divide-border overflow-auto rounded-xl border border-border bg-background">
                {pieces.map((p) => (
                  <li key={p.name} className="flex items-center gap-3 px-3 py-2">
                    <span className="min-w-0 flex-1 truncate text-[13px] text-foreground">{p.name}</span>
                    <span className="text-[11.5px] tabular-nums text-muted-foreground">{formatBytes(p.blob.size)}</span>
                    <Button size="xs" variant="secondary" onClick={() => downloadBlob(p.blob, p.name)}>Save</Button>
                  </li>
                ))}
              </ul>
              <p className="text-[11.5px] text-muted-foreground">
                To put the file back together, open this tool, choose &quot;Join parts back&quot; and select all the parts.
              </p>
            </>
          )}
        </>
      ) : (
        <>
          <FilePick
            multiple
            onFiles={(fs) => setParts((list) => [...list, ...fs.filter((f) => !list.some((p) => p.name === f.name))])}
            title={parts.length ? "Add more parts" : "Choose all the parts (.001, .002, …)"}
            hint="Select them all at once. The order is worked out for you."
          />
          {sortedParts.length > 0 && (
            <>
              <ul className="flex max-h-[240px] flex-col divide-y divide-border overflow-auto rounded-xl border border-border bg-background">
                {sortedParts.map((p) => (
                  <li key={p.name} className="flex items-center gap-3 px-3 py-2">
                    <span className="min-w-0 flex-1 truncate text-[13px] text-foreground">{p.name}</span>
                    <span className="text-[11.5px] tabular-nums text-muted-foreground">{formatBytes(p.size)}</span>
                    <Button size="xs" variant="ghost" aria-label={`Remove ${p.name}`} onClick={() => setParts((l) => l.filter((x) => x !== p))}>✕</Button>
                  </li>
                ))}
              </ul>
              <ErrorBanner message={joinProblem} />
              <Button variant="primary" onClick={join} disabled={!!joinProblem}>
                Join and download {sortedParts[0].name.replace(PART_RE, "")}
              </Button>
            </>
          )}
        </>
      )}
      <ErrorBanner message={error} />
    </div>
  );
}

export const FILE_EXTRA_PANEL_TOOLS = {
  "file-lock": FileLock,
  "video-merge": VideoMerge,
  "archive-extractor": ArchiveExtractor,
  "whatsapp-link": WhatsappLink,
  "file-splitter": FileSplitter,
};
