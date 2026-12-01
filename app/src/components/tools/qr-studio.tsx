"use client";

/**
 * QR Code Studio. The preview is derived from the inputs, so every edit or tab
 * switch redraws it, and both downloads encode exactly what the preview shows.
 */

import { useEffect, useId, useMemo, useState } from "react";
import Button from "@/components/_ui/button";
import { DownloadIcon } from "@/components/_ui/icons";

type Mode = "text" | "wifi" | "upi" | "vcard";
type WifiSecurity = "WPA" | "WEP" | "nopass";

const MODES: Array<[Mode, string]> = [
  ["text", "Text / URL"],
  ["wifi", "Wi‑Fi"],
  ["upi", "UPI"],
  ["vcard", "vCard"],
];

const field =
  "w-full rounded-lg border border-input bg-background px-3 py-2 text-[13px] text-foreground outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-primary/40 aria-[invalid=true]:border-destructive";

/** Wi‑Fi QR fields escape \ ; , " : with a backslash (ZXing / Android / iOS convention). */
const wifiEscape = (s: string) => s.replace(/([\\;,":])/g, "\\$1");
/** vCard 3.0 text escaping. */
const vcardEscape = (s: string) => s.replace(/([\\;,])/g, "\\$1").replace(/\r?\n/g, "\\n");

/** `hint` marks "nothing entered yet": shown as guidance, not as an error. */
type Payload = { content: string; name: string } | { error: string; hint?: boolean };

function textPayload(raw: string): Payload {
  const text = raw.trim();
  if (!text) return { error: "Enter a link or some text to encode.", hint: true };
  // Looks like a link: make sure it is a complete one, not just "https://".
  if (/^(https?:\/\/|www\.)/i.test(text)) {
    try {
      const url = new URL(/^www\./i.test(text) ? `https://${text}` : text);
      if (!/^[^.]+\.[^.]{2,}/.test(url.hostname) && url.hostname !== "localhost") throw new Error();
    } catch {
      return { error: "Finish the link, for example https://example.com." };
    }
  }
  return { content: text, name: "qrcode" };
}

function wifiPayload(ssid: string, password: string, security: WifiSecurity, hidden: boolean): Payload {
  if (!ssid.trim()) return { error: "Enter the network name (SSID).", hint: true };
  if (security !== "nopass" && !password) return { error: "Enter the Wi‑Fi password, or set security to None." };
  if (security === "WPA" && password.length < 8) return { error: "WPA passwords are at least 8 characters." };
  const pass = security === "nopass" ? "" : `P:${wifiEscape(password)};`;
  return {
    content: `WIFI:T:${security};S:${wifiEscape(ssid)};${pass}${hidden ? "H:true;" : ""};`,
    name: `wifi-${slug(ssid) || "network"}`,
  };
}

function upiPayload(vpa: string, payee: string, amount: string, note: string): Payload {
  const id = vpa.trim();
  if (!id) return { error: "Enter a UPI ID, for example name@bank.", hint: true };
  if (!/^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z][a-zA-Z0-9.\-]{1,63}$/.test(id)) return { error: "That UPI ID doesn't look right. It should look like name@bank." };
  const params = new URLSearchParams({ pa: id, pn: payee.trim() || "Payee" });
  const amt = amount.trim();
  if (amt) {
    if (!/^\d{1,7}(\.\d{1,2})?$/.test(amt) || Number(amt) <= 0) return { error: "Amount must be a positive number with up to 2 decimals." };
    params.set("am", Number(amt).toFixed(2));
  }
  if (note.trim()) params.set("tn", note.trim());
  params.set("cu", "INR");
  // URLSearchParams encodes spaces as "+"; UPI apps expect %20.
  // Some UPI apps reject an encoded "@" in the VPA, so it stays literal.
  return { content: `upi://pay?${params.toString().replace(/\+/g, "%20").replace(/%40/g, "@")}`, name: `upi-${slug(id.split("@")[0]) || "payment"}` };
}

function vcardPayload(name: string, phone: string, email: string): Payload {
  const full = name.trim();
  if (!full) return { error: "Enter a contact name.", hint: true };
  if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return { error: "That email address doesn't look right." };
  const parts = full.split(/\s+/);
  const first = parts[0];
  const last = parts.slice(1).join(" ");
  const lines = ["BEGIN:VCARD", "VERSION:3.0", `N:${vcardEscape(last)};${vcardEscape(first)}`, `FN:${vcardEscape(full)}`];
  if (phone.trim()) lines.push(`TEL:${vcardEscape(phone.trim())}`);
  if (email.trim()) lines.push(`EMAIL:${vcardEscape(email.trim())}`);
  lines.push("END:VCARD");
  return { content: lines.join("\n"), name: `contact-${slug(full) || "card"}` };
}

function slug(s: string) {
  return s
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
}

function save(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

const QR_OPTS = { errorCorrectionLevel: "M" as const, margin: 2, color: { dark: "#000000", light: "#ffffff" } };

export default function QrStudio() {
  const uid = useId();
  const [mode, setMode] = useState<Mode>("text");
  const [text, setText] = useState("");
  const [ssid, setSsid] = useState("");
  const [wifiPass, setWifiPass] = useState("");
  const [security, setSecurity] = useState<WifiSecurity>("WPA");
  const [hidden, setHidden] = useState(false);
  const [vpa, setVpa] = useState("");
  const [payee, setPayee] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [vName, setVName] = useState("");
  const [vPhone, setVPhone] = useState("");
  const [vEmail, setVEmail] = useState("");

  const payload = useMemo<Payload>(() => {
    switch (mode) {
      case "wifi":
        return wifiPayload(ssid, wifiPass, security, hidden);
      case "upi":
        return upiPayload(vpa, payee, amount, note);
      case "vcard":
        return vcardPayload(vName, vPhone, vEmail);
      default:
        return textPayload(text);
    }
  }, [mode, text, ssid, wifiPass, security, hidden, vpa, payee, amount, note, vName, vPhone, vEmail]);

  const content = "content" in payload ? payload.content : null;
  const [preview, setPreview] = useState<{ content: string; svg: string } | null>(null);
  const [encodeError, setEncodeError] = useState<string | null>(null);

  // Redraw shortly after typing stops. The old preview stays up meanwhile, so nothing flickers.
  useEffect(() => {
    if (!content) return;
    let cancelled = false;
    const id = setTimeout(async () => {
      try {
        const QRCode = await import("qrcode");
        const svg = await QRCode.toString(content, { ...QR_OPTS, type: "svg" });
        if (!cancelled) {
          setPreview({ content, svg });
          setEncodeError(null);
        }
      } catch {
        if (!cancelled) setEncodeError("That's too much data for one QR code. Shorten it.");
      }
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [content]);

  const error = "error" in payload ? payload.error : encodeError;
  const isHint = "error" in payload && !!payload.hint;
  /** Only offer downloads when the preview on screen is the current input. */
  const ready = !!content && !encodeError && preview?.content === content;
  const svgUrl = useMemo(
    () => (preview ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(preview.svg)}` : null),
    [preview]
  );

  const downloadPng = async () => {
    if (!ready || !content) return;
    const QRCode = await import("qrcode");
    const dataUrl = await QRCode.toDataURL(content, { ...QR_OPTS, width: 1024 });
    save(await (await fetch(dataUrl)).blob(), `${"name" in payload ? payload.name : "qrcode"}.png`);
  };
  const downloadSvg = () => {
    if (!ready || !preview) return;
    save(new Blob([preview.svg], { type: "image/svg+xml" }), `${"name" in payload ? payload.name : "qrcode"}.svg`);
  };

  const errId = `${uid}-err`;
  const invalid = (show: boolean) => (show && error && !isHint ? { "aria-invalid": true as const, "aria-describedby": errId } : {});

  return (
    <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_14rem]">
      <div className="flex min-w-0 flex-col gap-4">
        <div role="group" aria-label="QR code type" className="flex flex-wrap gap-1.5">
          {MODES.map(([id, label]) => (
            <Button
              key={id}
              aria-pressed={mode === id}
              variant={mode === id ? "primary" : "secondary"}
              size="xs"
              onClick={() => setMode(id)}
            >
              {label}
            </Button>
          ))}
        </div>

        {mode === "text" && (
          <label className="flex flex-col gap-1.5 text-[12px] font-medium text-muted-foreground">
            Link or text
            <input
              type="text"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="https://example.com"
              className={field}
              {...invalid(text.trim() !== "")}
            />
          </label>
        )}

        {mode === "wifi" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-[12px] font-medium text-muted-foreground">
              Network name (SSID)
              <input type="text" autoComplete="off" value={ssid} onChange={(e) => setSsid(e.target.value)} placeholder="Home Wi‑Fi" className={field} />
            </label>
            <label className="flex flex-col gap-1.5 text-[12px] font-medium text-muted-foreground">
              Security
              <select value={security} onChange={(e) => setSecurity(e.target.value as WifiSecurity)} className={field}>
                <option value="WPA">WPA / WPA2 / WPA3</option>
                <option value="WEP">WEP</option>
                <option value="nopass">None (open network)</option>
              </select>
            </label>
            {security !== "nopass" && (
              <label className="flex flex-col gap-1.5 text-[12px] font-medium text-muted-foreground">
                Password
                <input
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  value={wifiPass}
                  onChange={(e) => setWifiPass(e.target.value)}
                  placeholder="Network password"
                  className={field}
                  {...invalid(wifiPass !== "")}
                />
              </label>
            )}
            <label className="flex items-center gap-2 self-end pb-2 text-[13px] text-foreground">
              <input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)} className="size-4 cursor-pointer accent-primary" />
              Hidden network
            </label>
          </div>
        )}

        {mode === "upi" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-[12px] font-medium text-muted-foreground">
              UPI ID
              <input
                type="text"
                autoComplete="off"
                spellCheck={false}
                value={vpa}
                onChange={(e) => setVpa(e.target.value)}
                placeholder="name@bank"
                className={field}
                {...invalid(vpa.trim() !== "")}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-[12px] font-medium text-muted-foreground">
              Payee name
              <input type="text" value={payee} onChange={(e) => setPayee(e.target.value)} placeholder="Shop or person" className={field} />
            </label>
            <label className="flex flex-col gap-1.5 text-[12px] font-medium text-muted-foreground">
              Amount in ₹ (optional)
              <input
                type="text"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Payer chooses"
                className={`${field} tabular-nums`}
                {...invalid(amount.trim() !== "")}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-[12px] font-medium text-muted-foreground">
              Note (optional)
              <input type="text" maxLength={80} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Order #1042" className={field} />
            </label>
          </div>
        )}

        {mode === "vcard" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-[12px] font-medium text-muted-foreground sm:col-span-2">
              Full name
              <input type="text" autoComplete="off" value={vName} onChange={(e) => setVName(e.target.value)} placeholder="Asha Verma" className={field} />
            </label>
            <label className="flex flex-col gap-1.5 text-[12px] font-medium text-muted-foreground">
              Phone (optional)
              <input type="tel" autoComplete="off" value={vPhone} onChange={(e) => setVPhone(e.target.value)} placeholder="+91 98765 43210" className={field} />
            </label>
            <label className="flex flex-col gap-1.5 text-[12px] font-medium text-muted-foreground">
              Email (optional)
              <input
                type="email"
                autoComplete="off"
                value={vEmail}
                onChange={(e) => setVEmail(e.target.value)}
                placeholder="asha@example.com"
                className={field}
                {...invalid(vEmail.trim() !== "")}
              />
            </label>
          </div>
        )}

        <p
          id={errId}
          aria-live="polite"
          className={`min-h-[1.25rem] text-[12px] ${error && !isHint ? "text-destructive" : "text-muted-foreground"}`}
        >
          {error ?? (mode === "upi" ? "Works with any UPI app. Leave the amount empty to let the payer choose." : "The preview updates as you type.")}
        </p>
      </div>

      <div className="flex flex-col items-center gap-3">
        <div
          className={`relative flex size-56 items-center justify-center overflow-hidden rounded-xl border border-border bg-white p-2 transition-opacity duration-150 sm:size-full sm:aspect-square ${
            content ? "opacity-100" : "opacity-40"
          }`}
        >
          {svgUrl && content ? (
            // A data: URL of the SVG: crisp at any size, and the exact markup the SVG download saves.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={svgUrl} alt="QR code preview" className="size-full" />
          ) : (
            <span className="px-4 text-center text-[12px] text-neutral-500">Your QR code appears here</span>
          )}
        </div>
        <div className="flex w-full gap-2">
          <Button variant="primary" size="sm" className="flex-1" disabled={!ready} onClick={downloadPng}>
            <DownloadIcon className="size-3.5" aria-hidden="true" />
            PNG
          </Button>
          <Button variant="secondary" size="sm" className="flex-1" disabled={!ready} onClick={downloadSvg}>
            <DownloadIcon className="size-3.5" aria-hidden="true" />
            SVG
          </Button>
        </div>
      </div>
    </div>
  );
}
