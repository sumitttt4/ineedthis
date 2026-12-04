/**
 * On-device OCR with tesseract.js. The engine (WebAssembly) and the language data download from
 * jsDelivr at pinned versions the first time, then come from the browser cache. The image itself
 * never leaves the device.
 */

const TESSERACT = "7.0.0";
const CORE = "7.0.0";
const DATA = "1.0.0";

export const OCR_LANGS: Array<[string, string]> = [
  ["eng", "English"],
  ["hin", "Hindi"],
  ["spa", "Spanish"],
  ["fra", "French"],
  ["deu", "German"],
  ["por", "Portuguese"],
];

export interface OcrWord {
  text: string;
  /** Pixel box in the recognised image. */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface OcrResult {
  text: string;
  words: OcrWord[];
}

type Worker = {
  recognize: (img: unknown, opts?: unknown, output?: unknown) => Promise<{ data: OcrData }>;
  terminate: () => Promise<unknown>;
};
type OcrData = {
  text: string;
  blocks?: Array<{ paragraphs: Array<{ lines: Array<{ words: Array<{ text: string; bbox: { x0: number; y0: number; x1: number; y1: number } }> }> }> }> | null;
};

/** Starts an OCR engine for one language. Call `terminate()` when done. */
export async function createOcr(lang: string, onProgress?: (message: string, fraction: number) => void) {
  const { createWorker } = await import("tesseract.js");
  const worker = (await createWorker(lang, 1, {
    workerPath: `https://cdn.jsdelivr.net/npm/tesseract.js@${TESSERACT}/dist/worker.min.js`,
    corePath: `https://cdn.jsdelivr.net/npm/tesseract.js-core@${CORE}`,
    langPath: `https://cdn.jsdelivr.net/npm/@tesseract.js-data/${lang}@${DATA}/4.0.0_best_int`,
    logger: (m: { status: string; progress: number }) => {
      if (/loading|initializ/i.test(m.status)) onProgress?.("Loading the text recognition engine (first time only)…", m.progress);
    },
  })) as unknown as Worker;

  return {
    async read(image: HTMLCanvasElement | Blob): Promise<OcrResult> {
      const { data } = await worker.recognize(image, {}, { text: true, blocks: true });
      const words: OcrWord[] = [];
      for (const b of data.blocks ?? [])
        for (const p of b.paragraphs)
          for (const l of p.lines)
            for (const w of l.words) {
              if (w.text.trim()) words.push({ text: w.text, ...w.bbox });
            }
      return { text: data.text, words };
    },
    terminate: () => worker.terminate(),
  };
}
