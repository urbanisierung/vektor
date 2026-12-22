/**
 * Moves opaque packets, unreliable and unordered where the browser allows it.
 * Foundation: WebSocket only. Owner: ws/net (WebTransport first, WebSocket as fallback).
 */
export interface Transport {
  readonly state: "connecting" | "open" | "closed";
  /** Drops the packet unless open. The bytes are copied before returning. */
  send(packet: Uint8Array<ArrayBuffer>): void;
  close(): void;
}

export function connect(url: string, onPacket: (packet: Uint8Array) => void): Transport {
  const socket = new WebSocket(url);
  socket.binaryType = "arraybuffer";
  socket.addEventListener("message", (e: MessageEvent<unknown>) => {
    if (e.data instanceof ArrayBuffer) onPacket(new Uint8Array(e.data));
  });
  return {
    get state() {
      if (socket.readyState === WebSocket.CONNECTING) return "connecting";
      return socket.readyState === WebSocket.OPEN ? "open" : "closed";
    },
    send(packet) {
      if (socket.readyState === WebSocket.OPEN) socket.send(packet);
    },
    close: () => socket.close(),
  };
}
