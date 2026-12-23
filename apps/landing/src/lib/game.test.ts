// @vitest-environment happy-dom
import { expect, test } from "vite-plus/test";
import { findBlocker, gameUrl, serverAnswers } from "./game";

const adapter = (found: unknown) => ({ requestAdapter: async () => found as GPUAdapter | null });

test("names what is missing", async () => {
  expect(await findBlocker(undefined, true)).toBe("browser");
  expect(await findBlocker(undefined, false)).toBe("insecure");
  expect(await findBlocker(adapter(null), true)).toBe("adapter");
  expect(await findBlocker({ requestAdapter: () => Promise.reject(new Error("no")) }, true)).toBe(
    "adapter",
  );
  expect(await findBlocker(adapter({}), true)).toBeNull();
});

test("solo never dials a server, online keeps the page's query", () => {
  expect(gameUrl("/", "solo")).toBe("/play/index.html?offline=");
  expect(gameUrl("/", "online")).toBe("/play/index.html");
  expect(gameUrl("/deck9", "online", "?tier=low&offline")).toBe("/deck9/play/index.html?tier=low");
  expect(gameUrl("/", "online", "", "wss://a.test/ws")).toBe(
    "/play/index.html?server=wss%3A%2F%2Fa.test%2Fws",
  );
  expect(gameUrl("/", "online", "?server=wss://b.test/ws", "wss://a.test/ws")).toContain("b.test");
});

test("each game has its own page and socket", () => {
  expect(gameUrl("/", "solo", "", "", "tag")).toBe("/tag/play/index.html?offline=");
  expect(gameUrl("/x", "online", "", "", "heist")).toBe("/x/heist/play/index.html");
  const server = "wss://a.test/ws";
  expect(gameUrl("/", "online", "", server, "tag")).toBe(
    "/tag/play/index.html?server=wss%3A%2F%2Fa.test%2Fws%2Ftag",
  );
  expect(gameUrl("/", "online", "", server, "heist")).toBe(
    "/heist/play/index.html?server=wss%3A%2F%2Fa.test%2Fws%2Fheist",
  );
});

const says = (body: string, status = 200) =>
  serverAnswers("", async () => new Response(body, { status }));

test("only a real game server counts as one", async () => {
  expect(await says('{"webTransport":null}')).toBe(true);
  expect(await says("<!doctype html>")).toBe(false);
  expect(await says("{}")).toBe(false);
  expect(await says("", 404)).toBe(false);
  expect(await serverAnswers("", () => Promise.reject(new Error("offline")))).toBe(false);
});

test("a server on another host is asked for its health", async () => {
  let asked = "";
  const get = async (url: string | URL | Request) => {
    asked = String(url);
    return new Response();
  };
  expect(await serverAnswers("wss://a.test/ws", get as typeof fetch)).toBe(true);
  expect(asked).toBe("https://a.test/healthz");
  expect(await serverAnswers("/ws", get as typeof fetch)).toBe(true);
  expect(asked).toBe(new URL("/healthz", location.href).href);
});
