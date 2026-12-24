// Memory by label on the emulated phone, quick because nothing is drawn: node scripts/memory.mjs "shot=harbour&ticks=1&settle=1" (built first)
import { createRequire } from "node:module";
import { phonePage } from "../../../packages/shell/phone.mjs";
const { preview } = await import("vite-plus");
const { chromium } = createRequire(import.meta.url)("playwright");
const t0 = Date.now();
const server = await preview({ root: process.cwd(), preview: { port: 0 } });
const browser = await chromium.launch({
  args: [
    "--enable-unsafe-webgpu",
    "--enable-features=Vulkan",
    "--use-vulkan=swiftshader",
    "--use-angle=swiftshader",
  ],
});
const page = await phonePage(browser, { dpr: 2 });
const errors = [];
let net = 0;
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => ["error", "warning"].includes(m.type()) && errors.push(m.text()));
page.on("response", async (r) => {
  net += Number(r.headers()["content-length"] ?? 0);
});
await page.addInitScript(() => {
  for (const n of ["draw", "drawIndexed", "drawIndirect", "drawIndexedIndirect"])
    GPURenderPassEncoder.prototype[n] = () => {};
});
await page.goto(`${server.resolvedUrls.local[0]}?${process.argv[2]}`);
try {
  await page.waitForFunction(
    () =>
      document.documentElement.dataset.shot === "ready" ||
      document.querySelector("#fatal:not([hidden])"),
    null,
    { timeout: 170000, polling: 250 },
  );
} catch (e) {
  errors.push(String(e));
}
const r = await page.evaluate(() => {
  const p = window.__phone,
    mb = (b) => Math.round(b / 1e5) / 10;
  return {
    fatal: document.querySelector("#fatal:not([hidden])")?.textContent,
    stats: document.documentElement.dataset.stats,
    gpu: mb(p.bytes),
    peak: mb(p.peak),
    wasm: mb(p.wasm),
    js: mb(p.jsHeap),
    top: p
      .byLabel()
      .map(([l, b]) => `${l} ${mb(b)}`)
      .join(", "),
  };
});
console.log(
  process.argv[2],
  JSON.stringify(
    { s: (Date.now() - t0) / 1000, netMB: net / 1e6, ...r, errors: errors.slice(0, 5) },
    null,
    1,
  ),
);
await browser.close();
await server.close();
process.exit(0);
