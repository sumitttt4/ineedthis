/**
 * P2P signaling room: a Durable Object that introduces two browsers and then gets out of the way.
 *
 * - Relays the WebRTC offer/answer between exactly one sender ("host") and one receiver
 *   ("guest"). File data never passes through here: it flows browser to browser over WebRTC.
 * - Stores nothing. Messages are forwarded to the live peer and forgotten; a peer that isn't
 *   connected yet doesn't get a backlog (the sender's browser holds its offer until the
 *   receiver arrives). The only thing written to storage is the room's expiry alarm.
 * - Rooms expire 10 minutes after they open, and close when both peers have left.
 * - Uses the WebSocket Hibernation API, so an idle room costs nothing while it waits.
 */
import { DurableObject } from "cloudflare:workers";

const ROOM_TTL_MS = 10 * 60 * 1000;
/** An SDP with all ICE candidates is a few KB; anything far bigger isn't signaling. */
const MAX_MESSAGE_BYTES = 64 * 1024;

/** Close codes the client understands. */
export const CLOSE = {
  expired: 4000,
  noHost: 4004,
  inUse: 4009,
  tooBig: 4013,
} as const;

const send = (ws: WebSocket, msg: Record<string, unknown>) => {
  try {
    ws.send(JSON.stringify(msg));
  } catch {
    /* peer already gone */
  }
};

export class SignalRoom extends DurableObject {
  async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return new Response("Expected a WebSocket", { status: 426 });
    }
    const role = new URL(request.url).searchParams.get("role");
    if (role !== "host" && role !== "guest") return new Response("Bad role", { status: 400 });

    const { 0: client, 1: server } = new WebSocketPair();
    const host = this.ctx.getWebSockets("host")[0];
    const guest = this.ctx.getWebSockets("guest")[0];

    // Refusals are delivered as a message + close code on an accepted socket: browsers can't
    // read the HTTP status of a failed WebSocket handshake, so the user would get no reason.
    const refuse = (code: number, reason: string) => {
      server.accept();
      send(server, { type: "error", code, reason });
      server.close(code, reason);
      return new Response(null, { status: 101, webSocket: client });
    };

    if (role === "host" && host) return refuse(CLOSE.inUse, "That code is already in use.");
    if (role === "guest" && !host) return refuse(CLOSE.noHost, "No sender is waiting with that code.");
    if (role === "guest" && guest) return refuse(CLOSE.inUse, "Someone else already joined with that code.");

    this.ctx.acceptWebSocket(server, [role]);
    if (role === "host") {
      await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS);
    } else {
      // Both sides are here: each learns the other has arrived.
      send(server, { type: "peer-joined" });
      if (host) send(host, { type: "peer-joined" });
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    const size = typeof message === "string" ? message.length : message.byteLength;
    if (size > MAX_MESSAGE_BYTES) {
      ws.close(CLOSE.tooBig, "Message too large");
      return;
    }
    for (const peer of this.ctx.getWebSockets()) {
      if (peer !== ws) {
        try {
          peer.send(message);
        } catch {
          /* gone */
        }
      }
    }
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    await this.left(ws);
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.left(ws);
  }

  private async left(ws: WebSocket) {
    const others = this.ctx.getWebSockets().filter((p) => p !== ws);
    for (const p of others) send(p, { type: "peer-left" });
    if (!others.length) {
      await this.ctx.storage.deleteAlarm();
      await this.ctx.storage.deleteAll();
    }
  }

  async alarm(): Promise<void> {
    for (const ws of this.ctx.getWebSockets()) {
      send(ws, { type: "error", code: CLOSE.expired, reason: "This code expired. Create a new one." });
      try {
        ws.close(CLOSE.expired, "Expired");
      } catch {
        /* gone */
      }
    }
    await this.ctx.storage.deleteAll();
  }
}

/** Room codes are four lowercase words: "maple-river-otter-lantern". */
const ROOM_CODE = /^[a-z]{2,12}(-[a-z]{2,12}){3}$/;

/** Route /api/p2p-room/<code>?role=host|guest to that code's room. */
export function handleSignalRequest(request: Request, env: { SIGNAL_ROOM: DurableObjectNamespace }): Response | Promise<Response> {
  const url = new URL(request.url);
  const code = decodeURIComponent(url.pathname.slice("/api/p2p-room/".length)).toLowerCase();
  if (!ROOM_CODE.test(code)) return new Response("Bad room code", { status: 400 });
  // Only this site's pages may open rooms.
  const origin = request.headers.get("Origin");
  if (origin && new URL(origin).host !== url.host) return new Response("Forbidden", { status: 403 });
  const stub = env.SIGNAL_ROOM.get(env.SIGNAL_ROOM.idFromName(code));
  return stub.fetch(request);
}
