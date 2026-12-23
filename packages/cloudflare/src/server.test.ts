import { expect, test, vi } from "vite-plus/test";
import { type GameContainer, IDLE_MS, inward, wake } from "./server";

/** A container whose port answers after `silent` tries. */
function fake(running: boolean, silent: number, image = "new") {
  const start = vi.fn();
  const destroy = vi.fn(async () => {
    container.running = false;
  });
  const setInactivityTimeout = vi.fn(async () => {});
  const fetch = vi.fn(async () => {
    if (silent-- > 0) throw new Error("refused");
    return new Response("ok");
  });
  const container = {
    running,
    images: { server: "new" },
    inspect: async () => ({ image, labels: {} }),
    start,
    destroy,
    setInactivityTimeout,
    getTcpPort: () => ({ fetch }),
  };
  return {
    start,
    destroy,
    setInactivityTimeout,
    fetch,
    container: container as unknown as GameContainer,
  };
}

const sleep = () => Promise.resolve();

test("a sleeping server is started and waited for", async () => {
  const f = fake(false, 3);
  await wake(f.container, sleep);
  expect(f.start).toHaveBeenCalledOnce();
  // Without it all players would share the 8 places of one address.
  expect(f.start.mock.calls[0]?.[0].env.CLIENT_IP_HEADER).toBe("cf-connecting-ip");
  expect(f.setInactivityTimeout).toHaveBeenCalledWith(IDLE_MS);
  expect(f.fetch).toHaveBeenCalledTimes(4);
});

test("a running server is not started again", async () => {
  const f = fake(true, 0);
  await wake(f.container, sleep);
  expect(f.start).not.toHaveBeenCalled();
  expect(f.destroy).not.toHaveBeenCalled();
});

test("a server from before the last deploy is replaced", async () => {
  const f = fake(true, 0, "old");
  await wake(f.container, sleep);
  expect(f.destroy).toHaveBeenCalledOnce();
  expect(f.start.mock.calls[0]?.[0].image).toBe("new");
});

test("a server that never answers is an error", async () => {
  await expect(wake(fake(false, Infinity).container, sleep)).rejects.toThrow("did not start");
});

test("the request goes in as plain HTTP with host, headers and query unchanged", () => {
  const request = new Request("https://deck9.test/ws?a=1", {
    headers: { origin: "https://deck9.test", "cf-connecting-ip": "203.0.113.7" },
  });
  const got = inward(request);
  expect(got.url).toBe("http://deck9.test/ws?a=1");
  expect(got.headers.get("origin")).toBe("https://deck9.test");
  expect(got.headers.get("cf-connecting-ip")).toBe("203.0.113.7");
});
