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
  /** Extra links shown with the tools, e.g. exact-size pages: [label, path]. */
  links?: Array<[string, string]>;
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
        ["Photos", "Very large files", "Good", "Good: 25–34% smaller than JPG at the same quality in Google's tests"],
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
      { q: "What format are iPhone ringtones?", a: "M4R, which is AAC audio in an M4A-style file with a different extension. Ringtones can be up to 40 seconds, but tones over 30 seconds often don't appear in the ringtone list, so 30 seconds is the safe length." },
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
    description: "SRT is the simple, universal subtitle format; WebVTT (VTT) is what web players need, with styling and positioning. The differences and when to use each.",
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

  "photo-and-signature-size-for-online-forms": {
    title: "Photo and Signature Size for Online Forms",
    description: "Exam, job and government forms set strict limits on photo and signature size. How to read the requirements and get your files to fit, on your phone.",
    h1: "Photo and signature size for online application forms",
    answer:
      "Many online application forms, including the big bank and staff-selection exams, ask for a recent passport-style photo of 20 to 50 KB and a signature of 10 to 20 KB, both as JPG, often with fixed pixel dimensions such as 200 × 230 and 140 × 60. The exact numbers differ from form to form, so read the notification, then crop, resize and compress to that target before uploading.",
    updated: "1 December 2026",
    table: {
      caption: "What forms usually ask for",
      head: ["", "Photo", "Signature"],
      rows: [
        ["Typical file size", "Often 20–50 KB (some allow up to 100–200 KB)", "Often 10–20 KB"],
        ["Typical dimensions", "For example 200 × 230 pixels", "For example 140 × 60 pixels"],
        ["Format", "JPG / JPEG", "JPG / JPEG"],
        ["Shape", "Portrait, face centred, plain light background", "Wide strip, black or blue ink on white paper"],
        ["Common mistake", "Selfie-style crop, shadows, coloured background", "Lined paper, phone shadow, too much empty space"],
      ],
    },
    sections: [
      {
        h2: "Read the exact requirement first",
        body: [
          "Every recruitment, exam and visa portal publishes its own limits: a minimum and maximum size in KB, sometimes exact dimensions in pixels or centimetres, and the file type. These change between forms and even between years of the same exam, so always use the numbers in your notification rather than a general rule.",
        ],
      },
      {
        h2: "Get a photo to fit",
        body: [
          "Crop first, so the face fills the frame the way the form shows. Then resize if pixel dimensions are given, and compress to the KB limit last: compressing an uncropped photo wastes the size budget on background.",
          "If the form needs a minimum size as well as a maximum (for example 20–50 KB), aim for the middle of the range.",
        ],
      },
      {
        h2: "Get a signature to fit",
        body: [
          "Sign with a dark pen on plain white paper, photograph it in daylight without a shadow, and crop tightly around the signature. A tight crop keeps the signature readable even at 10–20 KB.",
          "Some forms now take the photo live through your webcam or phone camera instead of an upload. If yours does, follow its on-screen instructions; the size rules above don't apply.",
        ],
      },
    ],
    faq: [
      { q: "Why does the form say my photo is too large when it looks small?", a: "The limit is usually in KB (file size), not how big it looks. A phone photo is often 2–5 MB; it needs compressing to the KB limit." },
      { q: "Can I do this on my phone?", a: "Yes. The tools run in your phone's browser, and the photo never leaves the phone." },
      { q: "What's the difference between KB and pixels?", a: "Pixels are the image's dimensions (for example 200 × 230); KB is the file size. Forms may limit either or both." },
    ],
    tools: ["image-compress-kb", "image-crop", "image-resize", "image-passport"],
    links: [
      ["Compress image to 20 KB", "/compress-image-to-20kb"],
      ["Compress image to 50 KB", "/compress-image-to-50kb"],
      ["Compress image to 100 KB", "/compress-image-to-100kb"],
    ],
  },

  "what-is-exif-data": {
    title: "What Is EXIF Data, and Should You Remove It?",
    description: "Photos can carry hidden details: camera, date and time, and often the exact GPS location. What EXIF contains, when it's shared, and how to remove it.",
    h1: "What is EXIF data?",
    answer:
      "EXIF is information your camera or phone saves inside each photo: the device model, settings, date and time, and, if location is switched on, the exact GPS coordinates of where it was taken. Many social networks remove it when you post, but photos sent as files, by email or in cloud links usually keep it, so remove it before sharing photos taken at home.",
    updated: "1 December 2026",
    table: {
      caption: "What EXIF can contain",
      head: ["Field", "Example", "Why it matters"],
      rows: [
        ["GPS location", "Latitude and longitude", "Can reveal your home, school or workplace"],
        ["Date and time", "Exact second the photo was taken", "Shows routines and when you were somewhere"],
        ["Device", "Phone or camera model, sometimes serial number", "Links photos to the same device"],
        ["Camera settings", "Exposure, ISO, lens", "Harmless, useful to photographers"],
        ["Orientation", "Rotate 90°", "Tells apps which way up to show the photo"],
      ],
    },
    sections: [
      {
        h2: "When EXIF gets shared",
        body: [
          "Big social networks generally strip location data from photos you post publicly. It tends to survive when you send the original file: as an email attachment, a document in a chat app, a cloud-storage link, a marketplace upload or a file shared over AirDrop or Bluetooth.",
        ],
      },
      {
        h2: "How removal works here",
        body: [
          "The EXIF remover decodes the photo and saves a fresh copy with no metadata at all, at high quality. It happens in your browser, so the original never leaves your device. Because the photo is re-saved, a JPG changes by a tiny, invisible amount.",
          "To stop new photos recording location, turn off location for the camera app in your phone's privacy settings.",
        ],
      },
    ],
    faq: [
      { q: "Does WhatsApp remove EXIF data?", a: "Photos sent normally are recompressed and lose most metadata. Photos sent as a document keep the original file, EXIF included." },
      { q: "Will removing EXIF change how my photo looks?", a: "No visible change. If a photo appeared sideways afterwards, rotate it with the crop tool, since the orientation tag is removed too." },
      { q: "Can I see a photo's EXIF before removing it?", a: "Most phone galleries show it under photo details or info, including a map if location was saved." },
    ],
    tools: ["image-exif", "image-redact", "image-compress-kb"],
  },

  "how-to-send-large-files": {
    title: "How to Send Large Files (Without Email Limits)",
    description: "Email stops at around 20–25 MB. The ways to send bigger files, from shrinking them to sending them directly between devices without uploading.",
    h1: "How to send large files",
    answer:
      "Email attachments usually stop at 20–25 MB. For anything bigger, either make the file smaller (compress the video or PDF, zip a folder), upload it to cloud storage and send a link, or send it directly from your browser to the other person's with a peer-to-peer transfer, which uploads nothing but needs both of you online at the same time.",
    updated: "1 December 2026",
    table: {
      caption: "Ways to send a large file",
      head: ["Method", "Size", "Uploads your file?", "Both online?"],
      rows: [
        ["Email attachment", "Up to about 20–25 MB", "Yes, to the mail servers", "No"],
        ["Compress first, then email", "Depends how far it shrinks", "Yes", "No"],
        ["Cloud link (Drive, Dropbox…)", "Large, within your storage plan", "Yes, to the cloud provider", "No"],
        ["Peer-to-peer in the browser", "No limit from us", "No, goes device to device", "Yes"],
      ],
    },
    sections: [
      {
        h2: "Make it smaller first",
        body: [
          "Videos and scanned PDFs usually shrink a lot. A phone video can often be compressed to a quarter of its size with little visible difference; a scanned PDF to a fraction. Zipping helps for folders of documents, but barely changes photos and videos, which are already compressed.",
        ],
      },
      {
        h2: "Send directly, device to device",
        body: [
          "A peer-to-peer transfer connects your browser to the receiver's over an encrypted WebRTC connection. Here, a 4-word code introduces the two browsers, then the file travels directly between them and is never stored on a server. Keep both tabs open until it finishes.",
        ],
      },
    ],
    faq: [
      { q: "What's Gmail's attachment limit?", a: "25 MB. Larger files are sent as a Google Drive link instead." },
      { q: "Is peer-to-peer transfer secure?", a: "WebRTC connections are encrypted end to end between the two browsers. The pairing code is single-use and expires after 10 minutes." },
      { q: "Why is my zip almost the same size as the files?", a: "Photos, videos and most PDFs are already compressed, so zipping can't shrink them much." },
    ],
    tools: ["p2p-transfer", "video-compress-mb", "pdf-compress", "archive-zip"],
    links: [["Compress video to 25 MB", "/compress-video-to-25mb"]],
  },

  "are-online-file-converters-safe": {
    title: "Are Online File Converters Safe? How to Check",
    description: "Most online converters upload your file to their server. How to tell whether a tool processes files in your browser instead, and check it yourself in a minute.",
    h1: "Are online file converters safe?",
    answer:
      "Most online converters upload your file to a server, process it there, and keep it for some time. That's a real risk for IDs, contracts and medical documents. A safer kind of tool processes the file in your own browser instead, and you can check which kind you're using: watch the browser's network activity while it works, or disconnect from the internet after the page loads and see if it still works.",
    updated: "1 December 2026",
    table: {
      caption: "Upload-based vs in-browser tools",
      head: ["", "Upload-based converter", "In-browser tool"],
      rows: [
        ["Where your file goes", "To the company's server", "Stays on your device"],
        ["Who could see it", "The service, its hosting provider, anyone who breaches them", "Only you"],
        ["Works offline", "No", "Usually, once loaded"],
        ["Large files", "Limited by upload speed", "Limited by your device's memory"],
      ],
    },
    sections: [
      {
        h2: "Check any tool in a minute",
        body: [
          "Offline test: open the tool, wait for it to load, turn off Wi-Fi and mobile data, then convert a file. If it still works, the processing happened on your device. (Tools with a large engine, like video converters, may need one online run first so the engine is saved.)",
          "Network test (on a computer): open the browser's developer tools (F12), go to the Network tab, then run the tool. An upload-based tool shows a large request carrying your file; an in-browser tool shows none.",
        ],
      },
      {
        h2: "How INeedThis handles your files",
        body: [
          "File tools here run in your browser with WebAssembly and on-device AI. Pages for tools that run fully on your device also tell the browser, through a Content Security Policy, that they may only connect back to this site; you can see that in the page's response headers. AI tools additionally allow the CDNs their model downloads from.",
          "Two features do use a network: the video downloader asks our server to resolve the link you paste, and peer-to-peer transfer uses a pairing service to introduce the two browsers before the file goes directly between them. AI tools download their model once, from a CDN, and never send your file.",
        ],
      },
    ],
    faq: [
      { q: "Do in-browser tools work on phones?", a: "Yes, in modern mobile browsers. Very large videos can run out of memory on older phones." },
      { q: "If a site says 'we delete files after an hour', is that safe?", a: "It's a promise about what happens after the upload. Your file still left your device and sat on someone else's server." },
      { q: "Which kinds of documents should never go to an upload-based converter?", a: "Anything with ID numbers, signatures, bank or medical details, or contracts. Use an in-browser tool for those." },
    ],
    tools: ["pdf-compress", "pdf-to-docx", "pdf-redact", "image-exif"],
  },

  "compress-video-for-email-discord-whatsapp": {
    title: "Compress a Video for Email, Discord or WhatsApp",
    description: "Each app has a size limit. How big your video can be for Gmail, Discord and WhatsApp, and how to get it under the limit without wrecking the quality.",
    h1: "Compress a video for email, Discord or WhatsApp",
    answer:
      "Check the limit, then compress to just under it: 25 MB for a Gmail attachment and 20 MB for Discord without Nitro. WhatsApp recompresses videos you send as normal media; sending the video as a document keeps the original quality and allows much bigger files. If a video still won't fit, trim it first: length matters more than anything else.",
    updated: "1 December 2026",
    table: {
      caption: "Common video size limits",
      head: ["Where", "Limit", "What to do"],
      rows: [
        ["Gmail attachment", "25 MB", "Compress to 25 MB, or it becomes a Drive link"],
        ["Discord (free)", "20 MB", "Compress to 20 MB, trim long clips"],
        ["Discord Nitro Basic / Nitro", "50 MB / 500 MB", "Usually no compression needed"],
        ["WhatsApp", "Videos sent as media are recompressed; documents allow much larger files", "Send as a document to keep quality"],
      ],
    },
    sections: [
      {
        h2: "Why length matters most",
        body: [
          "A video's size is roughly its bitrate multiplied by its length. To fit 25 MB, a 30-second clip can keep a high bitrate, while a 5-minute video has to drop to a much lower one and will look softer. Trimming to the part people need to see is the most effective step.",
        ],
      },
      {
        h2: "How the compressor picks quality",
        body: [
          "You choose the target size; the compressor works out the bitrate that fits that size for your video's length and re-encodes it in your browser. Nothing is uploaded, which also means a long video takes a while on a slow phone.",
        ],
      },
    ],
    faq: [
      { q: "Will compressing a video reduce quality?", a: "Some, because detail is traded for size. Short clips compressed to 25 MB usually look fine; long videos squeezed to 10 MB will look soft." },
      { q: "What's Discord's upload limit?", a: "20 MB per file on a free account, 50 MB with Nitro Basic and 500 MB with Nitro. Discord has changed these several times, so check its help centre if an upload fails." },
      { q: "Should I convert to GIF instead?", a: "Only for short, silent loops. A GIF is usually bigger than an MP4 of the same clip." },
      { q: "Can I just remove the sound to save space?", a: "Audio is a small part of most videos' size, so it helps only a little." },
    ],
    tools: ["video-compress-mb", "video-trim", "video-mute", "video-to-gif"],
    links: [
      ["Compress video to 20 MB (Discord)", "/compress-video-to-20mb"],
      ["Compress video to 25 MB (Gmail)", "/compress-video-to-25mb"],
      ["Compress video to 10 MB", "/compress-video-to-10mb"],
      ["Compress video to 50 MB", "/compress-video-to-50mb"],
    ],
  },

  "how-to-make-a-pdf-from-photos": {
    title: "How to Make a PDF from Photos (Phone or Computer)",
    description: "Turn photos of documents into one PDF: crop each page, put them in order, choose A4 or Letter, and keep the file small enough to upload.",
    h1: "How to make a PDF from photos",
    answer:
      "Crop each photo to the page, select the images in the order you want, and convert them to one PDF on A4 or Letter pages. If the PDF is too big to upload, compress it afterwards. Everything can be done in your phone's browser without installing an app.",
    updated: "1 December 2026",
    sections: [
      {
        h2: "Take better photos of documents",
        body: [
          "Shoot in daylight from straight above, with the page filling the frame and no shadow from your phone. Dark text on plain paper compresses far better than a page photographed at an angle on a patterned table.",
        ],
      },
      {
        h2: "Convert and order the pages",
        body: [
          "Choose the images in the order the pages should appear; each becomes one page. Pick A4 or US Letter to print or upload to forms, or Fit each image to keep each photo's own shape, and set a margin if you want white space around it.",
          "Got the order wrong? Rearrange or delete pages afterwards with the page organiser, rather than starting again.",
        ],
      },
      {
        h2: "Keep the file small",
        body: [
          "Photos make big PDFs. Resize very large photos first, or compress the finished PDF if a portal rejects it.",
        ],
      },
    ],
    faq: [
      { q: "Can I convert HEIC photos from an iPhone?", a: "Yes, HEIC photos are accepted directly." },
      { q: "Will the text in my PDF be searchable?", a: "No. A PDF made from photos contains images of the pages, so the text can't be selected or searched without OCR." },
      { q: "How many photos can I add?", a: "As many as your device's memory allows; dozens of phone photos are fine on most devices." },
    ],
    tools: ["images-to-pdf", "image-crop", "pdf-organize", "pdf-compress"],
  },
};

export const guideSlugs = () => Object.keys(GUIDES);
