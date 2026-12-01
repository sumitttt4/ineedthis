# INeedThis launch kit

Everything here is true as of 1 December 2026: 72 tools, free, no sign-up, no watermark, files
processed in the browser. Two features do touch a server (the video downloader resolves links;
P2P transfer uses a pairing service to introduce two browsers) — say "files stay on your device"
about the file tools, and don't claim "zero server" for the whole site.

**Assets:** `ineedthis-launch-20s.mp4` (1920×1080, 20 s, original music, no licensing),
`launch-poster.jpg` (end-card still, use as the video thumbnail).

---

## The core message

- **One line:** Every file tool you need. None of the uploads.
- **Short:** 72 free tools for PDFs, images, video, audio and text that run in your browser. No
  sign-up, no watermark, and your files never leave your device.
- **Why it's different (lead with this):** most "free online converters" upload your file to their
  server. These run on your own device, so they work on IDs, contracts and medical documents you'd
  never upload — and they keep working offline.
- **Proof anyone can check:** open a PDF or image tool, turn off Wi-Fi, use it. It still works.

Use the proof line everywhere. It's the most persuasive thing you have and nobody can argue with it.

---

## X (Twitter) launch thread

**1/** I built 72 file tools that never upload your files.

Edit PDFs, compress images to an exact KB, remove backgrounds, transcribe audio, make QR codes —
all in your browser. Free, no sign-up, no watermark.

ineedthis.site
[attach the 20s video]

**2/** Most "free online converters" upload your file to their server first.

That's fine for a meme. It's not fine for your Aadhaar, a contract, or a medical report.

Here, the work happens on your own device with WebAssembly. Nothing to upload, nothing to delete
later.

**3/** Don't take my word for it: open a PDF or image tool, turn off your Wi-Fi, and use it.

It still works.

**4/** A few I use every week:
• PDF Editor: add text, highlights and a signature
• Compress image to exactly 20/50/100 KB for exam and job forms
• Screenshot Editor: paste, add arrows, pixelate, copy back
• Send a big file straight to another device with a 4-word code

**5/** It's free with no account. Installable as an app, works offline.

Tell me which tool you're missing and I'll build it → ineedthis.site

---

## LinkedIn

I just launched INeedThis: 72 free file tools that run entirely in your browser.

Most online converters upload your documents to a server. That's a quiet risk every time someone
compresses an ID for a form or converts a contract to Word. INeedThis does the work on your own
device instead, so the file never leaves it. You can check: load a PDF or image tool, switch off Wi-Fi, and it
still works.

What's in it:
→ PDF: edit, sign, merge, compress, redact, convert to and from Word
→ Images: compress to an exact KB, remove backgrounds, passport photos, HEIC to JPG
→ Video and audio: compress to a size, trim, MP4 to MP3, AI transcription and subtitles
→ Text and dev: JSON, JWT, regex, hashes, and more

Free, no sign-up, no watermark. I'd love feedback on what to build next.

ineedthis.site

---

## Product Hunt

- **Name:** INeedThis
- **Tagline (≤60):** Every file tool you need. None of the uploads.
- **Description (≤260):** 72 free tools for PDFs, images, video, audio and text that run in your
  browser. Edit and sign PDFs, compress images to an exact KB, remove backgrounds, transcribe audio.
  No sign-up, no watermark, and your files never leave your device.
- **Topics:** Productivity, Privacy, Web App, Design Tools
- **Gallery:** video first, then 4 stills (PDF Editor, Screenshot Editor, QR Code, Compress to KB).
- **First comment (maker):**
  > Hi Product Hunt! I kept needing small file tools — shrink a photo to 50 KB for a form, sign a
  > PDF, turn HEIC into JPG — and every site wanted me to upload my documents. So I built them to
  > run in the browser instead. Everything is free with no account. Quick test: open a PDF or image
  > tool, turn off Wi-Fi, and it still works. What tool should I add next?

Launch at 12:01 am Pacific, and reply to every comment on the day.

---

## Show HN

**Title:** Show HN: 72 file tools that run in the browser, nothing uploaded

**Text:** I built INeedThis because most "free" converters upload your files. Everything here runs
client-side: ffmpeg.wasm for video and audio, pdf.js and pdf-lib for PDFs, qpdf compiled to
WebAssembly, and Transformers.js for background removal and Whisper transcription. Pages for local
tools send a Content-Security-Policy that only allows connections back to the site, so you can
verify it in DevTools. Two exceptions, documented on the privacy page: a video-link resolver, and a
pairing service for peer-to-peer transfer (WebRTC; the file goes browser to browser). Feedback
welcome, especially on what breaks on low-memory phones.

HN rewards technical honesty: lead with how it works, mention the exceptions yourself.

---

## Reddit (follow each subreddit's self-promotion rules; read them first)

Post value, not an ad. Good angles:
- **r/privacy, r/degoogle:** "Free file converters that don't upload your files — how to check
  any converter in 30 seconds (offline test)." Link the guide *Are online file converters safe?*
- **Indian exam/job communities (e.g. r/JEENEETards, r/UPSC, r/developersIndia):** "Photo and
  signature under 20 KB / 50 KB for forms without uploading your Aadhaar anywhere." Link the guide
  and /compress-image-to-20kb.
- **r/InternetIsBeautiful:** the site itself, plain title: "72 file tools that run in your browser
  (nothing uploaded)."

---

## Directories to submit to (free)

Product Hunt · Hacker News (Show HN) · AlternativeTo (list it as an alternative to the big PDF and
image converters) · Peerlist · Indie Hackers · BetaList · Uneed · Microlaunch · SaaSHub · Toolify ·
Fazier. Use the Short description above and the poster image.

---

## SEO next steps (after deploy)

1. Google Search Console and Bing Webmaster Tools: add the site, submit
   `https://ineedthis.site/sitemap.xml`, and request indexing for `/`, `/pdf-editor`,
   `/compress-image-to-50kb`, `/guides`.
2. Every launch post links a *specific* page that matches the post (e.g. the forms guide for
   exam communities), not just the home page. That's how the deep pages earn links.
3. Answer real questions on Quora / Reddit / Stack Exchange with the relevant guide when it
   genuinely answers them (format questions, "why is my PDF so big", "photo under 50 KB").
4. Ask tool-list blogs and "best free PDF tools" roundups to include you; the privacy angle is the
   hook.
5. Re-check Search Console after two weeks: pages with impressions but low clicks need a sharper
   title.

## Hashtags

#buildinpublic #privacy #webassembly #productivity #pdf #opensource-tools (use 2–3, not all)
