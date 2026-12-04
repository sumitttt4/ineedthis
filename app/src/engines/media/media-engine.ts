// ============================================================================
// FFmpeg Worker Manager — Singleton managing @ffmpeg/ffmpeg WASM instance
// ============================================================================

import type {
  TaskResult,
  VideoCompressOptions,
  VideoTrimOptions,
  VideoToGifOptions,
  AudioConvertOptions,
  AudioTrimOptions,
  AudioBoostOptions,
} from "@/lib/types";
import type { ProgressCallback } from "@/lib/worker-pool";

// ============================================================================
// Singleton FFmpeg Manager
// ============================================================================

class FFmpegManager {
  private ffmpeg: any = null;
  private loaded = false;
  private loading: Promise<void> | null = null;

  /** Lazy-load FFmpeg WASM. */
  async ensureLoaded(onProgress?: ProgressCallback): Promise<any> {
    if (this.ffmpeg && this.loaded) return this.ffmpeg;
    if (this.loading) {
      await this.loading;
      return this.ffmpeg!;
    }

    this.loading = (async () => {
      onProgress?.({
        state: "loading-wasm",
        percent: -1,
        message: "Loading FFmpeg WASM...",
      });

      const { FFmpeg } = await import("@ffmpeg/ffmpeg");
      const { toBlobURL } = await import("@ffmpeg/util");

      this.ffmpeg = new FFmpeg();

      // Progress logging
      this.ffmpeg.on("log", ({ message }: { message: string }) => {
        // Parse FFmpeg progress output
        const timeMatch = message.match(/time=(\d+:\d+:\d+\.\d+)/);
        if (timeMatch) {
          onProgress?.({
            state: "processing",
            percent: -1, // FFmpeg doesn't give total easily
            message: `Encoding... ${timeMatch[1]}`,
            substep: message,
          });
        }
      });

      this.ffmpeg.on("progress", ({ progress, time }: { progress: number; time: number }) => {
        onProgress?.({
          state: "processing",
          percent: Math.round(progress * 100),
          message: `Processing... ${Math.round(progress * 100)}%`,
          substep: `Time: ${(time / 1000000).toFixed(1)}s`,
        });
      });

      // Self-hosted by default (/ffmpeg). On Cloudflare Workers the 32 MB wasm
      // exceeds the 25 MiB static-asset limit, so that build points this at a
      // version-pinned jsDelivr copy (see next.config.ts). Only the engine code is
      // downloaded; user files never leave the device either way.
      const base = process.env.NEXT_PUBLIC_FFMPEG_BASE_URL || "/ffmpeg";
      await this.ffmpeg.load({
        // Unbundled ffmpeg class worker, always same-origin (Workers must be).
        classWorkerURL: new URL("/ffmpeg/class/worker.js", window.location.origin).href,
        coreURL: await toBlobURL(`${base}/ffmpeg-core.js`, "text/javascript"),
        wasmURL: await toBlobURL(`${base}/ffmpeg-core.wasm`, "application/wasm"),
      });

      this.loaded = true;
    })().catch((err) => {
      this.ffmpeg = null;
      this.loaded = false;
      this.loading = null;
      throw err;
    });

    await this.loading;
    return this.ffmpeg!;
  }

  /** Write a file into FFmpeg's virtual filesystem. */
  async writeFile(name: string, data: ArrayBuffer | Uint8Array | File): Promise<void> {
    const ff = await this.ensureLoaded();
    if (data instanceof File) {
      const buf = new Uint8Array(await data.arrayBuffer());
      await ff.writeFile(name, buf);
    } else {
      await ff.writeFile(name, new Uint8Array(data));
    }
  }

  /** Read a file from FFmpeg's virtual filesystem. Empty output is a failure, not a result. */
  async readFile(name: string): Promise<Uint8Array> {
    const ff = await this.ensureLoaded();
    let data: Uint8Array | string;
    try {
      data = await ff.readFile(name);
    } catch {
      throw new Error("FFmpeg produced no output for this file.");
    }
    const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
    if (bytes.byteLength === 0) {
      throw new Error("FFmpeg produced an empty file. The input format may not be supported.");
    }
    return bytes;
  }

