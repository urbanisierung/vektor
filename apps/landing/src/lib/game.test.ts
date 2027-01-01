// @vitest-environment happy-dom
import { expect, test } from "vite-plus/test";
import { findBlocker, gameUrl, pageUrl, serverAnswers, soloOnly } from "./game";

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
  expect(gameUrl("/", "learn", "", "", "tag")).toBe("/tag/play/index.html?learn=&offline=");
  expect(gameUrl("/", "online")).toBe("/play/index.html");
  expect(gameUrl("/deck9", "online", "?tier=low&offline")).toBe("/deck9/play/index.html?tier=low");
  expect(gameUrl("/", "online", "", "wss://a.test/ws")).toBe(
    "/play/index.html?server=wss%3A%2F%2Fa.test%2Fws",
  );
  expect(gameUrl("/", "online", "?server=wss://b.test/ws", "wss://a.test/ws")).toContain("b.test");
});

test("each game has a page, also under a base path", () => {
  expect(pageUrl("/", "deck9")).toBe("/deck9/");
  expect(pageUrl("/x", "tag")).toBe("/x/tag/");
  expect(pageUrl("/x/", "heist")).toBe("/x/heist/");
});

test("each game has its own play folder and socket", () => {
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

test("a server from the page's address gets the game's socket", () => {
  const search = "?server=wss://a.test/ws";
  expect(gameUrl("/", "online", search, "", "tag")).toContain("%2Fws%2Ftag");
  expect(gameUrl("/", "online", `${search}/heist`, "", "heist")).toMatch(/%2Fws%2Fheist$/);
  expect(gameUrl("/", "online", search)).toMatch(/%2Fws$/);
});

test("a single player game is never sent online", () => {
  expect(soloOnly("crashloop")).toBe(true);
  expect(soloOnly("heist")).toBe(false);
  expect(pageUrl("/x", "crashloop")).toBe("/x/crashloop/");
  expect(gameUrl("/", "solo", "", "", "crashloop")).toBe("/crashloop/play/index.html?offline=");
  expect(gameUrl("/", "online", "?server=wss://b.test/ws", "wss://a.test/ws", "crashloop")).toBe(
    "/crashloop/play/index.html?server=wss%3A%2F%2Fb.test%2Fws&offline=",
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

test("a server on another host is not woken by a visit", async () => {
  expect(await serverAnswers("wss://a.test/ws", () => Promise.reject(new Error("asked")))).toBe(
    true,
  );
});

test("Longshadow is played alone, from its own folder", () => {
  expect(pageUrl("/", "longshadow")).toBe("/longshadow/");
  expect(gameUrl("/", "solo", "", "", "longshadow")).toBe("/longshadow/play/index.html?offline=");
  expect(soloOnly("longshadow")).toBe(true);
  expect(soloOnly("tag")).toBe(false);
});

test("Purple Sector is driven alone, from its own folder", () => {
  expect(pageUrl("/", "formula")).toBe("/formula/");
  expect(gameUrl("/", "solo", "", "", "formula")).toBe("/formula/play/index.html?offline=");
  expect(soloOnly("formula")).toBe(true);
});

test("Hudson is played alone, from its own folder", () => {
  expect(pageUrl("/", "hudson")).toBe("/hudson/");
  expect(gameUrl("/x", "solo", "?tier=low", "", "hudson")).toBe(
    "/x/hudson/play/index.html?tier=low&offline=",
  );
  expect(soloOnly("hudson")).toBe(true);
});

test("Floodlight is played alone, from its own folder", () => {
  expect(pageUrl("/", "football")).toBe("/football/");
  expect(gameUrl("/x", "solo", "?tier=low", "", "football")).toBe(
    "/x/football/play/index.html?tier=low&offline=",
  );
  expect(soloOnly("football")).toBe(true);
});

test("After Hours is visited alone, from its own folder", () => {
  expect(pageUrl("/", "gallery")).toBe("/gallery/");
  expect(gameUrl("/", "solo", "", "", "gallery")).toBe("/gallery/play/index.html?offline=");
  expect(soloOnly("gallery")).toBe(true);
});

test("Wayleave is played alone, from its own folder", () => {
  expect(pageUrl("/", "wayleave")).toBe("/wayleave/");
  expect(gameUrl("/", "solo", "", "", "wayleave")).toBe("/wayleave/play/index.html?offline=");
  expect(soloOnly("wayleave")).toBe(true);
});

test("Rug Railway is played from its own folder, without a server", () => {
  expect(pageUrl("/", "rugrailway")).toBe("/rugrailway/");
  expect(gameUrl("/", "solo", "", "", "rugrailway")).toBe("/rugrailway/play/index.html?offline=");
  expect(soloOnly("rugrailway")).toBe(true);
});

test("Green Wave is driven alone, from its own folder", () => {
  expect(pageUrl("/", "greenwave")).toBe("/greenwave/");
  expect(gameUrl("/", "solo", "", "", "greenwave")).toBe("/greenwave/play/index.html?offline=");
  expect(soloOnly("greenwave")).toBe(true);
});

test("Happy Path is played alone, from its own folder", () => {
  expect(gameUrl("/", "solo", "", "", "happypath")).toBe("/happypath/play/index.html?offline=");
  expect(soloOnly("happypath")).toBe(true);
});

test("Keeplight is played alone, from its own folder", () => {
  expect(pageUrl("/", "keeplight")).toBe("/keeplight/");
  expect(gameUrl("/", "solo", "", "", "keeplight")).toBe("/keeplight/play/index.html?offline=");
  expect(soloOnly("keeplight")).toBe(true);
});

test("Second Hand is played alone, from its own folder", () => {
  expect(pageUrl("/", "secondhand")).toBe("/secondhand/");
  expect(gameUrl("/", "solo", "", "", "secondhand")).toBe("/secondhand/play/index.html?offline=");
  expect(soloOnly("secondhand")).toBe(true);
});
test("Plumb is played alone, from its own folder", () => {
  expect(pageUrl("/", "plumb")).toBe("/plumb/");
  expect(gameUrl("/", "solo", "", "", "plumb")).toBe("/plumb/play/index.html?offline=");
  expect(soloOnly("plumb")).toBe(true);
});
test("Kettle Run is played alone, from its own folder", () => {
  expect(pageUrl("/", "kettlerun")).toBe("/kettlerun/");
  expect(gameUrl("/", "solo", "", "", "kettlerun")).toBe("/kettlerun/play/index.html?offline=");
  expect(soloOnly("kettlerun")).toBe(true);
});

test.each([
  "tidewright",
  "knell",
  "fairshare",
  "tubthumpers",
  "slowacre",
  "hueandcry",
  "thaw",
  "nightcap",
  "lostproperty",
  "shortcut",
] as const)("%s is played alone, from its own folder", (game) => {
  expect(pageUrl("/", game)).toBe(`/${game}/`);
  expect(gameUrl("/", "solo", "", "", game)).toBe(`/${game}/play/index.html?offline=`);
  expect(soloOnly(game)).toBe(true);
});
