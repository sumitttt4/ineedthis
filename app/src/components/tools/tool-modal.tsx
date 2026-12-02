"use client";

import { fileSizeError } from "@/lib/limits";
import { useMounted } from "@/lib/use-mounted";
import { EXTRA_TOOLS, type ExtraOpts } from "./extra-tools";
import { PANEL_TOOLS, WIDE_TOOLS } from "./panel-tools";
import ResultPreview from "./result-preview";
import { ArrowRight } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import Dialog from "@/components/_ui/dialog";
import Button from "@/components/_ui/button";
import { toast } from "@/components/_ui/toaster";
import { formatBytes, formatDuration } from "@/lib/utils";
import type { ToolDefinition } from "./tools-registry";
import { useLanguage } from "@/components/i18n-provider";
import {
  UploadCloudIcon,
  DownloadIcon,
  RefreshCwIcon,
  PlayIcon,
  CopyIcon,
  ShieldCheckIcon,
} from "@/components/_ui/icons";
import type { TaskResult, BatchTaskResult, TaskProgress } from "@/lib/types";

// Engine imports
import {
  mergePdfs,
  splitPdf,
  compressPdf,
  pdfToImages,
  addWatermark,
  addPageNumbers,
  signPdf,
  redactPdf,
  handlePdfSecurity,
} from "@/engines/pdf/pdf-engine";
import {
  docxToPdf,
  pdfToDocx,
  spreadsheetToPdf,
  markdownToPdf,
  pdfToPptx,
} from "@/engines/pdf/document-engine";
import {
  batchConvertImages,
  compressImageToSize,
  stripExif,
  generatePassportGrid,
  generateFaviconPack,
  resizeImage,
} from "@/engines/image/image-engine";
import {
  compressVideo,
  trimVideo,
  remuxToMp4,
  videoToGif,
  convertAudio,
  boostAudio,
} from "@/engines/media/media-engine";
import { ScreenRecorder } from "@/engines/media/screen-recorder";
import {
  extractArchive,
  createArchive,
  convertData,
  computeFileHashes,
  generateQrCode,
  generateWifiQr,
  generateUpiQr,
  generateVcardQr,
} from "@/engines/data/data-engine";
import { runEngineAction, WORKER_ACTIONS } from "@/lib/run-engine";

export interface ToolModalProps {
  tool: ToolDefinition | null;
  initialFiles?: File[];
  open: boolean;
  onClose: () => void;
  /** Render in the page (tool pages) instead of a dialog. */
  inline?: boolean;
}

/** Built-in tools whose result depends on a choice, so they wait for the button. */
const OPTION_FIRST = new Set([
  "image-passport",
  "image-compress-kb",
  "video-compress-mb",
  "pdf-sign",
  "pdf-unlock",
  "pdf-watermark",
  "pdf-split",
  "pdf-to-img",
  "pdf-merge",
  "video-trim",
  "image-resize",
  "image-convert",
  "image-heic",
  "audio-extract-convert",
  "data-convert",
]);

/** Passport / ID photo sizes, grouped by the size each country uses. */
const PASSPORT_PRESETS: Array<{
  id: string;
  label: string;
  who: string;
  size: "35x45mm" | "2x2inch" | { widthMm: number; heightMm: number };
}> = [
  { id: "35x45", label: "35 × 45 mm", who: "India passport, UK, EU / Schengen, Australia", size: "35x45mm" },
  { id: "2x2", label: "2 × 2 in", who: "USA, India visa & OCI", size: "2x2inch" },
  { id: "50x70", label: "50 × 70 mm", who: "Canada", size: { widthMm: 50, heightMm: 70 } },
  { id: "33x48", label: "33 × 48 mm", who: "China", size: { widthMm: 33, heightMm: 48 } },
];