  /**
   * Execute an FFmpeg command. ffmpeg.wasm resolves with the exit code instead of
   * throwing, so a failed run used to look like success (0-byte or track-less
   * output). Non-zero exit codes now throw with the tail of FFmpeg's log.
   */
  async exec(args: string[]): Promise<void> {
    const ff = await this.ensureLoaded();
    const tail: string[] = [];
    const onLog = ({ message }: { message: string }) => {
      tail.push(message);
      if (tail.length > 8) tail.shift();
    };
    ff.on("log", onLog);
    let code: number;
    try {
      code = await ff.exec(args);
    } finally {
      ff.off("log", onLog);
    }
    if (code !== 0) {
      const reason = tail.filter((l) => /error|invalid|not supported|could not|unable/i.test(l)).pop();
      throw new Error(`FFmpeg failed (exit ${code})${reason ? `: ${reason.trim()}` : ""}`);
    }
  }

  /** Delete a file from the virtual FS. */
  async deleteFile(name: string): Promise<void> {
    const ff = await this.ensureLoaded();
    try {
      await ff.deleteFile(name);
    } catch {
      // File may not exist
    }
  }

  /** Terminate the FFmpeg instance. */
  terminate(): void {
    if (this.ffmpeg) {
      this.ffmpeg.terminate();
      this.ffmpeg = null;
      this.loaded = false;
      this.loading = null;
    }
  }
}

/** Singleton instance. */
export const ffmpegManager = new FFmpegManager();

// ============================================================================
// Helper: get media duration in seconds via FFprobe-like approach
// ============================================================================

async function getMediaDuration(inputName: string): Promise<number> {
  // FFmpeg in browser doesn't have ffprobe. We extract duration from
  // a quick null-output pass.
  let duration = 0;
  const ff = await ffmpegManager.ensureLoaded();

  // Capture log for duration
  const logHandler = ({ message }: { message: string }) => {
    const match = message.match(/Duration:\s*(\d+):(\d+):(\d+)\.(\d+)/);
    if (match) {
      duration =
        parseInt(match[1]) * 3600 +
        parseInt(match[2]) * 60 +
        parseInt(match[3]) +
        parseInt(match[4]) / 100;
    }
  };

  ff.on("log", logHandler);
  // Run a fast null output to get metadata
  try {
    await ff.exec(["-i", inputName, "-f", "null", "-"]);
  } catch {
    // Expected to "fail" since -f null is not always clean
  }
  ff.off("log", logHandler);

  return duration;
}

function getExtension(filename: string): string {
  return filename.split(".").pop()?.toLowerCase() ?? "";
}

function makeResult(
  data: Uint8Array,
  filename: string,
  mimeType: string,
  startTime: number
): TaskResult {
  return {
    data: new Blob([data as unknown as BlobPart], { type: mimeType }),
    filename,
    mimeType,
    durationMs: performance.now() - startTime,
    sizeBytes: data.byteLength,
  };
}

// ============================================================================
// 1. Target-MB Video Compressor
// ============================================================================

export async function compressVideo(
  file: File,
  options: VideoCompressOptions,
  onProgress?: ProgressCallback
): Promise<TaskResult> {
  const t = performance.now();
  await ffmpegManager.ensureLoaded(onProgress);
  const inputName = `input.${getExtension(file.name) || "mp4"}`;
  const outputName = "output.mp4";

  await ffmpegManager.writeFile(inputName, file);

  // Get duration
  const duration = await getMediaDuration(inputName);
  if (duration <= 0) throw new Error("Could not determine video duration");

  // Calculate bitrate (lower audio bitrate on tight targets so video stays clear)
  const targetBits = options.targetSizeBytes * 8;
  const totalBitrate = targetBits / duration;
  const audioBitrate =
    options.audioBitrate != null
      ? options.audioBitrate * 1000
      : totalBitrate < 200000
        ? 64000
        : 128000;
  const videoBitrate = Math.max(
    50000, // minimum 50kbps
    Math.floor(totalBitrate - audioBitrate)
  );

  onProgress?.({
    state: "processing",
    percent: 5,
    message: `Compressing to ~${(options.targetSizeBytes / 1024 / 1024).toFixed(1)}MB (${Math.round(videoBitrate / 1000)}kbps video)...`,
  });

  await ffmpegManager.exec([
    "-i", inputName,
    "-c:v", "libx264",
    "-b:v", `${videoBitrate}`,
    "-c:a", "aac",
    "-b:a", `${audioBitrate}`,
    "-preset", "fast",
    "-movflags", "+faststart",
    "-y", outputName,
  ]);

  const data = await ffmpegManager.readFile(outputName);
  await ffmpegManager.deleteFile(inputName);
  await ffmpegManager.deleteFile(outputName);

  const baseName = file.name.replace(/\.[^.]+$/, "");
  return makeResult(data, `${baseName}_compressed.mp4`, "video/mp4", t);
}

