import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
import { preview } from "vite-plus";
const { chromium } = require("playwright");
const server = await preview({ root: process.cwd(), preview: { port: 0 } });
const browser = await chromium.launch({ args: ["--enable-unsafe-webgpu","--enable-features=Vulkan","--use-vulkan=swiftshader","--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
page.on("console", (m) => console.log(m.type(), m.text().slice(0, 300)));
page.on("pageerror", (e) => console.log(String(e)));
await page.addInitScript(() => {
  const d = GPUQueue.prototype.writeBuffer;
  const names = [];
  const make = GPUDevice.prototype.createBuffer;
  GPUDevice.prototype.createBuffer = function (desc) { if (desc.label === "crowd records") names.push(desc.size); if (desc.label === "crowd arguments") desc.usage |= GPUBufferUsage.COPY_SRC; const b = make.call(this, desc); if (desc.label === "crowd arguments") { window.args = b; window.dev = this; } return b; };
  window.records = names;
});
await page.goto(`${server.resolvedUrls.local[0]}?shot=x&eye=-900,110,-4150&at=-500,0,-4700&settle=3&ticks=3&tier=low`);
await page.waitForSelector('html[data-shot="ready"]', { state: "attached", timeout: 500000 });
console.log(await page.evaluate(async () => {
  const b = window.dev.createBuffer({ size: window.args.size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  const e = window.dev.createCommandEncoder(); e.copyBufferToBuffer(window.args, 0, b, 0, b.size); window.dev.queue.submit([e.finish()]);
  await b.mapAsync(GPUMapMode.READ);
  const w = [...new Uint32Array(b.getMappedRange())];
  return JSON.stringify({ patches: window.records.length, bytes: window.records.reduce((a, c) => a + c, 0), counts: w.filter((_, i) => i % 5 === 1) });
}));
await browser.close(); await server.close();
