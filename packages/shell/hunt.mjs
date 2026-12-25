// Temporary: finds the pipelines whose draws take the GPU away. node hunt.mjs <site> <game path>
import { createRequire } from "node:module";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { homedir } from "node:os";
import { extname, join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
const [site, path] = process.argv.slice(2);
const { webkit } = createRequire(import.meta.url)(resolve(process.env.PLAYWRIGHT));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".wasm": "application/wasm", ".svg": "image/svg+xml", ".json": "application/json" };
function probe(skip, all) {
  const ask = matchMedia.bind(globalThis);
  globalThis.matchMedia = (q) => /pointer: coarse/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} } : ask(q);
  const W = (globalThis.W = { used: new Map(), lost: null, submits: 0, done: 0, tail: [], errors: [] });
  const wrap = (type, name, make) => { const p = globalThis[type].prototype; const old = p[name]; p[name] = function (...g) { return make.call(this, old, g); }; };
  wrap("GPUAdapter", "requestDevice", async function (old, g) {
    const d = await old.apply(this, g);
    d.lost.then((l) => (W.lost = `${l.reason} ${l.message}`));
    d.addEventListener("uncapturederror", (e) => W.errors.length < 5 && W.errors.push(e.error.message.slice(0, 300)));
    return d;
  });
  const names = new WeakMap();
  for (const n of ["createRenderPipeline", "createComputePipeline"])
    wrap("GPUDevice", n, function (old, g) { const p = old.apply(this, g); const d = g[0]; const s = d.compute ? d.compute.entryPoint ?? "" : `${d.vertex.entryPoint ?? ""}/${d.fragment?.entryPoint ?? ""}`; names.set(p, `${n[6]}:${d.label ?? "?"}:${s}`); return p; });
  let list = [];
  const now = new WeakMap(), pass = new WeakMap();
  for (const n of ["beginRenderPass", "beginComputePass"])
    wrap("GPUCommandEncoder", n, function (old, g) { const p = old.apply(this, g); pass.set(p, g[0]?.label ?? ""); return p; });
  for (const t of ["GPURenderPassEncoder", "GPUComputePassEncoder", "GPURenderBundleEncoder"]) {
    wrap(t, "setPipeline", function (old, g) { now.set(this, names.get(g[0]) ?? "?"); return old.apply(this, g); });
    for (const n of ["draw", "drawIndexed", "drawIndirect", "drawIndexedIndirect", "dispatchWorkgroups", "dispatchWorkgroupsIndirect"])
      if (n in globalThis[t].prototype) wrap(t, n, function (old, g) {
        const p = now.get(this); W.used.set(p, (W.used.get(p) ?? 0) + 1);
        if (all || skip.includes(p)) return;
        list.push(`${pass.get(this)}|${p}|${n}(${g.map((x) => typeof x === "number" ? x : x?.label ?? "").join(",")})`);
        return old.apply(this, g);
      });
  }
  wrap("GPUQueue", "submit", function (old, g) {
    const me = { n: W.submits++, list }; list = []; W.tail.push(me);
    const r = old.apply(this, g);
    this.onSubmittedWorkDone().then(() => { if (!W.lost) { W.done++; W.tail = W.tail.filter((t) => t !== me); } }, () => {});
    return r;
  });
}
let script = "";
const server = createServer((q, a) => {
  let file = join(site, decodeURIComponent(q.url.split("?")[0]));
  try {
    if (statSync(file).isDirectory()) file = join(file, "index.html");
    let body = readFileSync(file);
    if (file.endsWith(".html")) body = Buffer.from(body.toString().replace("<head>", `<head><script>${script}</script>`));
    a.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(body);
  } catch { a.writeHead(404).end(); }
});
await new Promise((d) => server.listen(8123, d));
let used = new Map();
async function run(skip, all = false) {
  script = `(${probe})(${JSON.stringify(skip)}, ${all})`;
  const browser = await webkit.launch();
  const page = await browser.newPage({ viewport: { width: 874, height: 402 } });
  await page.goto(`http://127.0.0.1:8123${path}?offline&fixed`);
  let w;
  for (let i = 0; i < 25; i++) {
    await sleep(1000);
    w = await page.evaluate(() => ({ lost: W.lost, submits: W.submits, done: W.done, tail: W.tail.slice(0, 2), used: [...W.used], errors: W.errors })).catch((e) => ({ lost: `page gone ${e}`, tail: [], used: [], errors: [], submits: -1 }));
    if (w.lost || w.submits > 250) break;
  }
  await browser.close();
  for (const [k, n] of w.used) used.set(k, n);
  console.log(`skip ${all ? "ALL" : skip.length}: ${w.lost ? `LOST (${w.lost})` : "alive"} submits ${w.submits} done ${w.done} ${w.errors.join(" / ")}`);
  return w;
}
const first = await run([]);
for (const t of first.tail) console.log(`submit ${t.n}:\n  ${t.list.join("\n  ")}`);
const reports = [join(homedir(), "Library/Logs/DiagnosticReports"), "/Library/Logs/DiagnosticReports"];
await sleep(4000);
for (const dir of reports) {
  let files = []; try { files = readdirSync(dir); } catch {}
  console.log(dir, files.join(" "));
  for (const f of files.filter((f) => /GPU|WebKit/i.test(f) && f.endsWith(".ips")).slice(-1)) {
    const text = readFileSync(join(dir, f), "utf8"); const j = JSON.parse(text.slice(text.indexOf("\n") + 1));
    console.log(JSON.stringify(j.exception), JSON.stringify(j.termination), JSON.stringify(j.asi ?? ""));
    const t = j.threads.find((t) => t.triggered) ?? j.threads[0];
    for (const x of t.frames.slice(0, 30)) console.log("   ", j.usedImages[x.imageIndex]?.name, x.symbol ?? x.imageOffset, x.sourceFile ?? "", x.sourceLine ?? "");
  }
}
if (first.lost) {
  const none = await run([], true);
  let bad = none.lost ? [] : [...used.keys()];
  // Leave out ever fewer: `bad` stays a set that keeps the GPU alive when skipped.
  let parts = 2;
  while (bad.length > 1) {
    const size = Math.ceil(bad.length / parts); let less;
    for (let i = 0; i < bad.length; i += size) {
      const rest = [...bad.slice(0, i), ...bad.slice(i + size)];
      const half = parts === 2 ? bad.slice(i, i + size) : rest;
      if (!(await run(half)).lost) { less = half; break; }
    }
    if (less) { bad = less; parts = 2; } else if (parts >= bad.length) break; else parts = Math.min(bad.length, parts * 2);
  }
  console.log(`\nLEAVING OUT THESE KEEPS THE GPU:\n  ${bad.join("\n  ")}`);
}
server.close(); process.exit(0);