// ============================================================================
// 2. Lossless Stream-Copy Trimmer
// ============================================================================

export async function trimVideo(
  file: File,
  options: VideoTrimOptions,
  onProgress?: ProgressCallback
): Promise<TaskResult> {
  const t = performance.now();
  await ffmpegManager.ensureLoaded(onProgress);

  const inExt = getExtension(file.name) || "mp4";
  // Stream copy can only cut on keyframes and silently drops the video track when
  // the range has none, so the default is an accurate re-encode to MP4.
  const ext = options.frameAccurate === false ? inExt : "mp4";
  const inputName = `input.${inExt}`;
  const outputName = `output.${ext}`;

  await ffmpegManager.writeFile(inputName, file);

  const args = [
    "-i", inputName,
    "-ss", String(options.startTime),
    "-to", String(options.endTime),
  ];

  if (options.frameAccurate === false) {
    args.push("-c", "copy");
  } else {
    args.push(
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p",
      "-c:a", "aac", "-movflags", "+faststart"
    );
  }

  args.push("-y", outputName);

  onProgress?.({
    state: "processing",
    percent: 30,
    message: options.frameAccurate ? "Re-encoding for frame accuracy..." : "Stream-copy trimming...",
  });

  await ffmpegManager.exec(args);

  const data = await ffmpegManager.readFile(outputName);
  await ffmpegManager.deleteFile(inputName);
  await ffmpegManager.deleteFile(outputName);

  const mimeMap: Record<string, string> = {
    mp4: "video/mp4", webm: "video/webm", mkv: "video/x-matroska",
    mov: "video/quicktime", avi: "video/avi",
    mp3: "audio/mpeg", wav: "audio/wav", m4a: "audio/mp4",
    ogg: "audio/ogg", opus: "audio/opus", flac: "audio/flac",
  };

  const baseName = file.name.replace(/\.[^.]+$/, "");
  return makeResult(
    data,
    `${baseName}_trimmed.${ext}`,
    mimeMap[ext] ?? "video/mp4",
    t
  );
}

// ============================================================================
// 3. Universal MP4 Remuxer
// ============================================================================

export async function remuxToMp4(
  file: File,
  onProgress?: ProgressCallback
): Promise<TaskResult> {
  const t = performance.now();
  await ffmpegManager.ensureLoaded(onProgress);

  const ext = getExtension(file.name) || "mp4";
  const inputName = `input.${ext}`;
  const outputName = "output.mp4";

  await ffmpegManager.writeFile(inputName, file);

  onProgress?.({
    state: "processing",
    percent: 10,
    message: "Remuxing to MP4...",
  });

  // Try fast remux first
  try {
    await ffmpegManager.exec([
      "-i", inputName,
      "-c:v", "copy",
      "-c:a", "aac",
      "-movflags", "+faststart",
      "-y", outputName,
    ]);
  } catch {
    // Fall back to full transcode
    onProgress?.({
      state: "processing",
      percent: 20,
      message: "Remux failed, transcoding to MP4...",
    });

    await ffmpegManager.exec([
      "-i", inputName,
      "-c:v", "libx264",
      "-preset", "veryfast",
      "-crf", "23",
      "-pix_fmt", "yuv420p",
      "-c:a", "aac",
      "-movflags", "+faststart",
      "-y", outputName,
    ]);
  }

  const data = await ffmpegManager.readFile(outputName);
  await ffmpegManager.deleteFile(inputName);
  await ffmpegManager.deleteFile(outputName);

  const baseName = file.name.replace(/\.[^.]+$/, "");
  return makeResult(data, `${baseName}.mp4`, "video/mp4", t);
}

// ============================================================================
// 4. Optimized Video to GIF (two-pass palette)
// ============================================================================

