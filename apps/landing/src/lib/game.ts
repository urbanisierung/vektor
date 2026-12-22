export type Mode = "solo" | "online";

/** Why the game cannot run here, or null when it can. */
export type Blocker = "insecure" | "browser" | "adapter" | null;

export async function findBlocker(
  gpu: Pick<GPU, "requestAdapter"> | undefined,
  secure: boolean,
): Promise<Blocker> {
  if (!gpu) return secure ? "browser" : "insecure";
  // Same request as the engine: a browser can have the API and still offer no graphics card.
  const adapter = await gpu
    .requestAdapter({ powerPreference: "high-performance" })
    .catch(() => null);
  return adapter ? null : "adapter";
}

/**
 * The game's address. The page's own query goes along, so `?tier=low` or `?server=` work here too.
 * `server` is the WebSocket address of a game server on another host; "" means this host.
 */
export function gameUrl(base: string, mode: Mode, search = "", server = ""): string {
  const params = new URLSearchParams(search);
  if (mode === "solo") params.set("offline", "");
  else {
    params.delete("offline");
    if (server && !params.has("server")) params.set("server", server);
  }
  const query = params.toString();
  return `${base.replace(/\/?$/, "/")}play/index.html${query && `?${query}`}`;
}

/** Whether a game server answers. A static host replies to unknown paths too, so the body counts. */
export async function serverAnswers(server = "", get: typeof fetch = fetch): Promise<boolean> {
  const signal = AbortSignal.timeout(5000);
  try {
    if (server) {
      // The game takes a path here too.
      const socket = new URL(server, location.href);
      const url = new URL("/healthz", socket.href.replace(/^ws/, "http"));
      // The other host sends no CORS headers. An opaque answer is enough.
      await get(url, { mode: "no-cors", signal });
      return true;
    }
    const response = await get("/ws/info", { signal });
    return response.ok && "webTransport" in ((await response.json()) as object);
  } catch {
    return false;
  }
}
