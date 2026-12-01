# Marketing

- `ineedthis-launch-20s.mp4` — 20-second launch video, 1920×1080, 30 fps, H.264 + AAC, -13 LUFS.
- `launch-poster.jpg` — end-card still for thumbnails and link previews.
- `ineedthis-launch-montage-20s.mp4` — 20-second montage cut (horizon arcs of file materials, serif type), poster `launch-montage-poster.jpg`.
- `ineedthis-launch-shaders-20s.mp4` — the montage rebuilt with real Paper Shaders (dithering, mesh, grain, warp, swirl, fluted glass, halftone) and fast product close-ups; poster `launch-shaders-poster.jpg`.
- **`ineedthis-launch-final-20s.mp4` — recommended cut.** Real site screenshots in a browser card on top, shader horizons (dithering + gradients) cutting fast behind, Manrope only. Poster `launch-final-poster.jpg`.
- `ineedthis-launch-final-9x16.mp4` — vertical (1080×1920) version of the final cut for Reels, TikTok and Shorts; poster `launch-final-9x16-poster.jpg`. Sources in `final-source-9x16/` (UI images shared with `final-source/ui`).
- `launch-post.md` — ready-to-post launch copy for X, LinkedIn, Reels/TikTok/Shorts.
- `launch-kit.md` — copy for X, LinkedIn, Product Hunt, Show HN, Reddit, directories, and SEO next steps.

## The video

Original and licence-free: the music is synthesised by `video-source/music.py` (numpy only), and the
visuals are real screenshots of the site composed in `video-source/comp.html`.

Timeline (120 BPM, one 2-second bar per scene, so every cut lands on the beat):

| Time | Scene | Music |
|---|---|---|
| 0–2 s | Logo | Soft pad and plucked arpeggio |
| 2–4 s | "Every file tool you need. / None of the uploads." | Riser |
| 4–12 s | Four tools: PDF Editor, QR codes, Screenshot Editor, Text to Image | Drop: kick, bass, hats |
| 12–16 s | 72 tools · Free · No sign-up · No watermark | Claps join |
| 16–18 s | "Your files never leave your device." | Half-time |
| 18–20 s | End card: ineedthis.site | Impact, C major rings out |

### Re-render

```bash
# 1. Production build of the app running on :3200, then capture fresh screenshots
node video-source/capture.js && node video-source/capture2.js
# 2. Music
python3 video-source/music.py music_raw.wav
ffmpeg -i music_raw.wav -af loudnorm=I=-14:TP=-1.2 -ar 48000 music.wav
# 3. Frames (600 at 30 fps) and encode
node video-source/render.js full
ffmpeg -framerate 30 -i frames/%04d.jpg -i music.wav -c:v libx264 -preset slow -crf 18 \
  -pix_fmt yuv420p -c:a aac -b:a 192k -shortest -movflags +faststart ineedthis-launch-20s.mp4
```

The scripts use absolute paths under `/tmp/claude-0/video/`; change them to wherever you run this.

## The montage cut

`ineedthis-launch-montage-20s.mp4` is a different take: a fast montage of curved horizons, each one
a different file material drawn procedurally (a PDF page, pixels, an audio waveform, QR modules,
code, film, a spreadsheet, halftone, a blueprint, an ink signature, redactions, a grain gradient,
plus real tool screenshots). Cuts accelerate from one a second to one every quarter second, and a
serif line is built on the arcs: "Nothing / leaves your / device." Then a sunrise horizon carries
"Every file tool you need." and the logo.

- Visuals: `montage-source/montage.html` (one canvas, deterministic `render(t)`), rendered with
  `node montage-source/render.js full` into 600 frames.
- Music: `montage-source/music2.py`, an original score (mallet ostinato, pizzicato bass, strings
  crescendo, hard stop at 16 s, piano chord and bell for the logo). Normalised to -15 LUFS with
  two-pass *linear* loudnorm so the crescendo isn't flattened.
- Font: Instrument Serif (SIL Open Font License), in `montage-source/fonts/`.

## The shader cut

`ineedthis-launch-shaders-20s.mp4` keeps the montage's edit and score but every surface is a real
Paper Shaders render (the library the site's hero and Text to Image already use): Dithering
(sphere, warp, swirl, ripple, wave, simplex), MeshGradient, GrainGradient, Warp, Swirl, and the
image shaders ImageDithering, HalftoneDots and FlutedGlass run over cropped product screenshots.
Full-bleed product close-ups (clean, or dithered in a duotone) are cut in between.

- `shaders-source/main.jsx`: React composition, deterministic `window.setT(t)`; shaders run with
  `speed={0}` and an explicit `frame`, so every video frame is reproducible.
- Build: `NODE_PATH=app/node_modules esbuild main.jsx --bundle --format=iife --jsx=automatic
  --define:process.env.NODE_ENV='"production"' --outfile=bundle.js`, then
  `node shaders-source/render.js full` (Chromium with SwiftShader WebGL) and encode with the montage
  score (`montage-source/score.wav`).

## The final cut (recommended)

`ineedthis-launch-final-20s.mp4`: the montage's edit and score, with two layers.

- Foreground: real screenshots of 13 tools (captured at 2x from the production build by
  `final-source/capture.js`) in a browser card showing each tool's real URL, popping in on every cut.
- Background: horizon arcs rendered with Paper Shaders (Dithering sphere/warp/swirl/ripple/wave/simplex,
  MeshGradient, GrainGradient, Warp, Swirl), the reference-style montage.
- Type: Manrope only. Words sit on the planet's surface, following the curve.

Build and render: same as the shader cut, from `final-source/`.
