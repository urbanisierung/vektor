/** One connection attempt over either protocol. */
export interface Link {
  send(packet: Uint8Array<ArrayBuffer>): void;
  close(): void;
}

export interface LinkEvents {
  open(): void;
  packet(data: Uint8Array): void;
  /** May repeat, and may follow `close()`; the receiver ignores stale links. */
  closed(): void;
}

export interface Offer {
  port: number;
  hash: string | null;
}

export function webSocketLink(url: string, events: LinkEvents): Link {
  const socket = new WebSocket(url);
  socket.binaryType = "arraybuffer";
  socket.addEventListener("open", () => events.open());
  socket.addEventListener("close", () => events.closed());
  socket.addEventListener("message", (e: MessageEvent<unknown>) => {
    if (e.data instanceof ArrayBuffer) events.packet(new Uint8Array(e.data));
  });
  return {
    send(packet) {
      if (socket.readyState === WebSocket.OPEN) socket.send(packet);
    },
    close: () => socket.close(),
  };
}

/** Datagrams handed to the browser and not taken yet. */
const MAX_PENDING = 8;

export function webTransportLink(url: string, hash: string | null, events: LinkEvents): Link {
  const options: WebTransportOptions = {
    requireUnreliable: true,
    congestionControl: "low-latency",
  };
  if (hash !== null) {
    const value = Uint8Array.from(atob(hash), (c) => c.charCodeAt(0));
    options.serverCertificateHashes = [{ algorithm: "sha-256", value }];
  }
  const session = new WebTransport(url, options);
  let writer: WritableStreamDefaultWriter<Uint8Array> | undefined;
  let closed = false;
  let pending = 0;
  const lost = () => events.closed();

  async function run(): Promise<void> {
    await session.ready;
    if (closed) return;
    writer = session.datagrams.writable.getWriter();
    const reader: ReadableStreamDefaultReader<Uint8Array> = session.datagrams.readable.getReader();
    events.open();
    for (;;) {
      const { value, done } = await reader.read();
      if (done || closed) break;
      events.packet(value);
    }
    lost();
  }
  run().catch(lost);
  session.closed.then(lost, lost);

  return {
    send(packet) {
      // Not `desiredSize`: it is 0 between two packets of the same turn. A backlog means the
      // packet is already late; drop it.
      if (!writer || pending >= MAX_PENDING) return;
      pending++;
      writer.write(packet.slice()).then(() => pending--, lost);
    },
    close() {
      closed = true;
      try {
        session.close();
      } catch {
        // Some browsers throw when the session already failed.
      }
    },
  };
}

/** The server's WebTransport offer, or null for anything unexpected. */
export async function fetchOffer(url: string, signal: AbortSignal): Promise<Offer | null> {
  try {
    const response = await fetch(url, { signal });
    if (!response.ok) return null;
    const body = (await response.json()) as { webTransport?: Partial<Offer> | null } | null;
    const { port, hash } = body?.webTransport ?? {};
    if (typeof port !== "number") return null;
    return { port, hash: typeof hash === "string" ? hash : null };
  } catch {
    return null;
  }
}
