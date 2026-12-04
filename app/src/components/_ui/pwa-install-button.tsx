"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Button from "@/components/_ui/button";
import Dialog from "@/components/_ui/dialog";
import { Share } from "lucide-react";
import { DownloadIcon, CheckCircleIcon } from "@/components/_ui/icons";
import { useLanguage } from "@/components/i18n-provider";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

declare global {
  interface Window {
    /** Captured by the inline script in layout.tsx, which runs before hydration. */
    __installPrompt?: BeforeInstallPromptEvent | null;
    __appInstalled?: boolean;
  }
}

type Platform = "ios" | "mac-safari" | "firefox-desktop" | "android" | "chromium";

function detectPlatform(): Platform {
  const ua = navigator.userAgent.toLowerCase();
  // iPadOS reports itself as a Mac; touch support gives it away.
  if (/iphone|ipad|ipod/.test(ua) || (/macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/android/.test(ua)) return "android";
  if (/firefox|fxios/.test(ua)) return "firefox-desktop";
  if (/safari/.test(ua) && !/chrome|chromium|crios|edg/.test(ua)) return "mac-safari";
  return "chromium";
}

function detectStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

/** The captured prompt and installed flag, as an external store the inline script updates. */
function subscribe(cb: () => void) {
  window.addEventListener("installprompt-ready", cb);
  return () => window.removeEventListener("installprompt-ready", cb);
}
const getPrompt = () => window.__installPrompt ?? null;
const getInstalled = () => !!window.__appInstalled || detectStandalone();

const Step = ({ n, children }: { n: number; children: React.ReactNode }) => (
  <li className="flex items-start gap-2.5">
    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[11px] font-semibold tabular-nums text-primary">{n}</span>
    <span>{children}</span>
  </li>
);

export default function PwaInstallButton({ className = "" }: { className?: string }) {
  const { t } = useLanguage();
  const prompt = useSyncExternalStore(subscribe, getPrompt, () => null);
  const installed = useSyncExternalStore(subscribe, getInstalled, () => false);
  const [platform, setPlatform] = useState<Platform>("chromium");
  const [showHelp, setShowHelp] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only detection after hydration
    setPlatform(detectPlatform());
  }, []);

  const handleClick = async () => {
    if (installed || busy) return;
    if (!prompt) {
      setShowHelp(true);
      return;
    }
    setBusy(true);
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === "accepted") window.__appInstalled = true;
    } catch {
      setShowHelp(true);
    } finally {
      // A prompt can only be used once; the browser fires a fresh one later if it allows.
      window.__installPrompt = null;
      window.dispatchEvent(new Event("installprompt-ready"));
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-disabled={installed || undefined}
        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[12px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/60 ${
          installed
            ? "cursor-default border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
            : "cursor-pointer border-border bg-secondary/80 text-foreground hover:border-primary/40 hover:bg-secondary hover:text-primary"
        } ${className}`}
        title={installed ? "INeedThis is installed on this device" : "Install INeedThis as an app"}
      >
        {installed ? (
          <>
            <CheckCircleIcon className="size-3.5" aria-hidden="true" />
            <span>{t("pwa.installed")}</span>
          </>
        ) : (
          <>
            <DownloadIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
            <span>{busy ? "Installing…" : t("pwa.installApp")}</span>
          </>
        )}
      </button>

      <Dialog
        open={showHelp}
        onClose={() => setShowHelp(false)}
        title={platform === "ios" ? "Install on iPhone or iPad" : platform === "firefox-desktop" ? "Install from another browser" : "Install INeedThis"}
        description="Get an app icon that opens straight to your tools. Files still never leave your device."
        maxWidth="sm:max-w-[420px]"
        footer={
          <Button variant="primary" size="sm" data-autofocus onClick={() => setShowHelp(false)}>
            Got it
          </Button>
        }
      >
        <ol className="flex flex-col gap-3 text-[13px] text-muted-foreground">
          {platform === "ios" ? (
            <>
              <Step n={1}>
                Open this page in <strong className="text-foreground">Safari</strong> and tap the <strong className="text-foreground">Share</strong> icon{" "}
                <Share className="inline size-4 -translate-y-px text-primary" aria-hidden="true" />.
              </Step>
              <Step n={2}>Choose <strong className="text-foreground">Add to Home Screen</strong>. You may need to scroll the list.</Step>
              <Step n={3}>Tap <strong className="text-foreground">Add</strong>.</Step>
            </>
          ) : platform === "mac-safari" ? (
            <>
              <Step n={1}>In Safari&apos;s menu bar, choose <strong className="text-foreground">File → Add to Dock</strong>.</Step>
              <Step n={2}>Click <strong className="text-foreground">Add</strong>. It opens like any other app.</Step>
            </>
          ) : platform === "firefox-desktop" ? (
            <>
              <Step n={1}>Firefox on computers can&apos;t install web apps yet.</Step>
              <Step n={2}>Open this site in <strong className="text-foreground">Chrome</strong>, <strong className="text-foreground">Edge</strong> or <strong className="text-foreground">Safari</strong> and choose Install app, or bookmark it in Firefox.</Step>
            </>
          ) : platform === "android" ? (
            <>
              <Step n={1}>Open the browser menu (⋮).</Step>
              <Step n={2}>Choose <strong className="text-foreground">Install app</strong> or <strong className="text-foreground">Add to Home screen</strong>.</Step>
              <Step n={3}>Not there? It may already be installed: check your home screen and app drawer.</Step>
            </>
          ) : (
            <>
              <Step n={1}>Click the install icon at the right end of the address bar.</Step>
              <Step n={2}>
                No icon? Open the browser menu and choose <strong className="text-foreground">Cast, save and share → Install page as app</strong> (Chrome) or{" "}
                <strong className="text-foreground">Apps → Install this site as an app</strong> (Edge).
              </Step>
              <Step n={3}>If neither is offered, it&apos;s probably already installed. Look for INeedThis in your apps.</Step>
            </>
          )}
        </ol>
      </Dialog>
    </>
  );
}
