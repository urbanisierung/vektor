import { expect, test, vi } from "vite-plus/test";
import worker from "./index";

vi.mock("cloudflare:workers", () => ({ DurableObject: vi.fn() }));

/** Sends one request and counts what reaches the container. */
async function ask(path: string, upgrade?: string) {
  const fetch = vi.fn(async () => new Response("container"));
  const env = { GAME_SERVER: { getByName: () => ({ fetch }) } };
  const request = new Request(`https://deck9.test${path}`, {
    headers: upgrade ? { upgrade } : {},
  });
  const response = await worker.fetch(request as never, env as never);
  return { status: response.status, forwarded: fetch.mock.calls.length };
}

test("every game's socket goes to the container", async () => {
  for (const path of ["/ws", "/ws/tag", "/ws/heist"])
    expect(await ask(path, "websocket")).toEqual({ status: 200, forwarded: 1 });
});

test("a plain request does not start the container", async () => {
  for (const path of ["/ws", "/ws/tag", "/ws/heist"])
    expect(await ask(path)).toEqual({ status: 426, forwarded: 0 });
});

test("only the exact paths are sockets", async () => {
  for (const path of ["/ws/", "/ws/tag/", "/ws/other", "/tag/ws"])
    expect(await ask(path, "websocket")).toEqual({ status: 404, forwarded: 0 });
  for (const path of ["/ws/info", "/ws/tag/info", "/ws/heist/info"])
    expect(await ask(path)).toEqual({ status: 200, forwarded: 0 });
});
