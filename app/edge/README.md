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
