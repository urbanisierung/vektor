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

/**
 * Whether online play can be offered. A server on another host sleeps while nobody plays, and a visit
 * must not wake it, so it is not asked. This host is: a static host replies to unknown paths too, so
 * the body counts.
 */
export async function serverAnswers(server = "", get: typeof fetch = fetch): Promise<boolean> {
  if (server) return true;
  const signal = AbortSignal.timeout(5000);
  try {
    const response = await get("/ws/info", { signal });
    return response.ok && "webTransport" in ((await response.json()) as object);
  } catch {
    return false;
  }
}
