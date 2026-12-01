"use client";

/**
 * Screenshot Editor: paste, drop or pick a screenshot, then add arrows, boxes, highlights,
 * text and pixelation. Exports a PNG at the original resolution; nothing is uploaded.
 */
import { useEffect, useRef, useState } from "react";
import { ClipboardPaste, Copy, Download, UploadCloud } from "lucide-react";
import Button from "@/components/_ui/button";
import { toast } from "@/components/_ui/toaster";
import { ContinueWith } from "../continue-with";
import type { TaskResult } from "@/lib/types";
import { DEFAULT_SETTINGS, Stage, Toolbar, drawShapes, useEditorKeys, useHistory, type Shape, type ToolSettings } from "./annotate";

const TOOLS = ["select", "arrow", "rect", "highlight", "text", "pen", "pixelate", "whiteout"] as const;

async function decode(file: Blob): Promise<ImageBitmap> {
  if (file instanceof File && (/\.(heic|heif)$/i.test(file.name) || /hei[cf]/i.test(file.type))) {
    const { batchConvertImages } = await import("@/engines/image/image-engine");
    const res = await batchConvertImages([file], { format: "png", quality: 1 });
    return createImageBitmap(res.files[0].data as Blob);
  }
  return createImageBitmap(file);
}

export default function ScreenshotEditor({ initialFiles }: { initialFiles?: File[] }) {
  const [bg, setBg] = useState<ImageBitmap | null>(null);
  const [name, setName] = useState("screenshot");
  const shapes = useHistory<Shape[]>([]);
  const [settings, setSettings] = useState<ToolSettings>(DEFAULT_SETTINGS);
  const [selected, setSelected] = useState<string | null>(null);
  const [result, setResult] = useState<TaskResult | null>(null);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const open = async (file: Blob, fileName = "screenshot.png") => {
    try {
      const bmp = await decode(file);
      setBg(bmp);
      setName(fileName.replace(/\.[^.]+$/, "") || "screenshot");
      shapes.reset([]);
      setSelected(null);
      setResult(null);
    } catch {
      toast("That file isn't an image this browser can open.", { type: "error" });
    }
  };

  // A file handed over from another tool ("Continue with").
  const first = initialFiles?.[0];
  useEffect(() => {
    // One-time load of a file handed over by another tool; `open` only touches setters.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (first) void open(first, first.name);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [first]);

  // Paste a screenshot straight from the clipboard (Ctrl/Cmd+V) anywhere on the page.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && ["INPUT", "TEXTAREA"].includes(el.tagName)) return;
      const item = Array.from(e.clipboardData?.items ?? []).find((i) => i.type.startsWith("image/"));
      const file = item?.getAsFile();
      if (file) {
        e.preventDefault();
        void open(file, "pasted-screenshot.png");
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `open` only touches setters
  }, []);

  const del = () => {
    if (!selected) return;
    shapes.set(shapes.value.filter((s) => s.id !== selected));
    setSelected(null);
  };
  useEditorKeys({ undo: shapes.undo, redo: shapes.redo, del });

  const render = async (): Promise<Blob> => {
    if (!bg) throw new Error("No image");
    const c = document.createElement("canvas");
    c.width = bg.width;
    c.height = bg.height;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(bg, 0, 0);
    drawShapes(ctx, shapes.value, bg.width, bg.height, bg);
    return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Export failed"))), "image/png"));
  };

  const asResult = (blob: Blob): TaskResult => ({ data: blob, filename: `${name}-edited.png`, mimeType: "image/png", durationMs: 0, sizeBytes: blob.size });

  const download = async () => {
    const blob = await render();
    const r = asResult(blob);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = r.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    setResult(r);
  };

  const copy = async () => {
    try {
      const blob = await render();
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      toast("Copied. Paste it into any chat or document.", { type: "success" });
      setResult(asResult(blob));
    } catch {
      toast("Your browser blocked copying images. Use Download.", { type: "error" });
    }
  };

  const pasteButton = async () => {
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const type = item.types.find((t) => t.startsWith("image/"));
        if (type) return void open(await item.getType(type), "pasted-screenshot.png");
      }
      toast("No image on the clipboard. Take a screenshot first, or choose a file.", { type: "info" });
    } catch {
      toast("Press Ctrl+V (or ⌘V) to paste your screenshot.", { type: "info" });
    }
  };

  if (!bg) {
    return (
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const f = e.dataTransfer.files?.[0];
          if (f) void open(f, f.name);
        }}
        className={`flex flex-col items-center gap-3 rounded-xl border-2 border-dashed p-8 text-center transition-colors ${dragging ? "border-primary bg-primary/5" : "border-border bg-secondary/40"}`}
      >
        <input ref={input} type="file" accept="image/*,.heic,.heif" className="hidden" onChange={(e) => e.target.files?.[0] && void open(e.target.files[0], e.target.files[0].name)} />
        <div className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
          <UploadCloud className="size-5" aria-hidden="true" />
        </div>
        <p className="text-[14px] font-semibold text-foreground">Paste a screenshot with Ctrl+V (⌘V on Mac)</p>
        <p className="text-[12px] text-muted-foreground">or drop an image here, or choose one. It stays on your device.</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button size="sm" variant="primary" onClick={pasteButton}>
            <ClipboardPaste className="size-4" aria-hidden="true" />
            Paste from clipboard
          </Button>
          <Button size="sm" variant="secondary" onClick={() => input.current?.click()}>
            Choose image
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <Toolbar
        tools={[...TOOLS]}
        settings={settings}
        onChange={(s) => {
          setSettings(s);
          if (s.tool !== "select") setSelected(null);
        }}
        history={shapes}
        hasSelection={!!selected}
        onDelete={del}
        extra={
          <>
            <Button size="sm" variant="secondary" onClick={copy}>
              <Copy className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">Copy</span>
            </Button>
            <Button size="sm" variant="primary" onClick={download}>
              <Download className="size-4" aria-hidden="true" />
              PNG
            </Button>
          </>
        }
      />
      <div className="flex max-h-[70vh] justify-center overflow-auto rounded-xl border border-border bg-[conic-gradient(var(--color-muted)_25%,transparent_0_50%,var(--color-muted)_0_75%,transparent_0)] bg-[length:16px_16px] p-2">
        <Stage
          background={bg}
          shapes={shapes.value}
          onChange={(next) => {
            shapes.set(next);
            setResult(null);
          }}
          settings={settings}
          selected={selected}
          onSelect={setSelected}
          label={`Screenshot, ${bg.width} by ${bg.height} pixels, with ${shapes.value.length} marks. Use the toolbar to draw.`}
          onNeedText={() => {
            toast("Type your text in the box above first.", { type: "info" });
            document.querySelector<HTMLInputElement>("[data-annotate-text]")?.focus();
          }}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted-foreground">
        <span className="tabular-nums">
          {bg.width} × {bg.height} px · {shapes.value.length} {shapes.value.length === 1 ? "mark" : "marks"}
        </span>
        <button type="button" onClick={() => setBg(null)} className="underline underline-offset-4 hover:text-foreground">
          Open a different image
        </button>
      </div>
      {result && <ContinueWith result={result} fromTool="screenshot-editor" />}
    </div>
  );
}
