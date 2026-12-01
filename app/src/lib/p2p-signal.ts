/**
 * Client for the P2P signaling rooms (edge/signal-room.ts). The room only relays the WebRTC
 * offer and answer between two browsers; the file itself goes browser to browser.
 */
import { ROOM_WORDS } from "./p2p-words";

export type SignalRole = "host" | "guest";

/** "maple-river-otter-lantern": four words, 32 random bits. */
export function newRoomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  return Array.from(bytes, (b) => ROOM_WORDS[b]).join("-");
}

const WORD_SET = new Set<string>(ROOM_WORDS);

/** Accepts "Maple River otter-lantern", "maple.river.otter.lantern", etc. Null if it isn't a valid code. */
export function normalizeRoomCode(input: string): string | null {
  const words = input.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  if (words.length !== 4 || !words.every((w) => WORD_SET.has(w))) return null;
  return words.join("-");
}

/** Link that opens the receive side with the code filled in (the code stays in the #hash). */
export function joinLink(code: string): string {
  return `${window.location.origin}/send-files-p2p#join=${code}`;
}

function socketUrl(code: string, role: SignalRole): string {
  // NEXT_PUBLIC_P2P_SIGNAL_URL points `next dev` at a separately running `wrangler dev`.
  const base =
    process.env.NEXT_PUBLIC_P2P_SIGNAL_URL ||
    `${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.host}`;
  return `${base}/api/p2p-room/${encodeURIComponent(code)}?role=${role}`;
}

/** Quick connect isn't reachable (e.g. `next dev`, or a network that blocks WebSockets). */
export class SignalUnavailableError extends Error {
  constructor() {
    super("Quick connect isn't available right now. Use manual codes instead.");
  }
}

export interface SignalHandlers {
  /** Both browsers are in the room. */
  onPeerJoined?: () => void;
  /** The other browser's offer or answer. */
  onSignal?: (payload: string) => void;
  onPeerLeft?: () => void;
  /** The room refused or ended the connection, with a reason for the user. */
  onError?: (message: string, code: number) => void;
}

export const SIGNAL_CLOSE = { expired: 4000, noHost: 4004, inUse: 4009, tooBig: 4013 } as const;

export class SignalSocket {
  private closedByUs = false;
  private refused = false;

  private constructor(private ws: WebSocket, private handlers: SignalHandlers) {
    ws.onmessage = (e) => {
      let msg: { type?: string; payload?: unknown; reason?: unknown; code?: unknown };
      try {
        msg = JSON.parse(String(e.data));
      } catch {
        return;
      }
      if (msg.type === "peer-joined") handlers.onPeerJoined?.();
      else if (msg.type === "peer-left") handlers.onPeerLeft?.();
      else if (msg.type === "signal" && typeof msg.payload === "string") handlers.onSignal?.(msg.payload);
      else if (msg.type === "error") {
        this.refused = true;
        handlers.onError?.(typeof msg.reason === "string" ? msg.reason : "Connection refused.", Number(msg.code) || 0);
      }
    };
    ws.onclose = (e) => {
      if (this.closedByUs || this.refused) return;
      handlers.onError?.(
        e.code === SIGNAL_CLOSE.tooBig ? "That connection code was too large to send." : "Lost the connection to the pairing service.",
        e.code
      );
    };
  }

  /** Resolves once connected; rejects with SignalUnavailableError if the service can't be reached. */
  static open(code: string, role: SignalRole, handlers: SignalHandlers, timeoutMs = 8000): Promise<SignalSocket> {
    return new Promise((resolve, reject) => {
      let ws: WebSocket;
      try {
        ws = new WebSocket(socketUrl(code, role));
      } catch {
        reject(new SignalUnavailableError());
        return;
      }
      const timer = setTimeout(() => {
        ws.onopen = ws.onerror = null;
        ws.close();
        reject(new SignalUnavailableError());
      }, timeoutMs);
      ws.onopen = () => {
        clearTimeout(timer);
        ws.onerror = null;
        resolve(new SignalSocket(ws, handlers));
      };
      ws.onerror = () => {
        clearTimeout(timer);
        reject(new SignalUnavailableError());
      };
    });
  }

  sendSignal(payload: string) {
    if (this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ type: "signal", payload }));
  }

  close() {
    this.closedByUs = true;
    try {
      this.ws.close(1000, "done");
    } catch {
      /* already closed */
    }
  }
}
