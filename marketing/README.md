# Marketing

- `ineedthis-launch-20s.mp4` — 20-second launch video, 1920×1080, 30 fps, H.264 + AAC, -13 LUFS.
- `launch-poster.jpg` — end-card still for thumbnails and link previews.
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