export async function videoToGif(
  file: File,
  options: VideoToGifOptions = {},
  onProgress?: ProgressCallback
): Promise<TaskResult> {
  const t = performance.now();
  await ffmpegManager.ensureLoaded(onProgress);

  const fps = Math.max(10, Math.min(30, options.fps ?? 15));
  const width = Math.max(160, Math.min(1080, options.width ?? 480));
  const loop = options.loop ?? 0;

  const inputName = `input.${getExtension(file.name) || "mp4"}`;
  const paletteName = "palette.png";
  const outputName = "output.gif";

  await ffmpegManager.writeFile(inputName, file);

  const filterComplex = `fps=${fps},scale=${width}:-1:flags=lanczos`;

  // Pass 1: Generate palette
  onProgress?.({
    state: "processing",
    percent: 20,
    message: "Generating palette...",
  });

  await ffmpegManager.exec([
    "-i", inputName,
    "-vf", `${filterComplex},palettegen=stats_mode=diff`,
    "-y", paletteName,
  ]);

  // Pass 2: Use palette to create GIF
  onProgress?.({
    state: "processing",
    percent: 50,
    message: "Creating GIF...",
  });

  await ffmpegManager.exec([
    "-i", inputName,
    "-i", paletteName,
    "-lavfi", `${filterComplex}[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=5`,
    "-loop", String(loop),
    "-y", outputName,
  ]);

  const data = await ffmpegManager.readFile(outputName);
  await ffmpegManager.deleteFile(inputName);
  await ffmpegManager.deleteFile(paletteName);
  await ffmpegManager.deleteFile(outputName);

  const baseName = file.name.replace(/\.[^.]+$/, "");
  return makeResult(data, `${baseName}.gif`, "image/gif", t);
}

// ============================================================================
// 5a. Mute Video (strip audio)
// ============================================================================

export async function muteVideo(
  file: File,
  onProgress?: ProgressCallback
): Promise<TaskResult> {
  const t = performance.now();
  await ffmpegManager.ensureLoaded(onProgress);

  const ext = getExtension(file.name) || "mp4";
  const inputName = `input.${ext}`;
  const outputName = `output.${ext}`;

  await ffmpegManager.writeFile(inputName, file);

  await ffmpegManager.exec([
    "-i", inputName,
    "-an",
    "-c:v", "copy",
    "-y", outputName,
  ]);

  const data = await ffmpegManager.readFile(outputName);
  await ffmpegManager.deleteFile(inputName);
  await ffmpegManager.deleteFile(outputName);

  const mimeMap: Record<string, string> = {
    mp4: "video/mp4",
    mov: "video/quicktime",
    webm: "video/webm",
    mkv: "video/x-matroska",
    avi: "video/avi",
  };
  const baseName = file.name.replace(/\.[^.]+$/, "");
  return makeResult(data, `${baseName}_muted.${ext}`, mimeMap[ext] ?? "video/mp4", t);
}

// ============================================================================
// 5b. Extract Audio from Video
// ============================================================================

export async function extractAudio(
  file: File,
  options: AudioConvertOptions = { format: "mp3" },
  onProgress?: ProgressCallback
): Promise<TaskResult> {
  const t = performance.now();
  await ffmpegManager.ensureLoaded(onProgress);

  const inputName = `input.${getExtension(file.name) || "mp4"}`;
  const outputName = `output.${options.format}`;
  const bitrate = options.bitrate ?? 192;

  await ffmpegManager.writeFile(inputName, file);

  const codecMap: Record<string, string> = {
    mp3: "libmp3lame",
    wav: "pcm_s16le",
    m4a: "aac",
    ogg: "libvorbis",
    opus: "libopus",
  };

  const mimeMap: Record<string, string> = {
    mp3: "audio/mpeg",
    wav: "audio/wav",
    m4a: "audio/mp4",
    ogg: "audio/ogg",
    opus: "audio/opus",
  };

  const args = [
    "-i", inputName,
    "-vn",
    "-c:a", codecMap[options.format] ?? "aac",
  ];

  if (options.format !== "wav") {
    args.push("-b:a", `${bitrate}k`);
  }

  args.push("-y", outputName);

  onProgress?.({
    state: "processing",
    percent: 30,
    message: `Extracting audio as ${options.format.toUpperCase()}...`,
  });

  await ffmpegManager.exec(args);

  const data = await ffmpegManager.readFile(outputName);
  await ffmpegManager.deleteFile(inputName);
  await ffmpegManager.deleteFile(outputName);

  const baseName = file.name.replace(/\.[^.]+$/, "");
  return makeResult(
    data,
    `${baseName}.${options.format}`,
    mimeMap[options.format] ?? "audio/mpeg",
    t
  );
}

