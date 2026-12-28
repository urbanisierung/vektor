// Temporary: the check beside the games' own speed tests, on a real card.
import { createServer } from "node:http";
import { readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { extname, join, resolve } from "node:path";
const [site, page, ...runs] = process.argv.slice(2);
const T = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".wasm": "application/wasm", ".svg": "image/svg+xml", ".json": "application/json" };
const { chromium, webkit } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ? resolve(process.env.PLAYWRIGHT) : "playwright");
const serve = (root) => new Promise((ok) => { const s = createServer((q, r) => { let f = join(root, decodeURIComponent(new URL(q.url, "http://x").pathname)); try { if (statSync(f).isDirectory()) f = join(f, "index.html"); r.setHeader("content-type", T[extname(f)] ?? "application/octet-stream"); r.end(readFileSync(f)); } catch { r.statusCode = 404; r.end(); } }).listen(0, "127.0.0.1", () => ok(`http://127.0.0.1:${s.address().port}/`)); });
const args = process.env.SOFTWARE ? ["--enable-unsafe-webgpu", "--enable-features=Vulkan", "--use-vulkan=swiftshader", "--use-angle=swiftshader"] : ["--enable-unsafe-webgpu", "--enable-gpu", "--use-angle=metal"];
const check = await serve(resolve(page));
for (const [name, type] of [["chrome", chromium], ...(process.env.SOFTWARE ? [] : [["webkit", webkit]])]) {
  const b = await type.launch(name === "chrome" ? { args } : {});
  for (let i = 0; i < 4; i++) {
    const p = await b.newPage();
    if (process.env.SOFTWARE === "2") await p.addInitScript(() => Object.defineProperty(GPUAdapter.prototype, "info", { get: () => ({ vendor: "test", architecture: "card", device: "", description: "", isFallbackAdapter: false }) }));
    p.on("console", (m) => console.log("   ", m.text().slice(0, 300)));
    await p.goto(check + "?check");
    await p.waitForFunction(() => globalThis.result, null, { timeout: 60000 }).catch((e) => console.log(String(e)));
    console.log(name, JSON.stringify(await p.evaluate(() => globalThis.result)));
    await p.close();
  }
  await b.close();
}
if (runs.length) {
  const games = await serve(resolve(site));
  for (const run of runs) {
    const b = await chromium.launch({ args });
    const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
    try {
      await p.goto(games + run);
      await p.waitForFunction(() => document.documentElement.dataset.bench === "done", null, { timeout: 240000, polling: 500 });
      const text = await p.evaluate(() => document.querySelector('[role="dialog"] pre').textContent);
      console.log(run, "|", text.split("\n").filter((l) => /^(Tier|frame interval)/.test(l)).join(" | "));
    } catch (e) { console.log(run, String(e).slice(0, 200)); }
    await b.close();
  }
}
process.exit(0);
