import { fetchOffer, type Link, type LinkEvents, webSocketLink, webTransportLink } from "./link";

/**
 * Moves opaque packets, unreliable and unordered where the browser allows it: WebTransport
 * datagrams first, WebSocket as fallback. Reconnects by itself until `close()`.
 */
export interface Transport {
  /** "connecting" also covers the pause before a reconnect; "closed" only after `close()`. */
  readonly state: "connecting" | "open" | "closed";
  /** Null unless open. */
  readonly kind: "webtransport" | "websocket" | null;
  /** Drops the packet unless open. The bytes are copied before returning. */
  send(packet: Uint8Array<ArrayBuffer>): void;
  close(): void;
}

export interface ConnectOptions {
  /** A connection opened; `onClose` follows exactly once. */
  onOpen?(): void;
  onClose?(): void;
  /** Default true. */
  webTransport?: boolean;
}

const OFFER_TIMEOUT = 2000;
const READY_TIMEOUT = 2000;
const SOCKET_TIMEOUT = 10_000;
const SILENCE_TIMEOUT = 5000;
/** A connection that lived this long resets the backoff; a full server closes sooner. */
const STABLE = 2000;
const BACKOFF_MIN = 500;
const BACKOFF_MAX = 8000;

type Kind = NonNullable<Transport["kind"]>;

// A throwing callback must not take the connection down with it.
function notify(callback: () => void): void {
  try {
    callback();
  } catch (error) {
    queueMicrotask(() => {
      throw error;
    });
  }
}

/** `url` is ws(s)://host/ws, or a path resolved against the location. */
export function connect(
  url: string,
  onPacket: (packet: Uint8Array) => void,
  options: ConnectOptions = {},
): Transport {
  let tryWebTransport = options.webTransport ?? true;
  let closed = false;
  let open = false;
  let sent = false;
  let received = false;
  let openedAt = 0;
  let kind: Kind = "websocket";
  let link: Link | undefined;
  let offer: AbortController | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let backoff = BACKOFF_MIN;
  // Callbacks from anything older than the current attempt are ignored.
  let generation = 0;

  // There is only ever one deadline: connecting, silence or backoff.
  function arm(ms: number, then: () => void): void {
    clearTimeout(timer);
    timer = setTimeout(then, ms);
  }

  function target(protocol: "ws" | "http"): URL {
    const base = typeof location === "undefined" ? undefined : location.href;
    const result = new URL(url, base);
    const secure = result.protocol === "https:" || result.protocol === "wss:";
    result.protocol = secure ? `${protocol}s:` : `${protocol}:`;
    return result;
  }

  function drop(): void {
    generation++;
    clearTimeout(timer);
    offer?.abort();
    link?.close();
    link = undefined;
  }

  function reconnect(): void {
    arm(backoff * (0.8 + 0.4 * Math.random()), attempt);
    backoff = Math.min(backoff * 2, BACKOFF_MAX);
  }

  function attempt(): void {
    if (!tryWebTransport || typeof WebTransport === "undefined") return useWebSocket();
    let info: URL;
    try {
      info = target("http");
    } catch {
      return reconnect();
    }
    info.pathname = `${info.pathname.replace(/\/$/, "")}/info`;
    const mine = ++generation;
    offer = new AbortController();
    arm(OFFER_TIMEOUT, useWebSocket);
    void fetchOffer(info.href, offer.signal).then((found) => {
      if (mine !== generation) return;
      if (!found) return useWebSocket();
      const address = `https://${info.hostname}:${found.port}${info.pathname.slice(0, -"/info".length)}${info.search}`;
      start("webtransport", READY_TIMEOUT, (events) =>
        webTransportLink(address, found.hash, events),
      );
    });
  }

  function useWebSocket(): void {
    start("websocket", SOCKET_TIMEOUT, (events) => webSocketLink(target("ws").href, events));
  }

  function start(next: Kind, limit: number, make: (events: LinkEvents) => Link): void {
    drop();
    const mine = generation;
    kind = next;
    sent = false;
    received = false;
    arm(limit, fail);
    const events: LinkEvents = {
      open() {
        if (mine !== generation) return;
        open = true;
        openedAt = Date.now();
        arm(SILENCE_TIMEOUT, fail);
        notify(() => options.onOpen?.());
      },
      packet(data) {
        if (mine !== generation) return;
        received = true;
        if (Date.now() - openedAt >= STABLE) backoff = BACKOFF_MIN;
        arm(SILENCE_TIMEOUT, fail);
        notify(() => onPacket(data));
      },
      closed() {
        if (mine === generation) fail();
      },
    };
    try {
      link = make(events);
    } catch {
      fail();
    }
  }

  function fail(): void {
    const wasOpen = open;
    open = false;
    drop();
    // Nothing gets through: UDP is probably blocked, so stay on WebSocket. An open connection we
    // sent nothing on (a hidden tab) proves nothing.
    if (kind === "webtransport" && !received && (sent || !wasOpen)) {
      tryWebTransport = false;
      if (!wasOpen) return useWebSocket();
    }
    reconnect();
    if (wasOpen) notify(() => options.onClose?.());
  }

  attempt();

  return {
    get state() {
      if (closed) return "closed";
      return open ? "open" : "connecting";
    },
    get kind() {
      return open ? kind : null;
    },
    send(packet) {
      if (!open) return;
      sent = true;
      link?.send(packet);
    },
    close() {
      if (closed) return;
      closed = true;
      const wasOpen = open;
      open = false;
      drop();
      if (wasOpen) notify(() => options.onClose?.());
    },
  };
}