// ============================================================================
// 5c. Audio Trim with Fade
// ============================================================================

export async function trimAudio(
  file: File,
  options: AudioTrimOptions,
  onProgress?: ProgressCallback
): Promise<TaskResult> {
  const t = performance.now();
  await ffmpegManager.ensureLoaded(onProgress);

  const inputExt = getExtension(file.name) || "mp3";
  const outputFormat = options.format ?? "mp3";
  const inputName = `input.${inputExt}`;
  const outputName = `output.${outputFormat}`;

  await ffmpegManager.writeFile(inputName, file);

  const clipDur = Math.max(0.1, options.endTime - options.startTime);
  const fadeIn = Math.min(options.fadeIn ?? 0, clipDur);
  const fadeOut = Math.min(options.fadeOut ?? 0, clipDur);
  const filters: string[] = [];
  if (fadeIn > 0) {
    filters.push(`afade=t=in:st=0:d=${fadeIn}`);
  }
  if (fadeOut > 0) {
    const fadeStart = Math.max(0, clipDur - fadeOut);
    filters.push(`afade=t=out:st=${fadeStart}:d=${fadeOut}`);
  }

  const args = [
    "-ss", String(options.startTime),
    "-t", String(clipDur),
    "-i", inputName,
  ];

  if (filters.length > 0) {
    args.push("-af", filters.join(","));
  }

  const codecMap: Record<string, string> = {
    mp3: "libmp3lame",
    m4r: "aac",
  };

  args.push("-c:a", codecMap[outputFormat] ?? "libmp3lame");
  // ffmpeg doesn't map the .m4r extension to a muxer; iPhone ringtones are MP4/ipod.
  if (outputFormat === "m4r") args.push("-b:a", "192k", "-f", "ipod");
  args.push("-y", outputName);

  onProgress?.({
    state: "processing",
    percent: 40,
    message: "Trimming audio...",
  });

  await ffmpegManager.exec(args);

  const data = await ffmpegManager.readFile(outputName);
  await ffmpegManager.deleteFile(inputName);
  await ffmpegManager.deleteFile(outputName);

  const mimeMap: Record<string, string> = {
    mp3: "audio/mpeg",
    m4r: "audio/x-m4r",
  };

  const baseName = file.name.replace(/\.[^.]+$/, "");
  return makeResult(
    data,
    `${baseName}_trimmed.${outputFormat}`,
    mimeMap[outputFormat] ?? "audio/mpeg",
    t
  );
}

// ============================================================================
// 5d. Audio Boost (gain / loudnorm)
// ============================================================================

export async function boostAudio(
  file: File,
  options: AudioBoostOptions = {},
  onProgress?: ProgressCallback
): Promise<TaskResult> {
  const t = performance.now();
  await ffmpegManager.ensureLoaded(onProgress);

  const ext = getExtension(file.name) || "mp3";
  const inputName = `input.${ext}`;
  const outputName = `output.${ext}`;

  await ffmpegManager.writeFile(inputName, file);

  let filter: string;
  if (options.normalize) {
    filter = "loudnorm=I=-16:TP=-1.5:LRA=11";
  } else {
    const gain = options.gainDb ?? 3;
    filter = `volume=${gain}dB`;
  }

  const codecMap: Record<string, string> = {
    mp3: "libmp3lame", wav: "pcm_s16le", m4a: "aac",
    ogg: "libvorbis", opus: "libopus", flac: "flac",
  };

  onProgress?.({
    state: "processing",
    percent: 30,
    message: options.normalize ? "Normalizing audio..." : "Adjusting volume...",
  });

  await ffmpegManager.exec([
    "-i", inputName,
    "-af", filter,
    "-c:a", codecMap[ext] ?? "libmp3lame",
    "-y", outputName,
  ]);

  const data = await ffmpegManager.readFile(outputName);
  await ffmpegManager.deleteFile(inputName);
  await ffmpegManager.deleteFile(outputName);

  const mimeMap: Record<string, string> = {
    mp3: "audio/mpeg", wav: "audio/wav", m4a: "audio/mp4",
    ogg: "audio/ogg", opus: "audio/opus", flac: "audio/flac",
  };

  const baseName = file.name.replace(/\.[^.]+$/, "");
  return makeResult(
    data,
    `${baseName}_boosted.${ext}`,
    mimeMap[ext] ?? "audio/mpeg",
    t
  );
}

