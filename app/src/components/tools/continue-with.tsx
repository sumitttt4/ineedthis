"use client";

/**
 * Chain tools without downloading and re-uploading: "Continue with" under a result, and
 * "Recent results" above a tool's file picker. Files travel through the in-browser tray.
 */
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, X } from "lucide-react";
import Button from "@/components/_ui/button";
import { TOOLS } from "./tools-registry";
import { kindOf } from "./result-preview";
import { addToTray, listTray, removeFromTray, subscribeTray, trayQuery, type TrayItem } from "@/lib/file-tray";
import { toolSeo, toolSlug } from "@/lib/tool-pages";
import { formatBytes } from "@/lib/utils";
import type { BatchTaskResult, TaskResult } from "@/lib/types";

type Kind = ReturnType<typeof kindOf>;

/** What each kind of file is most often turned into next, most useful first. */
const NEXT_STEPS: Record<Kind, string[]> = {
  pdf: ["pdf-sign", "pdf-editor", "pdf-fill-form", "pdf-compress", "pdf-merge", "pdf-page-numbers", "pdf-rotate", "pdf-redact", "pdf-watermark", "pdf-organize", "pdf-delete-pages", "pdf-extract-pages", "pdf-split", "pdf-crop", "pdf-metadata", "pdf-colours", "pdf-to-docx", "pdf-to-img", "pdf-flatten", "pdf-to-text", "pdf-ocr", "pdf-to-excel", "pdf-unlock", "pdf-to-pptx", "pdf-compare", "p2p-transfer"],
  image: ["screenshot-editor", "photo-editor", "image-bg-remove", "image-redact", "image-passport", "image-compress-kb", "image-resize", "image-crop", "image-convert", "images-to-pdf", "scan-to-pdf", "pdf-ocr", "image-exif", "image-text", "screenshot-beautify", "image-colors", "image-favicon", "p2p-transfer"],
  video: ["video-compress-mb", "video-trim", "video-to-gif", "audio-extract-convert", "video-mute", "auto-subtitles", "video-speed", "video-rotate", "video-frames", "video-to-mp4", "transcribe-audio", "p2p-transfer"],
  audio: ["audio-trim", "audio-booster", "transcribe-audio", "audio-extract-convert", "auto-subtitles", "p2p-transfer"],
  doc: ["docx-to-pdf", "archive-zip", "p2p-transfer"],
  sheet: ["xlsx-to-pdf", "data-convert", "p2p-transfer"],
  slides: ["archive-zip", "p2p-transfer"],
  zip: ["archive-zip", "file-hash", "p2p-transfer"],
  text: ["md-to-pdf", "data-convert", "file-hash", "p2p-transfer"],
  other: ["file-hash", "archive-zip", "p2p-transfer"],
};

/** Tools that take several files at once. Everything else takes one. */
const MULTI_INPUT = new Set(["pdf-merge", "images-to-pdf", "image-convert", "image-heic", "archive-zip"]);
/** Tools that need more than one file to do anything. */
const NEEDS_SEVERAL = new Set(["pdf-merge"]);

const kindOfFile = (name: string, type: string) => kindOf(name, type);

/** Whether a tool can take this many files of this kind. */
export function toolTakes(toolId: string, kind: Kind, count: number): boolean {
  if (!NEXT_STEPS[kind].includes(toolId)) return false;
  if (count > 1) return MULTI_INPUT.has(toolId);
  return !NEEDS_SEVERAL.has(toolId);
}

const toolName = (id: string) => {
  if (id === "p2p-transfer") return "Send to another device";
  const t = TOOLS.find((x) => x.id === id);
  return t ? toolSeo(t).h1 : id;
};

export function ContinueWith({ result, fromTool }: { result: TaskResult | BatchTaskResult; fromTool: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const files = "files" in result ? result.files : [result];
  const kinds = new Set(files.map((f) => kindOfFile(f.filename, f.mimeType || (f.data as Blob).type)));
  if (kinds.size !== 1 || !files.length) return null;
  const kind = [...kinds][0];
  const fits = NEXT_STEPS[kind].filter((id) => id !== fromTool && toolTakes(id, kind, files.length));
  // The five likeliest edits, plus "send it to another device" whenever that's possible.
  const next = [...fits.filter((id) => id !== "p2p-transfer").slice(0, 5), ...fits.filter((id) => id === "p2p-transfer")];
  if (!next.length) return null;

  const go = async (toolId: string) => {
    setBusy(toolId);
    try {
      const ids = await addToTray(
        files.map((f) => ({ blob: f.data as Blob, name: f.filename })),
        fromTool
      );
      router.push(`/${toolSlug(toolId)}${trayQuery(ids)}`);
    } catch {
      setBusy(null);
    }
  };

  return (
    <nav aria-label="Continue with this file" className="flex flex-col gap-2 rounded-xl border border-border bg-secondary/30 p-3">
      <p className="text-[12px] font-medium text-muted-foreground">
        Continue with {files.length > 1 ? `these ${files.length} files` : "this file"}. It stays on your device.
      </p>
      <ul className="flex flex-wrap gap-1.5">
        {next.map((id) => (
          <li key={id}>
            <Button size="sm" variant="secondary" disabled={!!busy} onClick={() => go(id)}>
              {toolName(id)}
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Earlier results this tool can take, offered above its file picker. */
export function RecentResults({ toolId, onPick }: { toolId: string; onPick: (files: File[]) => void }) {
  const [items, setItems] = useState<TrayItem[]>([]);
  useEffect(() => {
    let live = true;
    const load = () => listTray().then((all) => live && setItems(all));
    load();
    const off = subscribeTray(load);
    return () => {
      live = false;
      off();
    };
  }, []);
  const usable = items.filter((i) => toolTakes(toolId, kindOfFile(i.name, i.type), 1)).slice(0, 4);
  if (!usable.length) return null;

  return (
    <section aria-label="Recent results" className="flex flex-col gap-2">
      <p className="text-[12px] font-medium text-muted-foreground">Use a recent result</p>
      <ul className="flex flex-wrap gap-1.5">
        {usable.map((i) => (
          <li key={i.id} className="flex items-center overflow-hidden rounded-[10px] border border-border bg-card">
            <button
              type="button"
              onClick={() => onPick([new File([i.blob], i.name, { type: i.type, lastModified: i.createdAt })])}
              className="flex min-w-0 max-w-[16rem] items-center gap-2 px-2.5 py-1 text-left text-[12px] outline-none transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring/60"
              title={`${i.name} · from ${toolName(i.fromTool)}`}
            >
              <span className="truncate font-medium text-foreground">{i.name}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground">{formatBytes(i.size)}</span>
            </button>
            <button
              type="button"
              aria-label={`Forget ${i.name}`}
              onClick={() => removeFromTray(i.id)}
              className="flex h-full items-center border-l border-border px-1.5 text-muted-foreground outline-none hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60"
            >
              <X className="size-3" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
