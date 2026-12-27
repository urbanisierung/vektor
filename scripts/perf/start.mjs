// node start.mjs <after dir> <before dir> name=/path... : seconds to the first picture on a first visit, and pauses in the 12 s after it.
import { createServer } from "node:http";
import { execSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
const module = await import(join(process.cwd(), process.env.PLAYWRIGHT));
const { chromium } = module.chromium ? module : module.default;
const [after, before, ...games] = process.argv.slice(2);
const types = { html: "text/html", js: "text/javascript", wasm: "application/wasm", css: "text/css", json: "application/json", svg: "image/svg+xml" };
let root = after;
const server = createServer(async (q, r) => {
  let f = join(root, decodeURIComponent(new URL(q.url, "http://x").pathname));
  if (f.endsWith("/")) f += "index.html";
  try { const d = await readFile(f); r.writeHead(200, { "content-type": types[f.split(".").pop()] ?? "application/octet-stream" }); r.end(d); } catch { r.writeHead(404); r.end(); }
}).listen(8124);
const probe = () => {
  const c = (globalThis.__s = { first: 0, gaps: [], sync: 0, async: 0, syncLate: 0 });
  let shown = false;
  const get = GPUCanvasContext.prototype.getCurrentTexture;
  GPUCanvasContext.prototype.getCurrentTexture = function () { shown = true; return get.call(this); };
  const submit = GPUQueue.prototype.submit;
  let asked = false;
  GPUQueue.prototype.submit = function (l) {
    submit.call(this, l);
    if (shown && !asked) { asked = true; this.onSubmittedWorkDone().then(() => { c.first = performance.now(); last = 0; }); }
  };
  for (const n of ["createRenderPipeline", "createComputePipeline"]) {
    const o = GPUDevice.prototype[n]; GPUDevice.prototype[n] = function (d) { c.sync++; if (c.first) c.syncLate++; return o.call(this, d); };
    const a = GPUDevice.prototype[n + "Async"]; GPUDevice.prototype[n + "Async"] = function (d) { c.async++; return a.call(this, d); };
  }
  let last = 0;
  const tick = (t) => { if (c.first && last && t - last > 60) c.gaps.push(Math.round(t - last)); last = t; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
};
for (const game of games) {
  const [name, path] = [game.slice(0, game.indexOf("=")), game.slice(game.indexOf("=") + 1)];
  for (const which of ["after", "before", "after", "before"]) {
    root = which === "after" ? after : before;
    try { execSync('find "$(getconf DARWIN_USER_CACHE_DIR)" -maxdepth 3 -name "com.apple.metal*" -prune -exec rm -rf {} +', { stdio: "ignore" }); } catch {}
    const browser = await chromium.launch({ channel: "chromium", args: ["--enable-unsafe-webgpu", "--use-angle=metal", "--ignore-gpu-blocklist"] });
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const says = [];
    page.on("pageerror", (e) => says.push(String(e).slice(0, 200)));
    page.on("console", (m) => { if (m.type() === "error" && !/404/.test(m.text())) says.push(m.text().slice(0, 200)); });
    await page.addInitScript(probe);
    try {
      await page.goto(`http://127.0.0.1:8124${path}`);
      await page.waitForFunction(() => globalThis.__s.first > 0, null, { timeout: 120_000, polling: 200 });
      await page.waitForTimeout(12_000);
    } catch (e) { says.push(String(e).slice(0, 200)); }
    const c = await page.evaluate(() => globalThis.__s);
    const long = c.gaps.toSorted((a, b) => b - a);
    console.log(`${name.padEnd(11)} ${which.padEnd(6)} first picture ${(c.first / 1000).toFixed(1).padStart(5)} s  pipelines ${c.sync}+${c.async} aside, ${c.syncLate} on the spot later  pauses >60 ms: ${long.length}, longest ${long.slice(0, 5).join(" ")}  ${says.slice(0, 3).join(" | ")}`);
    await browser.close();
  }
}
server.close();
