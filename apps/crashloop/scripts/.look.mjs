// node /tmp/s/shot.mjs <outdir> <views,comma> [extra query] [WxH]; run inside apps/crashloop
import { createRequire } from "node:module";
const [dir, list, extra = "", size = "960x540"] = process.argv.slice(2);
const [width, height] = size.split("x").map(Number);
const { preview } = await import("vite-plus");
const { chromium } = createRequire(import.meta.url)("playwright");
const server = await preview({ root: process.cwd(), preview: { port: 0 } });
const browser = await chromium.launch({
  args: [
    "--enable-unsafe-webgpu",
    "--enable-features=Vulkan",
    "--use-vulkan=swiftshader",
    "--use-angle=swiftshader",
  ],
});
const t0 = Date.now();
const log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0) + "s", ...a);
const page = await browser.newPage({ viewport: { width, height } });
log("start");
if (process.env.TRACE)
  await page.addInitScript(() => {
    let n = 0;
    const o = GPUQueue.prototype.submit;
    GPUQueue.prototype.submit = function (l) {
      const at = performance.now();
      o.call(this, l);
      const k = ++n;
      this.onSubmittedWorkDone().then(() => {
        console.log("submit", k, (at / 1000).toFixed(1), (performance.now() / 1000).toFixed(1));
      });
    };
  });
page.on("pageerror", (e) => log("ERR", String(e).slice(0, 600)));
page.on("console", (m) => m.type() !== "debug" && log(m.type(), m.text().slice(0, 600)));
await page.goto(`${server.resolvedUrls.local[0]}?shot=${list}&settle=4&hud=0&${extra}`);
await page.addStyleTag({ content: "#hud { display: none }" });
for (const [i, v] of list.split(",").entries()) {
  if (i) await page.evaluate(() => delete document.documentElement.dataset.shot);
  await page.waitForSelector('html[data-shot="ready"], #fatal:not([hidden])', {
    state: "attached",
    timeout: 500000,
  });
  await page.screenshot({ path: `${dir}/${v}.jpg`, quality: 88, type: "jpeg", timeout: 300000 });
  log(v);
}
await browser.close();
await server.close();
process.exit(0);
