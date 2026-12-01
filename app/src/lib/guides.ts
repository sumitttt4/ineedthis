/**
 * Guides: short, factual answers to the format questions people ask before they reach for a
 * tool ("HEIC or JPG?", "why is my PDF so big?"). Each one answers first, compares in a table,
 * explains, and links to the tools that do the job.
 */
export interface Guide {
  title: string;
  description: string;
  h1: string;
  /** The answer in two or three sentences. Shown first, used as the meta description source. */
  answer: string;
  updated: string;
  table?: { caption: string; head: string[]; rows: string[][] };
  sections: Array<{ h2: string; body: string[] }>;
  faq: Array<{ q: string; a: string }>;
  tools: string[];
}

export const GUIDES: Record<string, Guide> = {
  "heic-vs-jpg": {
    title: "HEIC vs JPG: Which Photo Format Should You Use?",
    description: "HEIC photos are about half the size of JPG at similar quality, but many websites and Windows apps can't open them. When to keep HEIC and when to convert.",
    h1: "HEIC vs JPG",
    answer:
      "Keep HEIC on your iPhone: it stores photos at roughly half the size of JPG with similar quality. Convert to JPG when you need to upload, email or open the photo somewhere that doesn't support HEIC, such as many government and job portals and older Windows PCs.",
    updated: "1 December 2026",
    table: {
      caption: "HEIC and JPG compared",
      head: ["", "HEIC", "JPG"],
      rows: [
        ["File size", "About half of JPG at similar quality", "Larger"],
        ["Colour depth", "Up to 10-bit (more shades, better for HDR)", "8-bit"],
        ["Opens on", "Apple devices, recent Android, Windows with an add-on", "Everything"],
        ["Upload forms", "Often rejected", "Accepted almost everywhere"],
        ["Best for", "Storing photos on your phone", "Sharing and uploading"],
      ],
    },
    sections: [
      {
        h2: "What HEIC is",
        body: [
          "HEIC is Apple's name for HEIF images compressed with HEVC (H.265), the same family of compression used for modern video. iPhones have saved photos as HEIC by default since iOS 11 because it saves a lot of storage.",
          "A HEIC file can also hold more than one image, such as a Live Photo's frames or depth data for Portrait mode.",
        ],
      },
      {
        h2: "Why so many sites reject HEIC",
        body: [
          "JPG has been the standard for decades, so every browser, app and upload form understands it. HEIC needs a decoder that isn't built into many systems, so a lot of websites simply accept only JPG and PNG.",
          "If an upload fails or a friend can't open your photo, converting to JPG is the quickest fix. You lose a little efficiency, not visible quality.",
        ],
      },
      {
        h2: "Stop your iPhone saving HEIC",
        body: ["In Settings → Camera → Formats, choose Most Compatible. New photos are then saved as JPG. Photos you already took stay HEIC."],
      },
    ],
    faq: [
      { q: "Does converting HEIC to JPG lose quality?", a: "Slightly, as with any re-save as JPG, but at high quality settings the difference isn't visible. The file usually gets bigger, not smaller." },
      { q: "Can Windows open HEIC files?", a: "Windows 10 and 11 can with the HEIF and HEVC extensions from the Microsoft Store. Without them, convert to JPG." },
      { q: "Is HEIC better than JPG?", a: "For storage, yes: smaller files and more colour depth. For sharing and compatibility, JPG is still the safer choice." },
    ],
    tools: ["image-heic", "image-compress-kb", "image-convert", "image-exif"],
  },

  "png-vs-jpg-vs-webp": {
    title: "PNG vs JPG vs WebP: Which Image Format to Use",
    description: "Use JPG for photos, PNG for screenshots and graphics with sharp edges or transparency, and WebP for smaller images on the web. A plain comparison.",
    h1: "PNG vs JPG vs WebP",
    answer:
      "Use JPG for photos, PNG for screenshots, logos and anything with sharp edges or a transparent background, and WebP when you want smaller files on a website. If a form or app is picky, JPG and PNG are accepted almost everywhere.",
    updated: "1 December 2026",
    table: {
      caption: "PNG, JPG and WebP compared",
      head: ["", "PNG", "JPG", "WebP"],
      rows: [
        ["Compression", "Lossless", "Lossy", "Lossy or lossless"],
        ["Transparency", "Yes", "No", "Yes"],
        ["Photos", "Very large files", "Good", "Good, usually 25–35% smaller than JPG"],
        ["Screenshots, text, logos", "Best", "Blurry edges, artefacts", "Good"],
        ["Support", "Everywhere", "Everywhere", "All modern browsers; some apps and forms don't accept it"],
      ],
    },
    sections: [
      {
        h2: "Lossy vs lossless, in one paragraph",
        body: [
          "Lossless formats like PNG keep every pixel exactly, which is perfect for text and flat colours but makes photos huge. Lossy formats like JPG throw away detail your eye barely notices, which makes photos small but smudges sharp edges such as text in a screenshot.",
        ],
      },
      {
        h2: "When WebP is the right choice",
        body: [
          "WebP was designed for the web and does both: lossy for photos, lossless for graphics, with transparency in either mode. For a website it usually means faster pages at the same quality.",
          "Outside the browser, support is patchier: some image editors, older apps and many upload forms still expect JPG or PNG. Keep the original if you're unsure.",
        ],
      },
      {
        h2: "Quick rules",
        body: [
          "Photo to upload or email: JPG. Screenshot with text: PNG. Logo or cut-out with a transparent background: PNG, or WebP for a website. Images for your own site: WebP.",
        ],
      },
    ],
    faq: [
      { q: "Why is my screenshot blurry when saved as JPG?", a: "JPG compression smears hard edges, which is where text lives. Save screenshots as PNG." },
      { q: "Does converting JPG to PNG improve quality?", a: "No. The detail JPG removed is gone; PNG only stops further loss and makes the file bigger." },
      { q: "Can I upload WebP to Instagram or a government form?", a: "Often not. Convert to JPG first if an upload is rejected." },
    ],
    tools: ["image-convert", "image-compress-kb", "image-resize", "image-bg-remove"],
  },

  "mp4-vs-webm": {
    title: "MP4 vs WebM: Which Video Format Should You Use?",
    description: "MP4 plays almost everywhere and is the safe choice for sharing. WebM is an open web format that browsers handle well but many apps don't. How to choose.",
    h1: "MP4 vs WebM",
    answer:
      "Use MP4 (with H.264 video) when you're sharing a video or uploading it anywhere: it plays on practically every phone, computer, TV and app. WebM is an open format made for the web; browsers play it well, but phones, editors and messaging apps often don't, so convert WebM to MP4 before sharing.",
    updated: "1 December 2026",
    table: {
      caption: "MP4 and WebM compared",
      head: ["", "MP4", "WebM"],
      rows: [
        ["Usual video codecs", "H.264, H.265 (HEVC)", "VP8, VP9, AV1"],
        ["Usual audio codecs", "AAC", "Opus, Vorbis"],
        ["Plays on", "Practically everything", "Browsers; patchy in apps and on some devices"],
        ["Licensing", "Codecs are patent-licensed", "Royalty-free"],
        ["Best for", "Sharing, uploading, editing", "Embedding on websites, screen recordings in browsers"],
      ],
    },
    sections: [
      {
        h2: "Container vs codec",
        body: [
          "MP4 and WebM are containers: boxes that hold a video stream, an audio stream and some timing information. How good and how small the video is depends mostly on the codec inside, not the container.",
          "That's why converting between them sometimes is instant (only the box changes) and sometimes takes a while (the video has to be re-encoded with a codec the new container supports).",
        ],
      },
      {
        h2: "Where WebM comes from",
        body: [
          "Browser screen recorders and some download tools produce WebM, because browsers can encode it without licensing fees. It's a good format; the problem is only that many apps outside the browser can't open it.",
        ],
      },
    ],
    faq: [
      { q: "Why won't my WebM video play on iPhone or WhatsApp?", a: "Support for WebM outside browsers is inconsistent. Convert it to MP4 with H.264 and it will play." },
      { q: "Is WebM smaller than MP4?", a: "With VP9 or AV1 it can be smaller than H.264 at the same quality, but that's the codec, not the container. An MP4 with H.265 is similarly efficient." },
      { q: "Does converting WebM to MP4 lose quality?", a: "Re-encoding loses a little, usually not visibly at sensible settings." },
    ],
    tools: ["video-to-mp4", "video-compress-mb", "video-trim", "screen-recorder"],
  },

  "mp3-vs-wav-vs-m4a": {
    title: "MP3 vs WAV vs M4A: Which Audio Format to Use",
    description: "WAV is uncompressed and huge, MP3 plays everywhere, M4A (AAC) sounds better than MP3 at the same size. Which to pick for music, voice notes and ringtones.",
    h1: "MP3 vs WAV vs M4A",
    answer:
      "Use MP3 when it has to play everywhere, M4A (AAC) when you want better sound at the same file size or it's for Apple devices, and WAV only for editing or recording, because it's uncompressed and about ten times bigger.",
    updated: "1 December 2026",
    table: {
      caption: "MP3, WAV and M4A compared",
      head: ["", "MP3", "M4A (AAC)", "WAV"],
      rows: [
        ["Compression", "Lossy", "Lossy", "None (uncompressed)"],
        ["Size per minute (typical)", "About 1 MB at 128 kbps", "About 1 MB at 128 kbps", "About 10 MB (CD quality)"],
        ["Quality at the same size", "Good", "Better than MP3", "Original quality"],
        ["Plays on", "Everything", "Almost everything", "Everything, but files are big"],
        ["Best for", "Sharing, older players", "Music, iPhone ringtones (as M4R)", "Editing, archiving masters"],
      ],
    },
    sections: [
      {
        h2: "Why WAV is so big",
        body: [
          "CD-quality WAV stores 44,100 samples per second, 16 bits each, for two channels: about 10.6 MB per minute, with nothing thrown away. Great for editing, wasteful for sharing.",
        ],
      },
      {
        h2: "MP3 or M4A?",
        body: [
          "Both are lossy. AAC, the codec inside M4A, is newer and generally sounds better than MP3 at the same bitrate, especially at low bitrates like voice notes. MP3 still wins on compatibility with very old devices and some car stereos.",
          "Converting between lossy formats loses a little more each time, so convert from the original when you can.",
        ],
      },
    ],
    faq: [
      { q: "Does converting MP3 to WAV improve quality?", a: "No. It only makes the file bigger; the detail MP3 removed doesn't come back." },
      { q: "What bitrate should I use for MP3?", a: "128 kbps is fine for voice and casual listening; 192–320 kbps for music you care about." },
      { q: "What format are iPhone ringtones?", a: "M4R, which is AAC audio in an M4A-style file with a different extension, up to 40 seconds." },
    ],
    tools: ["audio-extract-convert", "audio-trim", "audio-booster", "voice-recorder"],
  },

  "how-to-reduce-pdf-file-size": {
    title: "How to Reduce PDF File Size (and Why It's Big)",
    description: "Most large PDFs are big because of images or scanned pages. How to shrink one for email or upload limits, what works, and what won't.",
    h1: "How to reduce a PDF's file size",
    answer:
      "Most large PDFs are big because of the pictures inside them, often full-resolution scans or photos. Bringing those down to around 150 DPI usually cuts the size a lot; removing pages you don't need helps too. A PDF that's mostly text is already small and won't shrink much.",
    updated: "1 December 2026",
    table: {
      caption: "What makes a PDF large, and what helps",
      head: ["Cause", "What helps"],
      rows: [
        ["Scanned pages or phone photos of documents", "Compress images (biggest effect)"],
        ["High-resolution photos in a report", "Compress images"],
        ["Pages you don't need", "Delete or extract pages"],
        ["Many embedded fonts", "Little you can do without re-creating the PDF"],
        ["Mostly text", "Already small; compression barely changes it"],
      ],
    },
    sections: [
      {
        h2: "Why scanned PDFs are so big",
        body: [
          "A scanned page is a photo of a page. At 300 DPI in colour, a single A4 page is several million pixels, and a 20-page scan adds up fast. On screen and for most uploads, 150 DPI is plenty and is a quarter of the pixels.",
        ],
      },
      {
        h2: "What our compressor does",
        body: [
          "It tries two things and keeps the smaller result. First a lossless repack: the PDF's internal streams are recompressed, and text stays selectable. Then it renders each page as a 150 DPI image. That only wins if it saves a lot more (typical for scans and photo-heavy PDFs), and in that case the text becomes part of the page image and can no longer be selected or searched.",
          "It never gives you a file bigger than the one you started with, and it runs in your browser; the PDF isn't uploaded.",
          "If a PDF is still too big, split it into parts or remove pages you don't need, then compress again.",
        ],
      },
      {
        h2: "Common size limits",
        body: ["Gmail attachments: 25 MB. Many government and exam portals: 100 KB to 2 MB per document. Check the limit before you start, so you know how far to go."],
      },
    ],
    faq: [
      { q: "Will compressing a PDF make the text blurry or unselectable?", a: "For text PDFs, no: the lossless repack keeps text exactly as it was. For scans and image-heavy PDFs the compressor may turn pages into 150 DPI images, which still read well on screen but can't be searched or copied from." },
      { q: "Why didn't my PDF get smaller?", a: "It's probably mostly text or already compressed. Removing pages is the remaining option." },
      { q: "Is it safe to compress a confidential PDF here?", a: "Yes. The file is processed by your own browser and never sent to a server." },
    ],
    tools: ["pdf-compress", "pdf-split", "pdf-organize", "pdf-merge"],
  },

  "srt-vs-vtt": {
    title: "SRT vs VTT: Subtitle File Formats Explained",
    description: "SRT is the simple, universal subtitle format; WebVTT (VTT) is what web video players need and supports styling and positioning. Differences and when to use each.",
    h1: "SRT vs VTT subtitles",
    answer:
      "Both are plain-text subtitle files with timestamps. Use SRT for video players, editors and YouTube uploads, where it's the most widely accepted. Use VTT (WebVTT) for video on websites: it's the format HTML5 players read, and it adds styling and positioning.",
    updated: "1 December 2026",
    table: {
      caption: "SRT and VTT compared",
      head: ["", "SRT", "VTT (WebVTT)"],
      rows: [
        ["First line", "Cue number (1)", "WEBVTT"],
        ["Timestamp", "00:01:02,500 (comma)", "00:01:02.500 (dot)"],
        ["Styling and position", "Basic (some players read <i>, <b>)", "Yes: CSS, position, alignment"],
        ["Web video (<track>)", "No", "Yes"],
        ["Accepted by", "Almost every player and editor, YouTube", "Browsers, most web players, YouTube"],
      ],
    },
    sections: [
      {
        h2: "What the files look like",
        body: [
          "An SRT cue is a number, a line like 00:00:01,000 --> 00:00:03,500, then the text and a blank line. A VTT file starts with WEBVTT, uses a dot instead of a comma in timestamps, and the cue number is optional.",
          "Because they're this similar, converting between them is just a matter of rewriting the header and the timestamps.",
        ],
      },
      {
        h2: "Burned-in vs separate subtitles",
        body: [
          "SRT and VTT are separate files the viewer can switch on or off. Burned-in subtitles are drawn into the video pixels and can't be turned off, but they show everywhere, including social feeds that autoplay without sound.",
        ],
      },
    ],
    faq: [
      { q: "Can YouTube use SRT files?", a: "Yes. YouTube accepts both SRT and VTT uploads." },
      { q: "Which format do HTML5 video players need?", a: "WebVTT. The <track> element only reads VTT." },
      { q: "Can I make subtitles from a video automatically?", a: "Yes: our subtitle generator transcribes the speech on your device and exports SRT or VTT." },
    ],
    tools: ["auto-subtitles", "transcribe-audio", "video-trim"],
  },
};

export const guideSlugs = () => Object.keys(GUIDES);
