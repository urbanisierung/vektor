// Opens every page and every game of the built site in Chromium, with the headers that Cloudflare Pages will send, and fails on anything
// that the policy refuses. A minute and a half; the games are not drawn. Needs Playwright, like packages/shell/shot.mjs.
//   GAME_SERVER=none pnpm --filter @vektor/hosting page && pnpm --filter @vektor/hosting policy [game ...]
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { GAMES } from "../../../apps/landing/src/lib/game.ts";

const { chromium } = createRequire(import.meta.url)("playwright");
const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".css": "text/css",
  ".wasm": "application/wasm",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".png": "image/png",
};
/** The first rule of _headers, the one for all addresses. */
const headers = readFileSync(join(dist, "_headers"), "utf8")
  .split(/\n(?=\/)/)[0]
  .split("\n")
  .slice(1)
  .filter((line) => line.includes(": "))
  .map((line) => line.trim().split(/: (.*)/s, 2))
  // This server speaks plain http.
  .filter(([name]) => name !== "Strict-Transport-Security");
const server = createServer((request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url, "http://x").pathname));
  let file = join(dist, path);
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
  for (const [name, value] of headers) response.setHeader(name, value);
  if (!file.startsWith(dist) || !existsSync(file)) return response.writeHead(404).end();
  response.setHeader("Content-Type", TYPES[extname(file)] ?? "application/octet-stream");
  response.end(readFileSync(file));
});
await new Promise((go) => server.listen(0, "127.0.0.1", go));
const base = `http://127.0.0.1:${server.address().port}/`;

const only = process.argv.slice(2);
const games = Object.entries(GAMES).filter(([game]) => only.length === 0 || only.includes(game));
const jobs = games.flatMap(([, { page, path }]) => [
  { address: page, wait: 1500 },
  { address: `${path}play/index.html?offline=&tier=low`, wait: 14_000 },
]);
if (only.length === 0) jobs.push({ address: "", wait: 1500 }, { address: "engine/", wait: 6000 });

const browser = await chromium.launch({
  args: [
    "--enable-unsafe-webgpu",
    "--enable-features=Vulkan",
    "--use-vulkan=swiftshader",
    "--use-angle=swiftshader",
  ],
});
const refused = [];
/** Draws and computes nothing, but loads all. */
const mute = () => {
  globalThis.drawing = false;
  for (const name of ["draw", "drawIndexed", "drawIndirect", "drawIndexedIndirect"])
    GPURenderPassEncoder.prototype[name] = () => {};
  for (const name of ["dispatchWorkgroups", "dispatchWorkgroupsIndirect"])
    GPUComputePassEncoder.prototype[name] = () => {};
};
const visit = async ({ address, wait }) => {
  const context = await browser.newContext({ viewport: { width: 480, height: 270 } });
  const page = await context.newPage();
  const hosts = new Set();
  const seen = new Set();
  // Workers inherit the policy, and their refusals are said on the console as well.
  page.on("console", (m) => {
    if (/Content.Security.Policy|violates the following/i.test(m.text())) seen.add(m.text());
  });
  page.on("request", (r) => {
    if (r.url().startsWith("http") && !r.url().startsWith(base)) hosts.add(new URL(r.url()).host);
  });
  let failed = "";
  page.on("pageerror", (e) => (failed = String(e)));
  await page.addInitScript(mute);
  await page.goto(base + address, { waitUntil: "load", timeout: 60_000 });
  await page.waitForTimeout(wait);
  const workers = page.workers().length;
  await context.close();
  const bad = seen.size > 0 || failed;
  console.log(`${bad ? "FAIL" : "ok  "} /${address} ${workers ? `${workers} workers ` : ""}${[...hosts].join(" ")}`); // prettier-ignore
  if (bad) refused.push(`/${address}`, ...seen, failed);
};
const next = async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) await visit(job);
};
try {
  await Promise.all([next(), next(), next()]);
} finally {
  await browser.close();
  server.close();
}
if (refused.length > 0) {
  console.error(refused.filter(Boolean).join("\n"));
  process.exit(1);
}
