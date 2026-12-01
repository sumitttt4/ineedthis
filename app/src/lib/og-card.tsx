import { ImageResponse } from "next/og";
import { SITE_DOMAIN } from "@/lib/site";
import { LOGO_DATA_URI } from "@/lib/logo";

export const OG_SIZE = { width: 1200, height: 630 };

/** The 1200×630 social card shared by tool, preset, category and guide pages. */
export function ogCard(heading: string, rawSub: string, path: string, kicker = "INeedThis · free · private") {
  // Keep the card readable: a long answer is cut at a word, a long title gets a smaller size.
  const sub = rawSub.length > 170 ? `${rawSub.slice(0, 168).replace(/\s+\S*$/, "")}…` : rawSub;
  const titleSize = heading.length > 28 ? 64 : 80;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          color: "#ededed",
          background:
            "radial-gradient(70% 90% at 88% 18%, rgba(79,107,255,0.55), transparent 60%), radial-gradient(60% 70% at 70% 110%, rgba(31,53,184,0.6), transparent 70%), #000",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 28, color: "#a1a1a1" }}>
          {/* eslint-disable-next-line jsx-a11y/alt-text, @next/next/no-img-element -- ImageResponse (Satori) needs a plain img */}
          <img src={LOGO_DATA_URI} width={48} height={48} />
          {kicker}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: titleSize, fontWeight: 700, letterSpacing: -3, lineHeight: 1.02 }}>{heading}</div>
          <div style={{ fontSize: 30, color: "#a1a1a1", lineHeight: 1.3, maxWidth: 980 }}>{sub}</div>
        </div>
        <div style={{ display: "flex", fontSize: 26, color: "#8c9bff" }}>{SITE_DOMAIN}/{path}</div>
      </div>
    ),
    OG_SIZE
  );
}