// ============================================================================
// 5e. Audio Convert (between formats)
// ============================================================================

export async function convertAudio(
  file: File,
  options: AudioConvertOptions,
  onProgress?: ProgressCallback
): Promise<TaskResult> {
  return extractAudio(file, options, onProgress);
}

// ============================================================================
// Barrel export
// ============================================================================

export const mediaEngine = {
  compressVideo,
  trimVideo,
  remuxToMp4,
  videoToGif,
  muteVideo,
  extractAudio,
  trimAudio,
  boostAudio,
  convertAudio,
  ffmpegManager,
} as const;

export type MediaEngine = typeof mediaEngine;

// ============================================================================
// Video speed & rotation (re-encode; exit codes are checked by ffmpegManager)
// ============================================================================

const VIDEO_ENCODE = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p"];

/** atempo accepts 0.5–2.0 per stage, so chain stages for wider ranges. */
function atempoChain(speed: number): string {
  const stages: number[] = [];
  let s = speed;
  while (s > 2) { stages.push(2); s /= 2; }
  while (s < 0.5) { stages.push(0.5); s /= 0.5; }
  stages.push(s);
  return stages.map((v) => `atempo=${v.toFixed(4)}`).join(",");
}

export async function changeVideoSpeed(
  file: File,
  speed: number,
  onProgress?: ProgressCallback
): Promise<TaskResult> {
  const t = performance.now();
  if (!(speed > 0)) throw new Error("Speed must be greater than zero.");
  await ffmpegManager.ensureLoaded(onProgress);
  const inExt = getExtension(file.name) || "mp4";
  const inputName = `input.${inExt}`;
  await ffmpegManager.writeFile(inputName, file);
  onProgress?.({ state: "processing", percent: 30, message: `Changing speed to ${speed}×…` });
  const base = ["-i", inputName, "-filter:v", `setpts=PTS/${speed}`, ...VIDEO_ENCODE];
  try {
    await ffmpegManager.exec([...base, "-filter:a", atempoChain(speed), "-c:a", "aac", "-movflags", "+faststart", "-y", "output.mp4"]);
  } catch {
    // No audio track: retry video-only.
    await ffmpegManager.exec([...base, "-an", "-movflags", "+faststart", "-y", "output.mp4"]);
  }
  const data = await ffmpegManager.readFile("output.mp4");
  await ffmpegManager.deleteFile(inputName);
  await ffmpegManager.deleteFile("output.mp4");
  const baseName = file.name.replace(/\.[^.]+$/, "");
  return makeResult(data, `${baseName}_${speed}x.mp4`, "video/mp4", t);
}

export type VideoRotation = "90" | "180" | "270" | "flip-h" | "flip-v";

export async function rotateVideo(
  file: File,
  rotation: VideoRotation,
  onProgress?: ProgressCallback
): Promise<TaskResult> {
  const t = performance.now();
  await ffmpegManager.ensureLoaded(onProgress);
  const inExt = getExtension(file.name) || "mp4";
  const inputName = `input.${inExt}`;
  await ffmpegManager.writeFile(inputName, file);
  const filter = {
    "90": "transpose=1",
    "180": "transpose=1,transpose=1",
    "270": "transpose=2",
    "flip-h": "hflip",
    "flip-v": "vflip",
  }[rotation];
  onProgress?.({ state: "processing", percent: 30, message: "Rotating video…" });
  try {
    await ffmpegManager.exec([
      "-i", inputName, "-vf", filter, ...VIDEO_ENCODE,
      "-c:a", "aac", "-movflags", "+faststart", "-y", "output.mp4",
    ]);
  } catch {
    // Video without an audio track: retry video-only.
    await ffmpegManager.exec([
      "-i", inputName, "-vf", filter, ...VIDEO_ENCODE,
      "-an", "-movflags", "+faststart", "-y", "output.mp4",
    ]);
  }
  const data = await ffmpegManager.readFile("output.mp4");
  await ffmpegManager.deleteFile(inputName);
  await ffmpegManager.deleteFile("output.mp4");
  const baseName = file.name.replace(/\.[^.]+$/, "");
  return makeResult(data, `${baseName}_rotated.mp4`, "video/mp4", t);
}
