"use client";

import { useEffect, useRef, useState } from "react";
import Button from "@/components/_ui/button";
import { toast } from "@/components/_ui/toaster";
import {
  ShareP2PIcon,
  UploadCloudIcon,
  CopyIcon,
  CheckCircleIcon,
} from "@/components/_ui/icons";
import { P2PTransfer } from "@/engines/data/data-engine";
import { formatBytes } from "@/lib/utils";
import {
  SIGNAL_CLOSE,
  SignalSocket,
  SignalUnavailableError,
  joinLink,
  newRoomCode,
  normalizeRoomCode,
} from "@/lib/p2p-signal";
import { useLanguage } from "@/components/i18n-provider";

/**
 * Checks a pasted connection code before WebRTC sees it, so the user gets a plain answer
 * ("that's not a full code", "that's an offer, not an answer") instead of a parser error.
 */
function signalError(raw: string, expected: "offer" | "answer"): string | null {
  const who = expected === "answer" ? "receiver" : "sender";
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return `Invalid connection code. Paste the full ${expected} from the ${who}.`;
  }
  const sig = parsed as { type?: unknown; sdp?: unknown } | null;
  if (!sig || typeof sig.sdp !== "string" || !sig.sdp.startsWith("v=") || (sig.type !== "offer" && sig.type !== "answer")) {
    return `Invalid connection code. Paste the full ${expected} from the ${who}.`;
  }
  if (sig.type !== expected) {
    return expected === "answer"
      ? "That's an offer, not an answer. Paste the answer the receiver sends back."
      : "That's an answer, not an offer. Paste the offer the sender created.";
  }
  return null;
}

function Step({ n, done, active, children }: { n: number; done: boolean; active: boolean; children: React.ReactNode }) {
  return (
    <li
      aria-current={active ? "step" : undefined}
      className={`flex items-center gap-2 text-[13px] ${active ? "font-semibold text-foreground" : done ? "text-foreground" : "text-muted-foreground"}`}
    >
      <span
        className={`flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums ${
          done ? "bg-success text-white" : active ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"
        }`}
      >
        {done ? "✓" : n}
      </span>
      {children}
    </li>
  );
}

