# edge/

Cloudflare-only code that runs beside the Next.js app in the same Worker.

- `worker.ts`: the Worker entry (`main` in `wrangler.jsonc`). Routes `/api/p2p-room/*` to the
  signaling Durable Object and everything else to OpenNext's generated worker.
- `signal-room.ts`: the `SignalRoom` Durable Object that introduces two browsers for P2P transfer.
  It relays the WebRTC offer/answer only, stores nothing, and expires rooms after 10 minutes.

`next dev` has no Durable Objects, so the P2P page falls back to manual code exchange there.
To try the real thing locally: `npm run cf:preview`.
- `host-split.ts`: optional move of the video downloader to its own host. Set the Wrangler var
  `VIDEO_DOWNLOADER_ORIGIN` (e.g. `https://dl.ineedthis.site`) once a proxied DNS record for that
  host exists; the `dl.ineedthis.site/*` route is already in `wrangler.jsonc`. Then the main site's
  `/video-downloader` 301s there, its `/api/video-downloader` answers 410, and the sitemap drops the
  page. Leave the var empty to keep everything on the main host.

## Deploying this branch (first time with the Durable Object)

1. `npm run build` from the repo root (Workers Builds does this). It writes `wrangler.json` with
   `main: app/edge/worker.ts`, the `SIGNAL_ROOM` binding and the `v1-signal-room` migration.
2. `npx wrangler deploy`. The migration creates the SQLite-backed `SignalRoom` class (available on
   the free plan). No KV, R2 or D1 to provision.
3. Check: `curl -sI https://ineedthis.site/compress-video | grep -i cross-origin` shows COOP/COEP;
   `curl -s https://ineedthis.site/api/p2p-room/bad` answers `Bad room code`; on two devices,
   /send-files-p2p → Create code → open the QR link on the other device.
4. Search Console: resubmit `https://ineedthis.site/sitemap.xml` and request indexing for
   `/guides` and a couple of the exact-size pages.
