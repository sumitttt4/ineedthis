import type { Metadata, Viewport } from "next";
import { Geist_Mono } from "next/font/google";
import { OWNER_SITE, OWNER_X_HANDLE, SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE, absoluteUrl, siteUrl } from "@/lib/site";
import { ThemeProvider } from "@/components/theme-provider";
import { LanguageProvider } from "@/components/i18n-provider";
import CommandPalette from "@/components/search/command-palette";
import "./globals.css";

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: {
    // Home page title: brand, then what people search for. Other pages use the template.
    default: `${SITE_NAME}: Free PDF, Image and Video Tools, No Upload`,
    template: `%s · ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [
    "pdf to word",
    "compress video",
    "heic to jpg",
    "remove exif",
    "private file converter",
    "offline file tools",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: SITE_TAGLINE,
    description: SITE_DESCRIPTION,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TAGLINE,
    description: SITE_DESCRIPTION,
    creator: "@sumitthq",
  },
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }, { url: "/icon-192.png", sizes: "192x192" }],
    apple: "/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: SITE_NAME,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-material="solid"
      className={`${geistMono.variable} font-sans`}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            // The install prompt event fires once, often before React hydrates: catch it here
            // so the Install button (pwa-install-button.tsx) can use it whenever it mounts.
            __html: `window.__installPrompt=null;addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__installPrompt=e;dispatchEvent(new Event("installprompt-ready"))});addEventListener("appinstalled",function(){window.__installPrompt=null;window.__appInstalled=true;dispatchEvent(new Event("installprompt-ready"))});history.scrollRestoration="manual";if('serviceWorker' in navigator){window.addEventListener('load',()=>{navigator.serviceWorker.register('/sw.js?v=${process.env.NEXT_PUBLIC_BUILD_ID}').catch(()=>{});navigator.serviceWorker.ready.then(function(r){var w=r.active;if(w)w.postMessage({type:'cache-urls',urls:[location.href].concat(performance.getEntriesByType('resource').map(function(e){return e.name}))})}).catch(function(){});});}`,
          }}
        />
      </head>
      <body className="font-sans antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify([
              {
                "@context": "https://schema.org",
                "@type": "WebSite",
                name: SITE_NAME,
                url: absoluteUrl("/"),
                description: SITE_DESCRIPTION,
              },
              {
                "@context": "https://schema.org",
                "@type": "Organization",
                name: SITE_NAME,
                url: absoluteUrl("/"),
                logo: absoluteUrl("/icon-512.png"),
                founder: { "@type": "Person", name: "Sumit Sharma", url: OWNER_SITE },
                sameAs: [`https://x.com/${OWNER_X_HANDLE}`],
              },
            ]).replace(/</g, "\\u003c"),
          }}
        />
        {process.env.NEXT_PUBLIC_CF_BEACON_TOKEN && (
          // Cloudflare Web Analytics: cookieless aggregate page views, no PII. Only on when a token is set.
          <script
            defer
            src="https://static.cloudflareinsights.com/beacon.min.js"
            data-cf-beacon={JSON.stringify({ token: process.env.NEXT_PUBLIC_CF_BEACON_TOKEN, spa: true })}
          />
        )}
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          // Kill transitions for the frame the theme class flips. Otherwise every surface with a
          // background-color transition animates between token sets, and GPU-composited Chrome
          // can leave the header search, theme button and hero dropzone painted in the old theme.
          disableTransitionOnChange
        >
          <LanguageProvider>
            {children}
            <CommandPalette />
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