export default function P2PPanel({ initialFile }: { initialFile?: File } = {}) {
  const { t } = useLanguage();
  const [role, setRole] = useState<"send" | "receive">("send");
  const [connected, setConnected] = useState(false);
  const [transferredPercent, setTransferredPercent] = useState(0);
  const [localSignal, setLocalSignal] = useState("");
  const [remoteSignal, setRemoteSignal] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(initialFile ?? null);
  // A file handed over from another tool ("Continue with") arrives after mount.
  const [seenInitial, setSeenInitial] = useState(initialFile);
  if (initialFile && initialFile !== seenInitial) {
    setSeenInitial(initialFile);
    setSelectedFile(initialFile);
  }
  const [status, setStatus] = useState(initialFile ? `Ready to send ${initialFile.name}. Create a code.` : "Pick a file, then create a code.");
  const [busy, setBusy] = useState(false);
  /** Inline problem with the pasted code, shown next to the box it's about. */
  const [signalProblem, setSignalProblem] = useState<string | null>(null);
  const transferRef = useRef<P2PTransfer | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  /** "quick": 4-word code / QR through the pairing room. "manual": copy-paste the raw codes. */
  const [method, setMethod] = useState<"quick" | "manual">("quick");
  const [roomCode, setRoomCode] = useState("");
  const [qrSvg, setQrSvg] = useState("");
  const [joinInput, setJoinInput] = useState("");
  const [peerJoined, setPeerJoined] = useState(false);
  const socketRef = useRef<SignalSocket | null>(null);

  useEffect(() => {
    return () => {
      socketRef.current?.close();
      transferRef.current?.close();
      transferRef.current = null;
    };
  }, []);

  const closeSocket = () => {
    socketRef.current?.close();
    socketRef.current = null;
  };

  const resetTransfer = () => {
    closeSocket();
    setRoomCode("");
    setQrSvg("");
    setPeerJoined(false);
    transferRef.current?.close();
    transferRef.current = null;
    setConnected(false);
    setTransferredPercent(0);
    setLocalSignal("");
    setSignalProblem(null);
    setBusy(false);
  };

  const createTransfer = () => {
    resetTransfer();
    const transfer = new P2PTransfer({
      onConnected: () => {
        // The browsers found each other: the pairing room has done its job.
        closeSocket();
        setConnected(true);
        setStatus("P2P channel open");
        toast("WebRTC channel connected", { type: "success" });
      },
      onProgress: (percent) => {
        setTransferredPercent(percent);
        setStatus(percent >= 100 ? "Sent. The receiver's browser is saving the file." : `Transferring… ${percent}%`);
      },
      onComplete: (blob, filename) => {
        setTransferredPercent(100);
        setStatus(`Received ${filename}`);
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        toast(`Downloaded ${filename}`, { type: "success" });
      },
      onError: (err) => {
        setStatus(err.message);
        toast("P2P error", { description: err.message, type: "error" });
        setBusy(false);
      },
      onOffer: (sdp) => {
        setLocalSignal(sdp);
      },
    });
    transferRef.current = transfer;
    return transfer;
  };

  const copyText = async (text: string, label: string) => {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    toast(`${label} copied`, { type: "success" });
  };

  const startSendOffer = async () => {
    if (!selectedFile) {
      toast("Select a file to send first", { type: "info" });
      return;
    }
    setBusy(true);
    setStatus("Creating offer & gathering ICE…");
    try {
      const transfer = createTransfer();
      const offer = await transfer.createOffer(selectedFile);
      setLocalSignal(offer);
      setStatus("Offer ready. Send it to the receiver, then paste their answer.");
      toast("Offer ready to share", { type: "success" });
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to create offer");
      toast("Could not create offer", {
        description: err instanceof Error ? err.message : String(err),
        type: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  const applyRemoteAnswer = async () => {
    // Check prerequisites and the code's shape separately, so each gets an accurate message.
    if (!transferRef.current || !localSignal) {
      setSignalProblem("Create an offer first before applying an answer.");
      return;
    }
    if (!remoteSignal.trim()) {
      setSignalProblem("Paste the receiver's answer first.");
      return;
    }
    const problem = signalError(remoteSignal.trim(), "answer");
    if (problem) {
      setSignalProblem(problem);
      return;
    }
    setSignalProblem(null);
    setBusy(true);
    try {
      await transferRef.current.applyAnswer(remoteSignal.trim());
      setStatus("Answer applied. Waiting for the connection…");
      toast("Answer applied", { type: "success" });
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Invalid answer SDP");
      toast("Invalid answer", {
        description: err instanceof Error ? err.message : String(err),
        type: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  const acceptRemoteOffer = async () => {
    if (!remoteSignal.trim()) {
      setSignalProblem("Paste the sender's offer first.");
      return;
    }
    const problem = signalError(remoteSignal.trim(), "offer");
    if (problem) {
      setSignalProblem(problem);
      return;
    }
    setSignalProblem(null);
    setBusy(true);
    setStatus("Accepting offer & creating answer…");
    try {
      const transfer = createTransfer();
      const answer = await transfer.acceptOffer(remoteSignal.trim());
      setLocalSignal(answer);
      setStatus("Answer ready. Send it back to the sender.");
      toast("Answer ready to share", { type: "success" });
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to accept offer");
      toast("Could not accept offer", {
        description: err instanceof Error ? err.message : String(err),
        type: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  /** Quick connect failed to reach the pairing room: fall back to manual codes. */
  const quickUnavailable = (err: unknown) => {
    setBusy(false);
    if (err instanceof SignalUnavailableError) {
      setMethod("manual");
      setStatus(err.message);
      toast("Switched to manual codes", { description: err.message, type: "info" });
    } else {
      setStatus(err instanceof Error ? err.message : "Couldn't connect.");
    }
  };

  const startQuickSend = async (attempt = 0): Promise<void> => {
    if (!selectedFile) return;
    const file = selectedFile;
    setBusy(true);
    const transfer = createTransfer();
    const code = newRoomCode();
    let offer: string | null = null;
    let receiverHere = false;
    let socket: SignalSocket | null = null;
    const sendOffer = () => {
      if (offer && receiverHere) socket?.sendSignal(offer);
    };
    try {
      socket = await SignalSocket.open(code, "host", {
        onPeerJoined: () => {
          receiverHere = true;
          setPeerJoined(true);
          setStatus(offer ? "Receiver joined. Connecting…" : "Receiver joined. Preparing the connection…");
          sendOffer();
        },
        onSignal: async (answer) => {
          try {
            await transfer.applyAnswer(answer);
            setStatus("Connecting directly to the receiver…");
          } catch {
            setStatus("The receiver's browser sent an unusable answer. Create a new code and try again.");
          }
        },
        onPeerLeft: () => {
          if (!transferRef.current || transferRef.current !== transfer) return;
          setPeerJoined(false);
          receiverHere = false;
          setStatus("The receiver left. Share the code again, or create a new one.");
        },
        onError: (message, closeCode) => {
          if (closeCode === SIGNAL_CLOSE.inUse && attempt < 2) {
            void startQuickSend(attempt + 1); // astronomically rare: that code is taken, pick another
            return;
          }
          setStatus(message);
          setRoomCode("");
          setBusy(false);
        },
      });
    } catch (err) {
      transfer.close();
      quickUnavailable(err);
      return;
    }
    socketRef.current = socket;
    setRoomCode(code);
    setStatus("Share the code. Waiting for the receiver…");
    setBusy(false);
    const QRCode = await import("qrcode");
    setQrSvg(await QRCode.toString(joinLink(code), { type: "svg", margin: 1, errorCorrectionLevel: "M" }));
    try {
      offer = await transfer.createOffer(file);
      setLocalSignal(offer);
      sendOffer();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Couldn't prepare the connection.");
    }
  };

  const joinQuick = async (raw: string) => {
    const code = normalizeRoomCode(raw);
    if (!code) {
      setSignalProblem("Enter the 4 words the sender sees, for example maple-river-otter-lantern.");
      return;
    }
    setSignalProblem(null);
    setBusy(true);
    setStatus("Looking for the sender…");
    const transfer = createTransfer();
    try {
      const socket = await SignalSocket.open(code, "guest", {
        onPeerJoined: () => {
          setPeerJoined(true);
          setStatus("Found the sender. Connecting…");
        },
        onSignal: async (offer) => {
          try {
            const answer = await transfer.acceptOffer(offer);
            setLocalSignal(answer);
            socketRef.current?.sendSignal(answer);
            setStatus("Connecting directly to the sender…");
          } catch {
            setStatus("The sender's connection details didn't work. Ask them for a new code.");
          }
        },
        onPeerLeft: () => setStatus("The sender left before the transfer started."),
        onError: (message) => {
          setSignalProblem(message);
          setStatus(message);
          setBusy(false);
        },
      });
      socketRef.current = socket;
      setRoomCode(code);
      setBusy(false);
    } catch (err) {
      transfer.close();
      quickUnavailable(err);
    }
  };

  // Opened from a QR code or shared link: /send-files-p2p#join=maple-river-otter-lantern
  useEffect(() => {
    const m = window.location.hash.match(/join=([a-z-]+)/i);
    if (!m) return;
    window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of the #join link after hydration
    setRole("receive");
    setJoinInput(m[1]);
    void joinQuick(m[1]);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once, on arrival
  }, []);

  const switchMethod = (next: "quick" | "manual") => {
    resetTransfer();
    setRemoteSignal("");
    setMethod(next);
    setStatus(next === "quick" ? "Quick connect: share a 4-word code." : "Manual: exchange connection codes by copy and paste.");
  };

  return (
    <div className="flex flex-col gap-6 max-w-3xl mx-auto py-4">
      <div className="border-border bg-card rounded-2xl border p-6 shadow-sm">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-primary/10 text-primary flex size-10 items-center justify-center rounded-xl">
              <ShareP2PIcon className="size-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-[16px] font-semibold text-foreground">
                  {t("p2p.title")}
                </h2>
                <span className="bg-secondary text-foreground border border-border rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase">
                  {t("p2p.serverless")}
                </span>
              </div>
              <p className="text-muted-foreground mt-0.5 text-[13px]">
                Files stream browser to browser, encrypted. The 4-word code only introduces the two browsers;
                it never carries the file.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 flex border-b border-border gap-4">
          <button
            type="button"
            onClick={() => {
              resetTransfer();
              setRole("send");
              setRemoteSignal("");
              setStatus(method === "quick" ? "Pick a file, then create a code." : "Send mode. Pick a file and create an offer.");
            }}
            className={`pb-2 text-[14px] font-medium transition-colors cursor-pointer border-b-2 ${
              role === "send"
                ? "border-primary text-foreground font-semibold"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {t("p2p.sendTab")}
          </button>
          <button
            type="button"
            onClick={() => {
              resetTransfer();
              setRole("receive");
              setSelectedFile(null);
              setRemoteSignal("");
              setStatus(method === "quick" ? "Enter the sender's 4-word code." : "Receive mode. Paste the sender's offer.");
            }}
            className={`pb-2 text-[14px] font-medium transition-colors cursor-pointer border-b-2 ${
              role === "receive"
                ? "border-primary text-foreground font-semibold"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {t("p2p.receiveTab")}
          </button>
        </div>

        <ol aria-label="Steps" className="mt-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:gap-x-6">
          {method === "quick" ? (
            role === "send" ? (
              <>
                <Step n={1} done={!!selectedFile} active={!selectedFile}>Select a file</Step>
                <Step n={2} done={peerJoined || connected} active={!!selectedFile && !peerJoined && !connected}>Share the code or QR</Step>
                <Step n={3} done={transferredPercent >= 100} active={(peerJoined || connected) && transferredPercent < 100}>Receiver connects</Step>
              </>
            ) : (
              <>
                <Step n={1} done={!!roomCode} active={!roomCode}>Enter the 4-word code</Step>
                <Step n={2} done={connected} active={!!roomCode && !connected}>Connect to the sender</Step>
                <Step n={3} done={transferredPercent >= 100} active={connected && transferredPercent < 100}>Receive the file</Step>
              </>
            )
          ) : role === "send" ? (
            <>
              <Step n={1} done={!!selectedFile} active={!selectedFile}>Select a file</Step>
              <Step n={2} done={!!localSignal} active={!!selectedFile && !localSignal}>Create invite &amp; send it</Step>
              <Step n={3} done={connected} active={!!localSignal && !connected}>Paste their answer to connect</Step>
            </>
          ) : (
            <>
              <Step n={1} done={!!localSignal} active={!localSignal}>Paste the sender&apos;s invite</Step>
              <Step n={2} done={connected} active={!!localSignal && !connected}>Send your answer back</Step>
              <Step n={3} done={transferredPercent >= 100} active={connected && transferredPercent < 100}>Receive the file</Step>
            </>
          )}
        </ol>

        <div className="mt-5 rounded-xl bg-secondary/50 p-4 border border-border">
          <p className="text-[12px] text-muted-foreground font-medium">{t("p2p.status")}</p>
          <p className="text-[14px] font-semibold text-foreground mt-1">{status}</p>
          {(connected || transferredPercent > 0) && (
            <div className="mt-3">
              <div className="h-2 rounded-full bg-border overflow-hidden">
                <div
                  className="h-full bg-primary transition-[width] duration-200"
                  style={{ width: `${Math.max(connected ? 4 : 0, transferredPercent)}%` }}
                />
              </div>
              <div className="mt-2 flex items-center gap-2 text-emerald-500 text-[12px] font-medium">
                {connected && <CheckCircleIcon className="size-4" />}
                <span>
                  {connected ? "Channel active" : "Connecting…"}
                  {transferredPercent > 0 ? ` · ${transferredPercent}%` : ""}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {role === "send" ? (
        <div className="border-border bg-card/60 rounded-2xl border-2 border-dashed p-8 text-center flex flex-col items-center justify-center gap-3">
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0] ?? null;
              setSelectedFile(file);
              if (file) setStatus(`Ready to offer ${file.name}`);
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex flex-col items-center gap-2 cursor-pointer"
          >
            <div className="bg-primary/10 text-primary flex size-12 items-center justify-center rounded-2xl">
              <UploadCloudIcon className="size-6" />
            </div>
            <p className="text-[15px] font-semibold text-foreground">
              {selectedFile
                ? `${selectedFile.name} (${formatBytes(selectedFile.size)})`
                : t("p2p.selectFile")}
            </p>
          </button>
          {method === "quick" ? (
            roomCode ? (
              <div className="mt-2 flex w-full flex-col items-center gap-4 sm:flex-row sm:justify-center sm:gap-6">
                {qrSvg && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrSvg)}`}
                    alt="QR code: scan on the receiving device to connect"
                    className="size-36 rounded-lg border border-border bg-white p-1.5"
                  />
                )}
                <div className="flex flex-col items-center gap-2 sm:items-start">
                  <p className="text-[12px] text-muted-foreground">On the other device, open Receive and type:</p>
                  <p data-testid="room-code" className="font-mono text-[20px] font-semibold tracking-tight text-foreground">
                    {roomCode}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" onClick={() => copyText(joinLink(roomCode), "Link")}>
                      <CopyIcon className="size-3.5" aria-hidden="true" />
                      Copy link
                    </Button>
                    <Button size="sm" variant="ghost" onClick={resetTransfer}>
                      Cancel
                    </Button>
                  </div>
                  <p className="text-[11px] text-muted-foreground">Works once, for 10 minutes.</p>
                </div>
              </div>
            ) : (
              <div className="mt-2 flex flex-col items-center gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  disabled={busy || !selectedFile}
                  aria-describedby={!selectedFile ? "p2p-offer-hint" : undefined}
                  onClick={() => startQuickSend()}
                >
                  {busy ? "Creating code…" : "Create code"}
                </Button>
                {!selectedFile && (
                  <p id="p2p-offer-hint" className="text-[12px] text-muted-foreground">
                    Choose a file first, then create a code for the receiver.
                  </p>
                )}
              </div>
            )
          ) : (
            <>
              <div className="flex flex-wrap gap-2 justify-center mt-2">
                <Button
                  variant="primary"
                  size="sm"
                  disabled={busy || !selectedFile}
                  aria-describedby={!selectedFile ? "p2p-offer-hint" : undefined}
                  onClick={startSendOffer}
                >
                  Create Offer
                </Button>
                <Button variant="secondary" size="sm" disabled={busy} onClick={applyRemoteAnswer}>
                  Apply Answer
                </Button>
                <Button variant="ghost" size="sm" onClick={resetTransfer}>
                  {t("p2p.reset")}
                </Button>
              </div>
              {!selectedFile && (
                <p id="p2p-offer-hint" className="text-[12px] text-muted-foreground">
                  Choose a file first. The offer describes the file you&apos;re about to send.
                </p>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="border-border bg-card/60 rounded-2xl border-2 border-dashed p-8 text-center flex flex-col items-center justify-center gap-3">
          <div className="bg-primary/10 text-primary flex size-12 items-center justify-center rounded-2xl">
            <UploadCloudIcon className="size-6" />
          </div>
          {method === "quick" ? (
            <form
              className="flex w-full max-w-md flex-col items-stretch gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void joinQuick(joinInput);
              }}
            >
              <label htmlFor="p2p-join" className="text-[15px] font-semibold text-foreground">
                Enter the sender&apos;s 4-word code
              </label>
              <p className="text-[12px] text-muted-foreground">Or scan their QR code with this device&apos;s camera.</p>
              <div className="flex gap-2">
                <input
                  id="p2p-join"
                  value={joinInput}
                  onChange={(e) => {
                    setJoinInput(e.target.value);
                    setSignalProblem(null);
                  }}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="maple-river-otter-lantern"
                  aria-invalid={signalProblem ? true : undefined}
                  aria-describedby={signalProblem ? "p2p-join-error" : undefined}
                  className="h-9 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 font-mono text-[14px] text-foreground outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-primary/40 aria-[invalid=true]:border-destructive"
                />
                <Button type="submit" variant="primary" size="md" disabled={busy || !joinInput.trim() || (!!roomCode && !signalProblem)}>
                  {busy ? "Connecting…" : "Connect"}
                </Button>
              </div>
              {signalProblem && (
                <p id="p2p-join-error" role="alert" className="text-left text-[12px] text-destructive">
                  {signalProblem}
                </p>
              )}
            </form>
          ) : (
            <>
              <p className="text-[15px] font-semibold text-foreground">
                Paste the sender offer, then share your answer back
              </p>
              <div className="flex flex-wrap gap-2 justify-center mt-2">
                <Button variant="primary" size="sm" disabled={busy} onClick={acceptRemoteOffer}>
                  Accept Offer & Create Answer
                </Button>
                <Button variant="ghost" size="sm" onClick={resetTransfer}>
                  Reset
                </Button>
              </div>
            </>
          )}
        </div>
      )}

      <p className="-mt-3 text-center text-[12px] text-muted-foreground">
        {method === "quick" ? (
          <>
            Can&apos;t connect?{" "}
            <button type="button" onClick={() => switchMethod("manual")} className="font-medium text-foreground underline underline-offset-4">
              Use manual codes instead
            </button>
          </>
        ) : (
          <button type="button" onClick={() => switchMethod("quick")} className="font-medium text-foreground underline underline-offset-4">
            Use a 4-word code instead
          </button>
        )}
      </p>

      {method === "manual" && (
      <div className="grid gap-4 md:grid-cols-2">
        <div className="border-border bg-card rounded-2xl border p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-[13px] font-medium">
              {role === "send" ? t("p2p.yourOffer") : t("p2p.yourAnswer")}
            </label>
            <Button
              variant="secondary"
              size="sm"
              disabled={!localSignal}
              onClick={() => copyText(localSignal, role === "send" ? "Offer" : "Answer")}
            >
              <CopyIcon className="size-3.5" />
              {t("common.copy")}
            </Button>
          </div>
          <textarea
            value={localSignal}
            readOnly
            rows={8}
            className="border-input bg-background rounded-lg border px-3 py-2 text-[11px] font-mono outline-none resize-y min-h-32"
            placeholder={t("p2p.sdpPlaceholder")}
          />
        </div>

        <div className="border-border bg-card rounded-2xl border p-4 flex flex-col gap-2">
          <label htmlFor="p2p-remote" className="text-[13px] font-medium">
            {role === "send" ? "Paste receiver answer" : "Paste sender offer"}
          </label>
          <textarea
            id="p2p-remote"
            value={remoteSignal}
            onChange={(e) => {
              setRemoteSignal(e.target.value);
              setSignalProblem(null);
            }}
            rows={8}
            aria-invalid={signalProblem ? true : undefined}
            aria-describedby={signalProblem ? "p2p-remote-error" : undefined}
            className="border-input bg-background rounded-lg border px-3 py-2 text-[11px] font-mono outline-none focus:ring-2 focus:ring-primary/50 resize-y min-h-32 aria-[invalid=true]:border-destructive"
            placeholder={role === "send" ? "Paste the answer the receiver sends you" : "Paste the offer the sender sends you"}
          />
          {signalProblem && (
            <p id="p2p-remote-error" role="alert" className="text-[12px] text-destructive">
              {signalProblem}
            </p>
          )}
        </div>
      </div>
      )}
    </div>
  );
}
