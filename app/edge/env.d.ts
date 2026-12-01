/* Minimal Workers runtime types for edge/ (the full @cloudflare/workers-types isn't installed). */
declare module "cloudflare:workers" {
  export abstract class DurableObject<Env = unknown> {
    protected ctx: DurableObjectState;
    protected env: Env;
    constructor(ctx: DurableObjectState, env: Env);
  }
}

interface DurableObjectStorage {
  setAlarm(scheduledTime: number): Promise<void>;
  deleteAlarm(): Promise<void>;
  deleteAll(): Promise<void>;
}

interface DurableObjectState {
  storage: DurableObjectStorage;
  acceptWebSocket(ws: WebSocket, tags?: string[]): void;
  getWebSockets(tag?: string): WebSocket[];
}

type DurableObjectId = { readonly __kind?: "DurableObjectId" };
interface DurableObjectStub {
  fetch(request: Request): Promise<Response>;
}
interface DurableObjectNamespace {
  idFromName(name: string): DurableObjectId;
  get(id: DurableObjectId): DurableObjectStub;
}

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

declare class WebSocketPair {
  0: WebSocket;
  1: WebSocket;
}

interface WebSocket {
  accept(): void;
}

interface HTMLRewriterElement {
  setAttribute(name: string, value: string): HTMLRewriterElement;
}
declare class HTMLRewriter {
  on(selector: string, handlers: { element?: (el: HTMLRewriterElement) => void }): HTMLRewriter;
  transform(response: Response): Response;
}

interface ResponseInit {
  webSocket?: WebSocket | null;
}
