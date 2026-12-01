import type { MetadataRoute } from "next";
import { TOOL_COUNT } from "@/lib/tool-count";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "INeedThis: private file tools",
    short_name: "INeedThis",
    description:
      `${TOOL_COUNT} tools that run in your browser. PDF, images, video, audio, text and dev utilities. Your files never leave your device.`,
    start_url: "/",
    display: "standalone",
    background_color: "#000000",
    theme_color: "#000000",
    orientation: "any",
    categories: ["productivity", "utilities"],
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