/** Same frame as Dialog, but laid out in the page flow. */
function InlineFrame({ children, footer }: { children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <section className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-card">
      <div className="p-4 sm:p-6">{children}</div>
      {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border bg-secondary/30 p-4 sm:px-6">{footer}</div>}
    </section>
  );
}

export default function ToolModal({
  tool,
  initialFiles,
  open,
  onClose,
  inline = false,
}: ToolModalProps) {
  const { t, toolText } = useLanguage();
  const [files, setFiles] = useState<File[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<TaskProgress>({
    state: "idle",
    percent: 0,
    message: "Ready",
  });
  const [result, setResult] = useState<TaskResult | BatchTaskResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Tool specific options
  const [targetKb, setTargetKb] = useState<number>(200);
  const [targetMb, setTargetMb] = useState<number>(25);
  const [watermarkText, setWatermarkText] = useState("CONFIDENTIAL");
  const [addNumbers, setAddNumbers] = useState(true);
  const [qrText, setQrText] = useState("https://");
  const [qrFormat, setQrFormat] = useState<"png" | "svg">("png");
  const [qrMode, setQrMode] = useState<"text" | "wifi" | "upi" | "vcard">("text");
  const [wifiSsid, setWifiSsid] = useState("");
  const [wifiPassword, setWifiPassword] = useState("");
  const [upiId, setUpiId] = useState("");
  const [upiName, setUpiName] = useState("");
  const [vcardName, setVcardName] = useState("");
  const [vcardPhone, setVcardPhone] = useState("");
  const [dataTargetFormat, setDataTargetFormat] = useState<"json" | "csv" | "xlsx">("csv");
  const [imageFormat, setImageFormat] = useState<"webp" | "jpg" | "png">("webp");
  const [audioFormat, setAudioFormat] = useState<"mp3" | "wav" | "m4a" | "ogg">("mp3");
  const [hashesResult, setHashesResult] = useState<Record<string, string> | null>(null);
  const [qrPreviewUrl, setQrPreviewUrl] = useState<string | null>(null);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(10);
  const [resizeWidth, setResizeWidth] = useState(1200);
  const [resizeHeight, setResizeHeight] = useState<number | "">("");
  const [resizePercent, setResizePercent] = useState<number | "">("");
  const [pdfPassword, setPdfPassword] = useState("");
  const [pdfSecurityAction, setPdfSecurityAction] = useState<"unlock" | "protect">("unlock");
  const [extraOpts, setExtraOpts] = useState<ExtraOpts>({});
  const [passportSize, setPassportSize] = useState("35x45");
  const [passportCopies, setPassportCopies] = useState<4 | 6 | 8>(6);
  const [passportSheet, setPassportSheet] = useState<"4x6" | "A4">("4x6");
  const mounted = useMounted();
  const extra = tool ? EXTRA_TOOLS[tool.id] : undefined;
  const Panel = tool ? PANEL_TOOLS[tool.id] : undefined;
  /** Tools that wait for options instead of running as soon as a file is chosen. */
  const waitsForOptions = !!extra?.manual || (!!tool && OPTION_FIRST.has(tool.id));
  const [signatureFile, setSignatureFile] = useState<File | null>(null);
  const [signPage, setSignPage] = useState(0);
  const [signX, setSignX] = useState(72);
  const [signY, setSignY] = useState(72);
  const [signW, setSignW] = useState(160);
  const [signH, setSignH] = useState(60);
  const [heicFormat, setHeicFormat] = useState<"jpg" | "png">("jpg");
  const [pdfImgFormat, setPdfImgFormat] = useState<"jpg" | "png">("jpg");
  const [pdfSplitMode, setPdfSplitMode] = useState<"individual" | "half" | "ranges">("individual");
  const [pdfSplitRanges, setPdfSplitRanges] = useState("1-3");

  // Clear stale result when options change so user can re-run immediately.
  const clearResult = () => {
    setResult(null);
    setErrorMsg(null);
  };

  useEffect(() => {
    return () => {
      if (qrPreviewUrl) URL.revokeObjectURL(qrPreviewUrl);
    };
  }, [qrPreviewUrl]);

  // Video Downloader state
  const [videoUrl, setVideoUrl] = useState("");
  const [videoQuality, setVideoQuality] = useState<"1080" | "720" | "480">("1080");
  const [videoFormat, setVideoFormat] = useState<"mp4" | "mp3">("mp4");
  const [isResolvingVideo, setIsResolvingVideo] = useState(false);
  const [videoData, setVideoData] = useState<{
    title: string;
    url: string;
    thumbnail?: string;
    author?: string;
    platform: string;
    format?: string;
    duration?: number | string;
    variants?: Array<{ quality: string; url: string }>;
  } | null>(null);

  const handleDownloadVideo = (selectedUrl?: string, customTitle?: string) => {
    const downloadTarget = selectedUrl || videoData?.url;
    if (!downloadTarget) return;

    const ext = videoData?.format || (videoFormat === "mp3" ? "mp3" : "mp4");
    const rawTitle = customTitle || videoData?.title || "video";
    const filename = `${rawTitle.replace(/[/\\?%*:|"<>]/g, "_")}.${ext}`;

    const proxyUrl = `/api/video-downloader?url=${encodeURIComponent(downloadTarget)}&filename=${encodeURIComponent(filename)}`;

    const a = document.createElement("a");
    a.href = proxyUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    toast(`Downloading ${filename}`, { type: "success" });
  };

  const handleResolveAndDownload = async (urlOverride?: string) => {
    const target = (urlOverride || videoUrl).trim();
    if (!target) return;

    setIsResolvingVideo(true);
    setErrorMsg(null);
    setProgress({ state: "processing", percent: 30, message: "Resolving media stream..." });

    try {
      const res = await fetch("/api/video-downloader", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: target,
          quality: videoQuality,
          isAudioOnly: videoFormat === "mp3",
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to resolve video stream.");
      }

      setVideoData(data);
      toast(`1-Tap: Downloading ${data.title.slice(0, 28)}...`, { type: "success" });
      handleDownloadVideo(data.url, data.title);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Error resolving video.");
      toast("Download error", { description: String(err), type: "error" });
    } finally {
      setIsResolvingVideo(false);
    }
  };

  const handlePasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text && text.startsWith("http")) {
        const trimmed = text.trim();
        setVideoUrl(trimmed);
        toast("Link pasted. Starting your download.");
        handleResolveAndDownload(trimmed);
      } else {
        toast("Clipboard does not contain a URL", { type: "info" });
      }
    } catch {
      toast("Please paste your video link into the box.", { type: "info" });
    }
  };

  // Screen recorder ref
  const recorderRef = useRef<ScreenRecorder | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [micEnabled, setMicEnabled] = useState(false);
  const [recStartedAt, setRecStartedAt] = useState<number | null>(null);
  const [recNow, setRecNow] = useState(0);
  useEffect(() => {
    if (!recStartedAt) return;
    const id = setInterval(() => setRecNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [recStartedAt]);
  // Release the screen and mic if the dialog/page goes away mid-recording.
  useEffect(() => () => recorderRef.current?.cancel(), []);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const downloadFile = (taskResult: TaskResult, quiet = false) => {
    const blob = taskResult.data as Blob;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = taskResult.filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    if (!quiet) toast(`Downloaded ${taskResult.filename}`, { type: "success" });
  };

  const [zipping, setZipping] = useState(false);
  /** Multi-file results download as one ZIP instead of a burst of downloads. */
  const downloadAll = async (res: BatchTaskResult) => {
    setZipping(true);
    try {
      const JSZip = (await import("jszip")).default;
      const zip = new JSZip();
      const used = new Map<string, number>();
      for (const f of res.files) {
        const n = used.get(f.filename) ?? 0;
        used.set(f.filename, n + 1);
        const name = n ? f.filename.replace(/(\.[^.]*)?$/, (ext) => `-${n + 1}${ext}`) : f.filename;
        zip.file(name, f.data as Blob);
      }
      const data = await zip.generateAsync({ type: "blob" });
      downloadFile({ data, filename: `${tool?.id ?? "results"}-${res.files.length}-files.zip`, mimeType: "application/zip", durationMs: 0, sizeBytes: data.size });
    } finally {
      setZipping(false);
    }
  };

  const acceptForTool = (id: string): string | undefined => {
    if (EXTRA_TOOLS[id]) return EXTRA_TOOLS[id].accept;
    switch (id) {
      case "pdf-to-docx":
      case "pdf-merge":
      case "pdf-split":
      case "pdf-compress":
      case "pdf-to-img":
      case "pdf-to-pptx":
      case "pdf-watermark":
      case "pdf-redact":
      case "pdf-sign":
      case "pdf-unlock":
        return "application/pdf,.pdf";
      case "docx-to-pdf":
        return ".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document";
      case "xlsx-to-pdf":
        return ".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv";
      case "md-to-pdf":
        return ".md,.markdown,text/markdown,text/plain";
      case "image-heic":
        return ".heic,.heif,image/heic,image/heif";
      case "image-convert":
      case "image-compress-kb":
      case "image-exif":
      case "image-passport":
      case "image-favicon":
      case "image-resize":
        return "image/*,.heic,.heif";
      case "video-to-mp4":
      case "video-compress-mb":
      case "video-trim":
      case "video-to-gif":
        return "video/*,.mov,.mkv,.avi,.webm,.mp4";
      case "audio-extract-convert":
      case "audio-booster":
        return "audio/*,video/*";
      case "archive-zip":
        return ".zip,application/zip,*/*";
      case "data-convert":
        return ".json,.csv,.xlsx,application/json,text/csv";
      default:
        return undefined;
    }
  };

  const executeTool = async (overrideFiles?: File[]) => {
    if (!tool) return;
    if (tool.id === "universal-video-downloader") {
      await handleResolveAndDownload();
      return;
    }
    if (tool.id === "p2p-transfer") {
      setErrorMsg("Open the Live P2P Transfer category in the sidebar for peer-to-peer sharing.");
      return;
    }

    const activeFiles = overrideFiles || files;
    if (tool.id !== "screen-recorder" && tool.id !== "qr-studio" && activeFiles.length === 0) {
      setErrorMsg("Please select at least one file to process.");
      return;
    }

    const sizeError = fileSizeError(tool.category, activeFiles);
    if (sizeError) {
      setErrorMsg(sizeError);
      setProgress({ state: "error", percent: 0, message: sizeError });
      return;
    }

    setIsProcessing(true);
    setErrorMsg(null);
    setProgress({
      state: "processing",
      percent: 15,
      message:
        tool.id === "universal-video-downloader"
          ? "Resolving via server…"
          : "Processing locally on your device…",
    });

    try {
      let res: TaskResult | BatchTaskResult | null = null;
      const onWorkerProgress = (p: TaskProgress) => setProgress(p);

      const maybeWorker = async (
        action: string,
        workerFiles: File[],
        options: Record<string, unknown>,
        fallback: () => Promise<TaskResult | BatchTaskResult>
      ) => {
        if (!WORKER_ACTIONS.has(action)) return fallback();
        return runEngineAction(action, workerFiles, options, onWorkerProgress, fallback);
      };

      switch (tool.id) {
        case "pdf-to-docx": {
          res = await maybeWorker("pdf-to-docx", activeFiles, {}, async () => {
            const buf = await activeFiles[0].arrayBuffer();
            return pdfToDocx(buf, activeFiles[0].name);
          });
          break;
        }
        case "pdf-merge": {
          res = await maybeWorker("pdf-merge", activeFiles, {}, async () => {
            const buffers = await Promise.all(activeFiles.map((f) => f.arrayBuffer()));
            return mergePdfs(buffers, activeFiles.map((f) => f.name));
          });
          break;
        }
        case "pdf-split": {
          const ranges =
            pdfSplitMode === "ranges"
              ? pdfSplitRanges.split(",").map((s) => s.trim()).filter(Boolean)
              : undefined;
          if (pdfSplitMode === "ranges" && (!ranges || ranges.length === 0)) {
            throw new Error("Enter at least one page range (e.g. 1-3, 4-6).");
          }
          const splitOpts = { mode: pdfSplitMode, ...(ranges ? { ranges } : {}) };
          res = await maybeWorker("pdf-split", activeFiles, splitOpts, async () => {
            const buf = await activeFiles[0].arrayBuffer();
            return splitPdf(buf, activeFiles[0].name, splitOpts);
          });
          break;
        }
        case "pdf-compress": {
          res = await maybeWorker("pdf-compress", activeFiles, {}, async () => {
            const buf = await activeFiles[0].arrayBuffer();
            return compressPdf(buf, activeFiles[0].name, { targetDpi: 150, imageQuality: 0.65 });
          });
          break;
        }
        case "pdf-to-img": {
          res = await maybeWorker("pdf-to-img", activeFiles, { dpi: 300, format: pdfImgFormat }, async () => {
            const buf = await activeFiles[0].arrayBuffer();
            return pdfToImages(buf, activeFiles[0].name, 300, pdfImgFormat);
          });
          break;
        }
        case "docx-to-pdf": {
          res = await maybeWorker("docx-to-pdf", activeFiles, {}, async () => {
            const buf = await activeFiles[0].arrayBuffer();
            return docxToPdf(buf, activeFiles[0].name);
          });
          break;
        }
        case "xlsx-to-pdf": {
          const buf = await activeFiles[0].arrayBuffer();
          res = await spreadsheetToPdf(buf, activeFiles[0].name);
          break;
        }
        case "md-to-pdf": {
          const text = await activeFiles[0].text();
          res = await markdownToPdf(text, activeFiles[0].name);
          break;
        }
        case "pdf-to-pptx": {
          const buf = await activeFiles[0].arrayBuffer();
          res = await pdfToPptx(buf, activeFiles[0].name);
          break;
        }
        case "pdf-watermark": {
          const buf = await activeFiles[0].arrayBuffer();
          let current = await addWatermark(buf, activeFiles[0].name, { text: watermarkText });
          if (addNumbers) {
            const wmBuf = await (current.data as Blob).arrayBuffer();
            current = await addPageNumbers(wmBuf, activeFiles[0].name, {
              format: "{n} / {total}",
              position: "bottom-center",
            });
          }
          res = current;
          break;
        }
        case "pdf-redact": {
          const buf = await activeFiles[0].arrayBuffer();
          res = await redactPdf(buf, activeFiles[0].name, {
            patterns: [],
            useBuiltInPatterns: true,
          });
          break;
        }
        case "pdf-sign": {
          if (!signatureFile) {
            throw new Error("Please upload a signature image (PNG or JPG).");
          }
          const buf = await activeFiles[0].arrayBuffer();
          const sigBuf = await signatureFile.arrayBuffer();
          res = await signPdf(buf, activeFiles[0].name, {
            signatureImage: sigBuf,
            page: Math.max(0, signPage),
            rect: [signX, signY, signW, signH],
          });
          break;
        }
        case "pdf-unlock": {
          const buf = await activeFiles[0].arrayBuffer();
          res = await handlePdfSecurity(buf, activeFiles[0].name, {
            action: pdfSecurityAction,
            password: pdfPassword,
          });
          break;
        }
        case "image-heic": {
          res = await batchConvertImages(activeFiles, {
            format: heicFormat,
            quality: 0.92,
          });
          break;
        }
        case "image-convert": {
          res = await maybeWorker(
            "image-convert",
            activeFiles,
            { format: imageFormat },
            () => batchConvertImages(activeFiles, { format: imageFormat, quality: 0.85 })
          );
          break;
        }
        case "image-compress-kb": {
          res = await compressImageToSize(activeFiles[0], {
            maxSizeBytes: targetKb * 1024,
            minQuality: 0.1,
          });
          break;
        }
        case "image-exif": {
          res = await stripExif(activeFiles[0]);
          break;
        }
        case "image-passport": {
          const preset = PASSPORT_PRESETS.find((p) => p.id === passportSize) ?? PASSPORT_PRESETS[0];
          res = await generatePassportGrid(activeFiles[0], {
            size: preset.size,
            copies: passportCopies,
            sheetSize: passportSheet,
          });
          break;
        }
        case "image-favicon": {
          res = await generateFaviconPack(activeFiles[0]);
          break;
        }
        case "image-resize": {
          let width = resizeWidth || undefined;
          let height = resizeHeight === "" ? undefined : Number(resizeHeight);
          if (resizePercent !== "" && Number(resizePercent) > 0) {
            // Percent mode: decode via a temporary resize using natural size approximation
            // Engine handles aspect when only width is set; pass scaled width from percent of 1000 baseline.
            // Prefer bitmap-free approach: use percent as scale of original via width/height unset + custom.
            const scale = Number(resizePercent) / 100;
            const bmp = await createImageBitmap(activeFiles[0]);
            width = Math.max(1, Math.round(bmp.width * scale));
            height = Math.max(1, Math.round(bmp.height * scale));
            bmp.close();
          }
          res = await resizeImage(activeFiles[0], {
            width,
            height,
            maintainAspectRatio: true,
          });
          break;
        }
        case "video-to-mp4": {
          res = await remuxToMp4(activeFiles[0], (p) => setProgress(p));
          break;
        }
        case "video-compress-mb": {
          res = await compressVideo(
            activeFiles[0],
            { targetSizeBytes: targetMb * 1024 * 1024 },
            (p) => setProgress(p)
          );
          break;
        }
        case "video-trim": {
          if (trimEnd <= trimStart) {
            throw new Error("Trim end time must be greater than start time.");
          }
          res = await trimVideo(
            activeFiles[0],
            { startTime: trimStart, endTime: Math.max(trimEnd, trimStart + 0.1), frameAccurate: true },
            (p) => setProgress(p)
          );
          break;
        }
        case "video-to-gif": {
          res = await videoToGif(
            activeFiles[0],
            { fps: 15, width: 480 },
            (p) => setProgress(p)
          );
          break;
        }
        case "audio-extract-convert": {
          res = await convertAudio(
            activeFiles[0],
            { format: audioFormat, bitrate: 192 },
            (p) => setProgress(p)
          );
          break;
        }
        case "audio-booster": {
          res = await boostAudio(
            activeFiles[0],
            { gainDb: 6, normalize: true },
            (p) => setProgress(p)
          );
          break;
        }
        case "archive-zip": {
          if (activeFiles[0].name.toLowerCase().endsWith(".zip")) {
            const buf = await activeFiles[0].arrayBuffer();
            res = await extractArchive(buf, activeFiles[0].name);
          } else {
            res = await createArchive(activeFiles, "archive.zip");
          }
          break;
        }
        case "data-convert": {
          res = await maybeWorker(
            "data-convert",
            activeFiles,
            { to: dataTargetFormat },
            () => convertData(activeFiles[0], { to: dataTargetFormat })
          );
          break;
        }
        case "file-hash": {
          res = await maybeWorker("file-hash", activeFiles, {}, async () => {
            const hashRes = await computeFileHashes(activeFiles[0], {
              algorithms: ["sha-256", "sha-1", "md5"],
            });
            setHashesResult(hashRes.hashes);
            const blob = new Blob([JSON.stringify(hashRes.hashes, null, 2)], {
              type: "application/json",
            });
            return {
              data: blob,
              filename: `${activeFiles[0].name}_checksums.json`,
              mimeType: "application/json",
              durationMs: hashRes.durationMs,
              sizeBytes: blob.size,
            };
          });
          if (res && "data" in res) {
            try {
              const text = await (res.data as Blob).text();
              setHashesResult(JSON.parse(text));
            } catch {
              /* preview optional */
            }
          }
          break;
        }
        case "qr-studio": {
          let qrRes: TaskResult;
          if (qrMode === "wifi") {
            if (!wifiSsid.trim()) throw new Error("Enter a Wi‑Fi network name (SSID).");
            qrRes = await generateWifiQr(wifiSsid.trim(), wifiPassword, "WPA", false);
          } else if (qrMode === "upi") {
            if (!upiId.trim()) throw new Error("Enter a UPI ID.");
            qrRes = await generateUpiQr(upiId.trim(), upiName.trim() || "Payee");
          } else if (qrMode === "vcard") {
            if (!vcardName.trim()) throw new Error("Enter a contact name.");
            const parts = vcardName.trim().split(/\s+/);
            const firstName = parts[0] ?? "";
            const lastName = parts.slice(1).join(" ") || "-";
            qrRes = await generateVcardQr({
              firstName,
              lastName,
              phone: vcardPhone.trim() || undefined,
            });
          } else {
            qrRes = await generateQrCode({
              content: qrText || "https://example.com",
              format: qrFormat,
              size: 512,
            });
          }
          // Re-encode to requested format when helpers default to PNG
          if (qrFormat === "svg" && qrMode !== "text") {
            const content =
              qrMode === "wifi"
                ? `WIFI:T:WPA;S:${wifiSsid};P:${wifiPassword};H:false;;`
                : qrMode === "upi"
                  ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(upiName || "Payee")}`
                  : undefined;
            if (content) {
              qrRes = await generateQrCode({ content, format: "svg", size: 512 });
            }
          }
          res = qrRes;
          setQrPreviewUrl(URL.createObjectURL(qrRes.data as Blob));
          break;
        }
        default: {
          if (!extra) throw new Error(`Tool "${tool.id}" is not implemented yet.`);
          res = await extra.run(activeFiles, extraOpts, (p) => setProgress(p));
        }
      }

      setResult(res);
      setProgress({
        state: "completed",
        percent: 100,
        message: "Done. Check the preview, then download.",
      });
    } catch (err) {
      console.error(`[${tool.id}]`, err);
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === "string" && err
            ? err
            : "Something went wrong processing this file.";
      setErrorMsg(msg);
      setProgress({ state: "error", percent: 0, message: msg });
      toast("Processing failed", { description: msg, type: "error" });
    } finally {
      setIsProcessing(false);
    }
  };

  // Reset the whole modal session each time it opens, then auto-run when files were
  // dropped in. This is an intentional "sync with open prop" reset; executeTool is
  // re-created every render and must not retrigger the run.
  useEffect(() => {
    if (open) {
      const init = initialFiles ?? [];
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFiles(init);
      setExtraOpts(tool && EXTRA_TOOLS[tool.id] ? { ...EXTRA_TOOLS[tool.id].defaults } : {});
      setResult(null);
      setErrorMsg(null);
      setHashesResult(null);
      setQrPreviewUrl(null);
      setVideoData(null);
      setVideoUrl("");
      setProgress({ state: "idle", percent: 0, message: "Ready" });
      setIsProcessing(false);

      if (
        init.length > 0 &&
        tool &&
        tool.id !== "screen-recorder" &&
        tool.id !== "qr-studio" &&
        tool.id !== "universal-video-downloader" &&
        !EXTRA_TOOLS[tool.id]?.manual &&
        !OPTION_FIRST.has(tool.id) &&
        !PANEL_TOOLS[tool.id]
      ) {
        executeTool(init);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialFiles]);

  const syncDefaultsForFiles = (selected: File[]) => {
    if (!tool || selected.length === 0) return;
    if (tool.id === "data-convert") {
      const name = selected[0].name.toLowerCase();
      if (name.endsWith(".csv") && dataTargetFormat === "csv") setDataTargetFormat("json");
      else if (name.endsWith(".json") && dataTargetFormat === "json") setDataTargetFormat("csv");
      else if (/\.xlsx?$/i.test(name) && dataTargetFormat === "xlsx") setDataTargetFormat("csv");
    }
  };

  const applySelectedFiles = (incoming: File[]) => {
    const next = tool?.id === "pdf-merge" && files.length > 0 ? [...files, ...incoming] : incoming;
    setFiles(next);
    syncDefaultsForFiles(next);
    setResult(null);
    setErrorMsg(null);
    if (!waitsForOptions) executeTool(next);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      applySelectedFiles(Array.from(e.target.files));
      e.target.value = "";
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      applySelectedFiles(Array.from(e.dataTransfer.files));
    }
  };

  const saveRecording = (recordResult: TaskResult) => {
    recorderRef.current = null;
    setRecStartedAt(null);
    setIsRecording(false);
    setResult(recordResult);
    setProgress({ state: "completed", percent: 100, message: "Recording ready" });
    toast("Recording ready", { description: "Play it back below, then download.", type: "success" });
  };

  const startScreenRecording = async () => {
    setErrorMsg(null);
    setResult(null);
    setProgress({ state: "idle", percent: 0, message: "Ready" });
    const rec = new ScreenRecorder({
      onStatusChange: setIsRecording,
      onAutoStop: saveRecording,
    });
    try {
      await rec.start({ includeMic: micEnabled, includeSystemAudio: true });
      recorderRef.current = rec;
      setRecStartedAt(Date.now());
      setRecNow(Date.now());
    } catch (err) {
      // Closing the browser's share picker is a cancel, not an error.
      if (err instanceof DOMException && err.name === "NotAllowedError") return;
      toast("Could not start recording", {
        description: err instanceof Error ? err.message : "Permission denied",
        type: "error",
      });
    }
  };

  const stopScreenRecording = async () => {
    const rec = recorderRef.current;
    if (!rec) return;
    try {
      setIsProcessing(true);
      saveRecording(await rec.stop());
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save recording");
    } finally {
      setIsProcessing(false);
    }
  };

  if (!tool) return null;

  const Frame = (inline ? InlineFrame : Dialog) as typeof Dialog;
  const localizedTool = toolText(tool);

  return (
    <Frame
      open={open}
      onClose={onClose}
      title={localizedTool.name}
      description={localizedTool.description}
      maxWidth={WIDE_TOOLS.has(tool.id) ? "sm:max-w-[920px]" : undefined}
      footer={
        <div className="flex w-full items-center justify-between gap-3">
          <div className="text-[12px] text-muted-foreground">
            <span className="text-[11px] opacity-75">
              {tool.id === "universal-video-downloader"
                ? t("modal.serverAssisted")
                : tool.id === "ai-ocr"
                  ? t("modal.geminiPowered")
                  : t("modal.localProcessed")}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {!inline && (
              <Button variant="ghost" onClick={onClose} disabled={isProcessing}>
                {t("common.close")}
              </Button>
            )}

            {Panel ? null : tool.id === "universal-video-downloader" ? (
              <Button
                variant="primary"
                onClick={() => handleResolveAndDownload()}
                disabled={isResolvingVideo || !videoUrl.trim()}
              >
                {isResolvingVideo ? (
                  <>
                    <RefreshCwIcon className="size-3.5 animate-spin" />
                    {t("modal.videoDownloading")}
                  </>
                ) : (
                  <>
                    <DownloadIcon className="size-3.5" />
                    {t("modal.videoTapDownload")}
                  </>
                )}
              </Button>
            ) : tool.id === "screen-recorder" ? (
              isRecording ? (
                <Button variant="danger" onClick={stopScreenRecording}>
                  {t("modal.recStopSave")}
                </Button>
              ) : result && !("files" in result) ? (
                <div className="flex items-center gap-2">
                  <Button variant="secondary" onClick={startScreenRecording}>
                    {t("modal.recAgain")}
                  </Button>
                  <Button variant="primary" onClick={() => downloadFile(result)}>
                    <DownloadIcon className="size-4" />
                    {t("common.download")}
                  </Button>
                </div>
              ) : (
                <Button variant="primary" onClick={startScreenRecording}>
                  {t("modal.recStart")}
                </Button>
              )
            ) : result ? (
              <div className="flex items-center gap-2">
                <Button variant="secondary" onClick={() => executeTool()} disabled={isProcessing}>
                  {t("common.runAgain")}
                </Button>
                <Button
                  variant="primary"
                  disabled={zipping}
                  onClick={() => ("files" in result ? downloadAll(result) : downloadFile(result))}
                >
                  <DownloadIcon className="size-4" />
                  {"files" in result ? (zipping ? t("common.zipping") : t("common.downloadAll", { count: result.files.length })) : t("common.download")}
                </Button>
              </div>
            ) : (
              <Button
                variant="primary"
                onClick={() => executeTool()}
                disabled={isProcessing}
              >
                {isProcessing ? (
                  <>
                    <RefreshCwIcon className="size-3.5 animate-spin" />
                    {t("common.processing")}
                  </>
                ) : (
                  <>
                    <ArrowRight className="size-3.5 rtl:rotate-180" aria-hidden="true" />
                    {t("common.process1Tap")}
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        {/* File Dropzone or Input Area */}
        {/* Panels use randomness / the clock, so render them only in the browser. */}
        {Panel && (mounted ? <Panel /> : <div className="h-64 animate-pulse rounded-xl bg-muted" aria-hidden="true" />)}

        {!Panel && tool.id !== "screen-recorder" && tool.id !== "qr-studio" && tool.id !== "universal-video-downloader" && (
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className="border-border hover:border-primary/50 bg-secondary/40 hover:bg-secondary/70 flex flex-col items-center justify-center gap-2.5 rounded-xl border-2 border-dashed p-6 text-center cursor-pointer transition-colors"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept={acceptForTool(tool.id)}
              multiple={
                tool.id === "pdf-merge" ||
                tool.id === "image-convert" ||
                tool.id === "image-heic" ||
                tool.id === "archive-zip" ||
                !!extra?.multiple
              }
              onChange={handleFileChange}
              className="hidden"
            />
            <div className="bg-primary/10 text-primary flex size-10 items-center justify-center rounded-full">
              <UploadCloudIcon className="size-5" />
            </div>
            <div>
              <p className="text-[14px] font-semibold">
                {t("modal.dropFilesHere")}
              </p>
              <p className="text-muted-foreground mt-0.5 text-[12px]">
                {t("modal.supported", { formats: tool.formats.join(", ") })}
              </p>
            </div>
            {files.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5 justify-center">
                {files.map((f, i) => (
                  <span
                    key={i}
                    className="bg-card text-foreground border border-border inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium"
                  >
                    {f.name} ({formatBytes(f.size)})
                  </span>
                ))}
                {tool.id === "pdf-merge" && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFiles([]);
                      clearResult();
                    }}
                    className="text-[11px] font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground"
                  >
                    {t("common.clear")}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {tool.id === "pdf-to-img" && (
          <div className="border-border bg-card flex flex-col gap-2 rounded-xl border p-4 shadow-sm">
            <label className="text-[13px] font-medium">{t("modal.outputFormat")}</label>
            <div className="flex gap-2">
              {(["jpg", "png"] as const).map((fmt) => (
                <Button
                  key={fmt}
                  variant={pdfImgFormat === fmt ? "primary" : "secondary"}
                  size="sm"
                  onClick={() => {
                    setPdfImgFormat(fmt);
                    clearResult();
                  }}
                >
                  {fmt.toUpperCase()}
                </Button>
              ))}
            </div>
          </div>
        )}

        {tool.id === "pdf-split" && (
          <div className="border-border bg-card flex flex-col gap-3 rounded-xl border p-4 shadow-sm">
            <label className="text-[13px] font-medium">{t("modal.splitMode")}</label>
            <div className="flex flex-wrap gap-2">
              {([
                ["individual", t("modal.everyPage")],
                ["half", t("modal.splitHalf")],
                ["ranges", t("modal.pageRanges")],
              ] as const).map(([mode, label]) => (
                <Button
                  key={mode}
                  variant={pdfSplitMode === mode ? "primary" : "secondary"}
                  size="sm"
                  onClick={() => {
                    setPdfSplitMode(mode);
                    clearResult();
                  }}
                >
                  {label}
                </Button>
              ))}
            </div>
            {pdfSplitMode === "ranges" && (
              <label className="flex flex-col gap-1 text-[12px] text-muted-foreground">
                Ranges (comma-separated, e.g. 1-3, 4-6)
                <input
                  type="text"
                  value={pdfSplitRanges}
                  onChange={(e) => {
                    setPdfSplitRanges(e.target.value);
                    clearResult();
                  }}
                  placeholder="1-3, 4-6"
                  className="border-input bg-background rounded-lg border px-3 py-2 text-[13px] text-foreground outline-none focus:ring-2 focus:ring-primary/50"
                />
              </label>
            )}
          </div>
        )}

        {extra?.Options && (
          <extra.Options
            files={files}
            value={extraOpts}
            onChange={(next) => {
              setExtraOpts(next);
              // Options changed: the previous output no longer matches.
              setResult(null);
            }}
          />
        )}

        {tool.id === "image-passport" && (
          <div className="border-border bg-card flex flex-col gap-3 rounded-xl border p-4 shadow-sm">
            <span className="text-[13px] font-medium">Photo size</span>
            <div role="radiogroup" aria-label="Photo size" className="grid gap-1.5 sm:grid-cols-2">
              {PASSPORT_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={passportSize === p.id}
                  onClick={() => setPassportSize(p.id)}
                  className={`flex flex-col items-start rounded-lg border px-3 py-2 text-left transition-colors duration-150 ${
                    passportSize === p.id ? "border-primary bg-primary/10" : "border-border bg-background hover:bg-secondary"
                  }`}
                >
                  <span className="text-[13px] font-medium tabular-nums text-foreground">{p.label}</span>
                  <span className="text-[11px] text-muted-foreground">{p.who}</span>
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-1.5">
                <span className="text-[12px] text-muted-foreground">Copies</span>
                {([4, 6, 8] as const).map((n) => (
                  <Button key={n} size="xs" variant={passportCopies === n ? "primary" : "secondary"} aria-pressed={passportCopies === n} onClick={() => setPassportCopies(n)}>
                    {n}
                  </Button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[12px] text-muted-foreground">Print on</span>
                {(["4x6", "A4"] as const).map((sh) => (
                  <Button key={sh} size="xs" variant={passportSheet === sh ? "primary" : "secondary"} aria-pressed={passportSheet === sh} onClick={() => setPassportSheet(sh)}>
                    {sh === "4x6" ? "4×6 in photo" : "A4"}
                  </Button>
                ))}
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Use a front-facing photo on a plain light background. Check your country&apos;s current rules before printing.
            </p>
          </div>
        )}

        {/* Dynamic Tool Options */}
        {tool.id === "image-compress-kb" && (
          <div className="border-border bg-card flex flex-col gap-2 rounded-xl border p-4 shadow-sm">
            <div role="group" aria-label="Quick sizes" className="flex flex-wrap gap-1.5">
              {[
                { kb: 20, label: "20 KB · signature" },
                { kb: 50, label: "50 KB · form photo" },
                { kb: 100, label: "100 KB" },
                { kb: 200, label: "200 KB" },
                { kb: 500, label: "500 KB · web" },
              ].map((p) => (
                <Button key={p.kb} size="xs" variant={targetKb === p.kb ? "primary" : "secondary"} aria-pressed={targetKb === p.kb} onClick={() => setTargetKb(p.kb)}>
                  {p.label}
                </Button>
              ))}
            </div>
            <div className="flex items-center justify-between">
              <label className="text-[13px] font-medium">Target File Size Limit</label>
              <span className="text-[13px] font-semibold text-primary tabular-nums">
                {targetKb} KB
              </span>
            </div>
            <input
              type="range"
              min="20"
              max="1024"
              step="10"
              value={targetKb}
              onChange={(e) => setTargetKb(Number(e.target.value))}
              className="accent-primary w-full cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-muted-foreground">
              <span>20 KB (Thumbnail/Avatar)</span>
              <span>200 KB (Govt Portals)</span>
              <span>1000 KB (Web Photo)</span>
            </div>
          </div>
        )}

        {tool.id === "video-compress-mb" && (
          <div className="border-border bg-card flex flex-col gap-2 rounded-xl border p-4 shadow-sm">
            <div role="group" aria-label="Quick sizes" className="flex flex-wrap gap-1.5">
              {[
                { mb: 10, label: "10 MB · Discord" },
                { mb: 16, label: "16 MB" },
                { mb: 25, label: "25 MB · Email" },
                { mb: 50, label: "50 MB" },
              ].map((p) => (
                <Button key={p.mb} size="xs" variant={targetMb === p.mb ? "primary" : "secondary"} aria-pressed={targetMb === p.mb} onClick={() => setTargetMb(p.mb)}>
                  {p.label}
                </Button>
              ))}
            </div>
            <div className="flex items-center justify-between">
              <label className="text-[13px] font-medium">Target Video Size</label>
              <span className="text-[13px] font-semibold text-primary tabular-nums">
                {targetMb} MB
              </span>
            </div>
            <input
              type="range"
              min="4"
              max="100"
              step="2"
              value={targetMb}
              onChange={(e) => setTargetMb(Number(e.target.value))}
              className="accent-primary w-full cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-muted-foreground">
              <span>4 MB</span>
              <span>100 MB</span>
            </div>
          </div>
        )}

        {tool.id === "pdf-watermark" && (
          <div className="border-border bg-card flex flex-col gap-3 rounded-xl border p-4 shadow-sm">
            <label className="text-[13px] font-medium">Watermark Stamp Text</label>
            <input
              type="text"
              value={watermarkText}
              onChange={(e) => setWatermarkText(e.target.value)}
              placeholder="e.g. CONFIDENTIAL / DRAFT"
              className="border-input bg-background rounded-lg border px-3 py-2 text-[13px] outline-none focus:ring-2 focus:ring-primary/50"
            />
            <label className="flex items-center gap-2 text-[13px] cursor-pointer">
              <input
                type="checkbox"
                checked={addNumbers}
                onChange={(e) => setAddNumbers(e.target.checked)}
                className="size-4 accent-primary"
              />
              Also add page numbers ({"{n} / {total}"})
            </label>
          </div>
        )}

        {tool.id === "pdf-unlock" && (
          <div className="border-border bg-card flex flex-col gap-2 rounded-xl border p-4 shadow-sm">
            <div role="radiogroup" aria-label="Action" className="flex gap-1.5">
              {(["unlock", "protect"] as const).map((a) => (
                <Button
                  key={a}
                  role="radio"
                  aria-checked={pdfSecurityAction === a}
                  variant={pdfSecurityAction === a ? "primary" : "secondary"}
                  size="xs"
                  onClick={() => setPdfSecurityAction(a)}
                >
                  {a === "unlock" ? "Remove password" : "Add password"}
                </Button>
              ))}
            </div>
            <label htmlFor="pdf-password" className="text-[13px] font-medium">
              {pdfSecurityAction === "unlock" ? "Current password" : "New password"}
            </label>
            <input
              id="pdf-password"
              type="password"
              autoComplete={pdfSecurityAction === "unlock" ? "current-password" : "new-password"}
              value={pdfPassword}
              onChange={(e) => setPdfPassword(e.target.value)}
              placeholder={pdfSecurityAction === "unlock" ? "Password used to open the PDF" : "At least 4 characters"}
              className="border-input bg-background rounded-lg border px-3 py-2 text-[13px] outline-none focus:ring-2 focus:ring-primary/50"
            />
            <p className="text-[11px] text-muted-foreground">
              {pdfSecurityAction === "unlock"
                ? "Decrypts the PDF on your device and saves a copy without a password."
                : "Encrypts the PDF with AES-256 on your device. Keep the password safe. It can't be recovered."}
            </p>
          </div>
        )}

        {tool.id === "pdf-sign" && (
          <div className="border-border bg-card flex flex-col gap-3 rounded-xl border p-4 shadow-sm">
            <label className="text-[13px] font-medium">Signature image (PNG/JPG)</label>
            <input
              type="file"
              accept="image/png,image/jpeg,.png,.jpg,.jpeg"
              onChange={(e) => setSignatureFile(e.target.files?.[0] ?? null)}
              className="text-[12px]"
            />
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {[
                ["Page (0-index)", signPage, setSignPage],
                ["X", signX, setSignX],
                ["Y", signY, setSignY],
                ["Width", signW, setSignW],
                ["Height", signH, setSignH],
              ].map(([label, value, setter]) => (
                <label key={String(label)} className="flex flex-col gap-1 text-[11px] text-muted-foreground">
                  {label as string}
                  <input
                    type="number"
                    value={value as number}
                    onChange={(e) => (setter as (n: number) => void)(Number(e.target.value))}
                    className="border-input bg-background rounded-lg border px-2 py-1.5 text-[13px] text-foreground outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </label>
              ))}
            </div>
          </div>
        )}

        {tool.id === "image-heic" && (
          <div className="border-border bg-card flex flex-col gap-2 rounded-xl border p-4 shadow-sm">
            <label className="text-[13px] font-medium">Output format</label>
            <div className="flex gap-2">
              {(["jpg", "png"] as const).map((fmt) => (
                <Button
                  key={fmt}
                  variant={heicFormat === fmt ? "primary" : "secondary"}
                  size="sm"
                  onClick={() => setHeicFormat(fmt)}
                >
                  {fmt.toUpperCase()}
                </Button>
              ))}
            </div>
          </div>
        )}

        {tool.id === "image-resize" && (
          <div className="border-border bg-card flex flex-col gap-3 rounded-xl border p-4 shadow-sm">
            <div className="grid grid-cols-3 gap-2">
              <label className="flex flex-col gap-1 text-[11px] text-muted-foreground">
                Width (px)
                <input
                  type="number"
                  min={1}
                  value={resizeWidth}
                  onChange={(e) => {
                    setResizeWidth(Number(e.target.value));
                    setResizePercent("");
                  }}
                  className="border-input bg-background rounded-lg border px-2 py-1.5 text-[13px] text-foreground outline-none focus:ring-2 focus:ring-primary/50"
                />
              </label>
              <label className="flex flex-col gap-1 text-[11px] text-muted-foreground">
                Height (px, optional)
                <input
                  type="number"
                  min={1}
                  value={resizeHeight}
                  onChange={(e) => {
                    setResizeHeight(e.target.value === "" ? "" : Number(e.target.value));
                    setResizePercent("");
                  }}
                  className="border-input bg-background rounded-lg border px-2 py-1.5 text-[13px] text-foreground outline-none focus:ring-2 focus:ring-primary/50"
                />
              </label>
              <label className="flex flex-col gap-1 text-[11px] text-muted-foreground">
                Or % of original
                <input
                  type="number"
                  min={1}
                  max={400}
                  value={resizePercent}
                  onChange={(e) =>
                    setResizePercent(e.target.value === "" ? "" : Number(e.target.value))
                  }
                  placeholder="e.g. 50"
                  className="border-input bg-background rounded-lg border px-2 py-1.5 text-[13px] text-foreground outline-none focus:ring-2 focus:ring-primary/50"
                />
              </label>
            </div>
            <p className="text-[11px] text-muted-foreground">Aspect ratio stays locked.</p>
          </div>
        )}

        {tool.id === "video-trim" && (
          <div className="border-border bg-card flex flex-col gap-3 rounded-xl border p-4 shadow-sm">
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-[12px] font-medium">
                Start (seconds)
                <input
                  type="number"
                  min={0}
                  step={0.1}
                  value={trimStart}
                  onChange={(e) => setTrimStart(Number(e.target.value))}
                  className="border-input bg-background rounded-lg border px-3 py-2 text-[13px] outline-none focus:ring-2 focus:ring-primary/50"
                />
              </label>
              <label className="flex flex-col gap-1 text-[12px] font-medium">
                End (seconds)
                <input
                  type="number"
                  min={0.1}
                  step={0.1}
                  value={trimEnd}
                  onChange={(e) => setTrimEnd(Number(e.target.value))}
                  className="border-input bg-background rounded-lg border px-3 py-2 text-[13px] outline-none focus:ring-2 focus:ring-primary/50"
                />
              </label>
            </div>
          </div>
        )}

        {tool.id === "audio-extract-convert" && (
          <div className="border-border bg-card flex flex-col gap-2 rounded-xl border p-4 shadow-sm">
            <label className="text-[13px] font-medium">{t("modal.audioOutputFormat")}</label>
            <div className="flex flex-wrap gap-2">
              {(["mp3", "wav", "m4a", "ogg"] as const).map((fmt) => (
                <Button
                  key={fmt}
                  variant={audioFormat === fmt ? "primary" : "secondary"}
                  size="sm"
                  onClick={() => {
                    setAudioFormat(fmt);
                    clearResult();
                  }}
                >
                  {fmt.toUpperCase()}
                </Button>
              ))}
            </div>
          </div>
        )}

        {tool.id === "qr-studio" && (
          <div className="border-border bg-card flex flex-col gap-3 rounded-xl border p-4 shadow-sm">
            <div className="flex flex-wrap gap-1.5">
              {([
                ["text", t("modal.qrTextUrl")],
                ["wifi", "Wi‑Fi"],
                ["upi", "UPI"],
                ["vcard", "vCard"],
              ] as const).map(([id, label]) => (
                <Button
                  key={id}
                  variant={qrMode === id ? "primary" : "secondary"}
                  size="xs"
                  onClick={() => {
                    setQrMode(id);
                    clearResult();
                  }}
                >
                  {label}
                </Button>
              ))}
            </div>
            {qrMode === "text" && (
              <>
                <label className="text-[13px] font-medium">{t("modal.qrContent")}</label>
                <input
                  type="text"
                  value={qrText}
                  onChange={(e) => setQrText(e.target.value)}
                  placeholder={t("modal.qrPlaceholder")}
                  className="border-input bg-background rounded-lg border px-3 py-2 text-[13px] outline-none focus:ring-2 focus:ring-primary/50"
                />
              </>
            )}
            {qrMode === "wifi" && (
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={wifiSsid}
                  onChange={(e) => setWifiSsid(e.target.value)}
                  placeholder="Network SSID"
                  className="border-input bg-background rounded-lg border px-3 py-2 text-[13px] outline-none focus:ring-2 focus:ring-primary/50"
                />
                <input
                  type="text"
                  value={wifiPassword}
                  onChange={(e) => setWifiPassword(e.target.value)}
                  placeholder="Password"
                  className="border-input bg-background rounded-lg border px-3 py-2 text-[13px] outline-none focus:ring-2 focus:ring-primary/50"
                />
              </div>
            )}
            {qrMode === "upi" && (
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="name@upi"
                  className="border-input bg-background rounded-lg border px-3 py-2 text-[13px] outline-none focus:ring-2 focus:ring-primary/50"
                />
                <input
                  type="text"
                  value={upiName}
                  onChange={(e) => setUpiName(e.target.value)}
                  placeholder="Payee name"
                  className="border-input bg-background rounded-lg border px-3 py-2 text-[13px] outline-none focus:ring-2 focus:ring-primary/50"
                />
              </div>
            )}
            {qrMode === "vcard" && (
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={vcardName}
                  onChange={(e) => setVcardName(e.target.value)}
                  placeholder="Full name"
                  className="border-input bg-background rounded-lg border px-3 py-2 text-[13px] outline-none focus:ring-2 focus:ring-primary/50"
                />
                <input
                  type="text"
                  value={vcardPhone}
                  onChange={(e) => setVcardPhone(e.target.value)}
                  placeholder="Phone"
                  className="border-input bg-background rounded-lg border px-3 py-2 text-[13px] outline-none focus:ring-2 focus:ring-primary/50"
                />
              </div>
            )}
            <div className="flex items-center gap-3">
              <label className="text-[12px] text-muted-foreground">{t("modal.qrOutputFormat")}</label>
              <div className="flex gap-1.5">
                {(["png", "svg"] as const).map((fmt) => (
                  <Button
                    key={fmt}
                    variant={qrFormat === fmt ? "primary" : "secondary"}
                    size="xs"
                    onClick={() => {
                      setQrFormat(fmt);
                      clearResult();
                    }}
                  >
                    {fmt.toUpperCase()}
                  </Button>
                ))}
              </div>
            </div>
            {qrPreviewUrl && (
              <div className="flex flex-col items-center gap-2 p-2">
                {/* Blob URL preview — next/image can't optimise object URLs. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrPreviewUrl}
                  alt="Generated QR"
                  className="size-48 rounded-lg border border-border p-2 bg-white"
                />
              </div>
            )}
          </div>
        )}

        {tool.id === "data-convert" && (
          <div className="border-border bg-card flex flex-col gap-2 rounded-xl border p-4 shadow-sm">
            <label className="text-[13px] font-medium">{t("modal.dataTargetFormat")}</label>
            <div className="flex gap-2">
              {(["csv", "json", "xlsx"] as const).map((fmt) => (
                <Button
                  key={fmt}
                  variant={dataTargetFormat === fmt ? "primary" : "secondary"}
                  size="sm"
                  onClick={() => {
                    setDataTargetFormat(fmt);
                    clearResult();
                  }}
                >
                  {fmt.toUpperCase()}
                </Button>
              ))}
            </div>
          </div>
        )}

        {tool.id === "image-convert" && (
          <div className="border-border bg-card flex flex-col gap-2 rounded-xl border p-4 shadow-sm">
            <label className="text-[13px] font-medium">{t("modal.imageTargetFormat")}</label>
            <div className="flex gap-2">
              {(["webp", "png", "jpg"] as const).map((fmt) => (
                <Button
                  key={fmt}
                  variant={imageFormat === fmt ? "primary" : "secondary"}
                  size="sm"
                  onClick={() => {
                    setImageFormat(fmt);
                    clearResult();
                  }}
                >
                  {fmt.toUpperCase()}
                </Button>
              ))}
            </div>
          </div>
        )}

        {tool.id === "screen-recorder" && isRecording && recStartedAt && (
          <div role="status" className="flex items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-[13px]">
            <span className="size-2.5 shrink-0 animate-pulse rounded-full bg-destructive" aria-hidden="true" />
            <span className="font-medium text-foreground">{t("modal.recRecording")}</span>
            <span className="tabular-nums text-muted-foreground">
              {(() => { const sec = Math.max(0, Math.floor((recNow - recStartedAt) / 1000)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`; })()}
            </span>
            <span className="ml-auto text-[12px] text-muted-foreground">{t("modal.recStopHint")}</span>
          </div>
        )}

        {tool.id === "screen-recorder" && !isRecording && (
          <div className="border-border bg-card flex flex-col gap-3 rounded-xl border p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[13px] font-medium">{t("modal.recIncludeMic")}</p>
                <p className="text-[12px] text-muted-foreground">
                  {t("modal.recIncludeMicDesc")}
                </p>
              </div>
              <input
                type="checkbox"
                checked={micEnabled}
                onChange={(e) => setMicEnabled(e.target.checked)}
                className="size-4 accent-primary cursor-pointer"
              />
            </div>
          </div>
        )}

        {/* Universal Video Downloader UI */}
        {tool.id === "universal-video-downloader" && (
          <div className="flex flex-col gap-4">
            {/* Supported platforms banner */}
            <div className="flex items-center justify-between flex-wrap gap-2 rounded-xl bg-secondary/50 p-3 border border-border text-[12px] text-muted-foreground">
              <span className="font-medium text-foreground">{t("modal.videoSupportedPlatforms")}</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {["YouTube", "X / Twitter", "TikTok", "Instagram", "Reddit", t("modal.videoDirectUrl")].map((p) => (
                  <span
                    key={p}
                    className="rounded-md bg-card px-2 py-0.5 text-[11px] font-medium text-foreground border border-border"
                  >
                    {p}
                  </span>
                ))}
              </div>
            </div>

            {/* URL input bar with paste button */}
            <div className="flex flex-col gap-2">
              <label className="text-[13px] font-medium text-foreground">
                {t("modal.videoPasteLink")}
              </label>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <input
                    type="url"
                    value={videoUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleResolveAndDownload();
                      }
                    }}
                    placeholder={t("modal.videoPlaceholder")}
                    className="w-full rounded-xl border border-input bg-card px-3.5 py-2.5 text-[13px] outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20"
                  />
                  {videoUrl && (
                    <button
                      type="button"
                      onClick={() => setVideoUrl("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground text-[12px] cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>

                <Button
                  variant="secondary"
                  size="md"
                  type="button"
                  onClick={handlePasteClipboard}
                  title="Paste link from clipboard and download in 1-tap"
                >
                  <CopyIcon className="size-3.5" />
                  {t("modal.videoPaste")}
                </Button>

                <Button
                  variant="primary"
                  size="md"
                  type="button"
                  onClick={() => handleResolveAndDownload()}
                  disabled={isResolvingVideo || !videoUrl.trim()}
                >
                  {isResolvingVideo ? (
                    <>
                      <RefreshCwIcon className="size-3.5 animate-spin" />
                      {t("modal.videoDownloading")}
                    </>
                  ) : (
                    <>
                      <DownloadIcon className="size-3.5" />
                      {t("modal.videoTapDownload")}
                    </>
                  )}
                </Button>
              </div>
            </div>

            {/* Format & Quality selectors */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-y border-border py-3">
              <div className="flex items-center gap-2">
                <span className="text-[12px] text-muted-foreground font-medium">{t("modal.videoDownloadType")}</span>
                <div className="flex gap-1">
                  <Button
                    variant={videoFormat === "mp4" ? "primary" : "secondary"}
                    size="xs"
                    onClick={() => setVideoFormat("mp4")}
                  >
                    {t("modal.videoMp4")}
                  </Button>
                  <Button
                    variant={videoFormat === "mp3" ? "primary" : "secondary"}
                    size="xs"
                    onClick={() => setVideoFormat("mp3")}
                  >
                    {t("modal.videoMp3")}
                  </Button>
                </div>
              </div>

              {videoFormat === "mp4" && (
                <div className="flex items-center gap-2">
                  <span className="text-[12px] text-muted-foreground font-medium">{t("modal.videoQuality")}</span>
                  <div className="flex gap-1">
                    {(["1080", "720", "480"] as const).map((q) => (
                      <Button
                        key={q}
                        variant={videoQuality === q ? "primary" : "secondary"}
                        size="xs"
                        onClick={() => setVideoQuality(q)}
                      >
                        {q}p
                      </Button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Resolved Video Card Preview */}
            {videoData && (
              <div className="flex flex-col sm:flex-row items-start gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm animate-in fade-in duration-200">
                {videoData.thumbnail && (
                  <div className="relative size-28 shrink-0 overflow-hidden rounded-xl border border-border bg-black/40">
                    {/* Arbitrary third-party thumbnail host; not routed through the optimiser. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={videoData.thumbnail}
                      alt={videoData.title}
                      className="size-full object-cover"
                    />
                    <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                      <div className="size-8 rounded-full bg-white/90 text-black flex items-center justify-center shadow-md">
                        <PlayIcon className="size-4 ml-0.5" />
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-primary/10 border border-primary/20 px-2 py-0.5 text-[10px] font-semibold text-primary uppercase">
                        {videoData.platform}
                      </span>
                      {videoData.duration && (
                        <span className="text-[11px] text-muted-foreground">
                          {typeof videoData.duration === "number"
                            ? formatDuration(videoData.duration)
                            : videoData.duration}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1 text-[14px] font-semibold text-foreground line-clamp-2">
                      {videoData.title}
                    </h3>
                    {videoData.author && (
                      <p className="mt-0.5 text-[12px] text-muted-foreground">
                        {videoData.author}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => handleDownloadVideo()}
                      className="gap-2 shadow-sm font-semibold"
                    >
                      <DownloadIcon className="size-4" />
                      {videoFormat === "mp3" ? t("modal.videoDownloadAudio") : t("modal.videoDownloadVideo")}
                    </Button>

                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        navigator.clipboard.writeText(videoData.url);
                        toast("Direct stream link copied to clipboard!");
                      }}
                      title="Copy Direct Video Link"
                    >
                      <CopyIcon className="size-3.5" />
                      {t("modal.videoCopyLink")}
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* Additional Variants if multiple streams extracted */}
            {videoData?.variants && videoData.variants.length > 1 && (
              <div className="flex flex-col gap-1.5 rounded-xl border border-border bg-secondary/30 p-3">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {t("modal.videoStreams")}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {videoData.variants.map((v, i) => (
                    <Button
                      key={i}
                      variant="secondary"
                      size="xs"
                      onClick={() => handleDownloadVideo(v.url, `${videoData.title} - ${v.quality}`)}
                    >
                      <DownloadIcon className="size-3" />
                      {v.quality}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-col items-center justify-center gap-1 pt-1 text-[12px] text-muted-foreground text-center">
              <div className="flex items-center gap-2">
                <ShieldCheckIcon className="size-4 text-amber-500 shrink-0" />
                <span>{t("modal.videoResolverNote")}</span>
              </div>
              <span className="text-[11px] opacity-80">
                {t("modal.videoNotLocalNote")}
              </span>
            </div>
          </div>
        )}

        {/* Progress Bar & Status */}
        {isProcessing && (
          <div role="status" aria-live="polite" className="border-border bg-secondary/50 flex flex-col gap-2 rounded-xl border p-4">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-medium text-foreground flex items-center gap-1.5">
                <RefreshCwIcon className="size-3.5 animate-spin text-primary" aria-hidden="true" />
                {progress.message}
              </span>
              {progress.percent >= 0 && (
                <span className="tabular-nums text-muted-foreground">
                  {Math.round(progress.percent)}%
                </span>
              )}
            </div>
            <div
              role="progressbar"
              aria-label="Processing progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress.percent >= 0 ? Math.round(progress.percent) : undefined}
              className="bg-muted h-1.5 w-full overflow-hidden rounded-full"
            >
              <div
                className="bg-primary h-full w-full origin-left transition-transform duration-200 ease-power2-out"
                style={{
                  transform: `scaleX(${progress.percent < 0 ? 1 : Math.max(5, progress.percent) / 100})`,
                }}
              />
            </div>
          </div>
        )}

        {/* Checksum Hashes Result Display */}
        {hashesResult && (
          <div className="border-border bg-card flex flex-col gap-2 rounded-xl border p-4 text-[12px]">
            <p className="font-semibold text-foreground">{t("modal.fileHashes")}</p>
            {Object.entries(hashesResult).map(([algo, hash]) => (
              <div key={algo} className="flex flex-col gap-0.5 border-b border-border/50 pb-2">
                <span className="text-[11px] uppercase text-muted-foreground font-semibold">
                  {algo}:
                </span>
                <span className="font-mono text-[12.5px] text-foreground break-all select-all">{hash}</span>
              </div>
            ))}
          </div>
        )}

        {/* Error message */}
        {errorMsg && (
          <div role="alert" className="border-destructive/40 bg-destructive/10 text-destructive rounded-xl border p-3 text-[13px]">
            {errorMsg}
          </div>
        )}

        {/* Result preview: nothing is saved until the user clicks Download. */}
        {result && (
          <ResultPreview
            result={result}
            inputBytes={tool.id === "screen-recorder" ? undefined : files.reduce((n, f) => n + f.size, 0) || undefined}
            onDownload={(f) => downloadFile(f)}
          />
        )}
      </div>
    </Frame>
  );
}
