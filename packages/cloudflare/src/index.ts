import { DurableObject } from "cloudflare:workers";
import { PORT, inward, wake } from "./server";

interface Env {
  GAME_SERVER: DurableObjectNamespace<GameServer>;
}

/** Owns the one container with the game server. Rooms live in its memory, so there is only one. */
export class GameServer extends DurableObject<Env> {
  #awake: Promise<void> | undefined;

  override async fetch(request: Request): Promise<Response> {
    const container = this.ctx.container;
    if (!container) return new Response("no container", { status: 500 });
    if (!container.running) this.#awake = undefined;
    // Players who arrive together share one start.
    this.#awake ??= wake(container);
    try {
      await this.#awake;
      return await container.getTcpPort(PORT).fetch(inward(request));
    } catch (error) {
      this.#awake = undefined;
      console.error("game server unreachable:", error);
      return new Response("game server unreachable", { status: 503 });
    }
  }
}

/** One per game, all served by the same container. */
const SOCKETS = new Set(["/ws", "/ws/tag", "/ws/heist"]);

export default {
  fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (SOCKETS.has(pathname)) {
      // Anything but a player must not start the container, which costs money while it runs.
      if (request.headers.get("upgrade")?.toLowerCase() !== "websocket")
        return new Response("expected a WebSocket", { status: 426 });
      return env.GAME_SERVER.getByName("main").fetch(request);
    }
    // Answered here, so that visitors of the page do not start the container either. Containers take
    // no UDP, so there is never WebTransport.
    if (pathname.endsWith("/info") && SOCKETS.has(pathname.slice(0, -"/info".length)))
      return Response.json({ webTransport: null }, { headers: { "cache-control": "no-store" } });
    if (pathname === "/healthz") return new Response("ok");
    return new Response("Not found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
