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
function probe(skip, all, swaps, small) {
  const sizes = new WeakMap(), full = new WeakMap();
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
  wrap("GPUDevice", "createShaderModule", function (old, g) {
    let { code } = g[0];
    for (const [from, to] of swaps) code = code.replaceAll(from, to);
    W.swapped = (W.swapped ?? 0) + (code !== g[0].code ? 1 : 0);
    return old.call(this, { ...g[0], code });
  });
  const names = new WeakMap();
  for (const n of ["createRenderPipeline", "createComputePipeline"])
    wrap("GPUDevice", n, function (old, g) { const p = old.apply(this, g); const d = g[0]; const s = d.compute ? d.compute.entryPoint ?? "" : `${d.vertex.entryPoint ?? ""}/${d.fragment?.entryPoint ?? ""}`; names.set(p, `${n[6]}:${d.label ?? "?"}:${s}`); return p; });
  wrap("GPUTexture", "createView", function (old, g) { const v = old.apply(this, g); const m = g[0]?.baseMipLevel ?? 0; sizes.set(v, [Math.max(1, this.width >> m), Math.max(1, this.height >> m)]); return v; });
  let list = [];
  const now = new WeakMap(), pass = new WeakMap();
  for (const n of ["beginRenderPass", "beginComputePass"])
    wrap("GPUCommandEncoder", n, function (old, g) { const p = old.apply(this, g); pass.set(p, g[0]?.label ?? ""); const a = g[0]?.colorAttachments?.[0]?.view ?? g[0]?.depthStencilAttachment?.view; if (a) full.set(p, sizes.get(a)); return p; });
  for (const t of ["GPURenderPassEncoder", "GPUComputePassEncoder", "GPURenderBundleEncoder"]) {
    wrap(t, "setPipeline", function (old, g) { now.set(this, names.get(g[0]) ?? "?"); return old.apply(this, g); });
    for (const n of ["draw", "drawIndexed", "drawIndirect", "drawIndexedIndirect", "dispatchWorkgroups", "dispatchWorkgroupsIndirect"])
      if (n in globalThis[t].prototype) wrap(t, n, function (old, g) {
        const p = now.get(this); W.used.set(p, (W.used.get(p) ?? 0) + 1);
        if (all || skip.includes(p)) return;
        list.push(`${pass.get(this)}|${p}|${n}(${g.map((x) => typeof x === "number" ? x : x?.label ?? "").join(",")})`);
        const all2 = full.get(this);
        if (all2 && small.includes(p)) {
          const w = Math.min(96, all2[0]), h = Math.min(48, all2[1]);
          this.setScissorRect((all2[0] - w) >> 1, Math.floor((all2[1] - h) * 0.7), w, h);
          const r = old.apply(this, g); this.setScissorRect(0, 0, all2[0], all2[1]); return r;
        }
        return old.apply(this, g);
      });
  }
  wrap("GPUQueue", "submit", function (old, g) {
    const me = { n: W.submits++, list }; const from = performance.now(); list = []; W.tail.push(me);
    const r = old.apply(this, g);
    this.onSubmittedWorkDone().then(() => { if (!W.lost) { W.done++; W.slow = Math.max(W.slow ?? 0, performance.now() - from); W.times = [...(W.times ?? []), performance.now() - from].slice(-40); W.tail = W.tail.filter((t) => t !== me); } }, () => {});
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
async function run(skip, all = false, swaps = [], query = "", small = []) {
  script = `(${probe})(${JSON.stringify(skip)}, ${all}, ${JSON.stringify(swaps)}, ${JSON.stringify(small)})`;
  const browser = await webkit.launch();
  const page = await browser.newPage({ viewport: { width: 874, height: 402 } });
  await page.goto(`http://127.0.0.1:8123${path}?offline&fixed${query}`);
  let w;
  for (let i = 0; i < 25; i++) {
    await sleep(1000);
    w = await page.evaluate(() => ({ lost: W.lost, swapped: W.swapped, slow: W.slow, times: W.times, submits: W.submits, done: W.done, tail: W.tail.slice(0, 2), used: [...W.used], errors: W.errors })).catch((e) => ({ lost: `page gone ${e}`, tail: [], used: [], errors: [], submits: -1 }));
    if (w.lost || w.submits > 160) break;
  }
  await browser.close();
  for (const [k, n] of w.used) used.set(k, n);
  console.log(`skip ${all ? "ALL" : skip.length}: ${w.lost ? `LOST (${w.lost})` : "alive"} submits ${w.submits} done ${w.done} MEDIAN ${(w.times ?? []).slice(-40).toSorted((a, b) => a - b)[20]?.toFixed(1)} ms swapped ${w.swapped} slowest ${w.slow?.toFixed()} ms, last ${(w.times ?? []).slice(-4).map((t) => t.toFixed()).join(" ")} ${w.errors.join(" / ")}`);
  return w;
}
const SUSPECTS = {
  longshadow: ["R:ground:vs/fs", "R:beyond:vs/fs", "R:grass fs 0:vs/fs"],
  hudson: ["R:harbour:vs_water/fs"],
  football: ["R:pictures:/", "R:vs_turf opaque:vs_turf/fs", "R:fans opaque body:vs_body/fs", "R:fans opaque card:vs_card/fs"],
  wayleave: [],
}[path.split("/")[1]];
console.log("without them"); await run(SUSPECTS);
for (const one of SUSPECTS) { console.log(`\nonly ${one}, a small part of it`); await run(SUSPECTS.filter((s) => s !== one), false, [], "", [one]); }
const cut = (head, value) => [head, `${head}\n  if g.near > -1.0 { return ${value}; }`];
const VARIANTS = {
  "as it is": [[]],
  "no lamps": [[["LightList(at + 1u, light_cells[at])", "LightList(0u, 0u)"]]],
  "no floods": [[["i < floods.count", "i < 0u"]]],
  "no land shadow": [[cut("fn land_shadow(place: vec3f) -> vec2f {", "vec2f(1.0)")]],
  "no cloud shadow": [[cut("fn cloud_shadow(p: vec3f) -> f32 {", "1.0")]],
  "no sun maps": [[cut("fn sun_shadow_maps(p: vec3f, normal: vec3f, beyond: f32) -> vec3f {", "vec3f(1.0)")]],
  "no air": [[cut("fn air_to(world: vec3f) -> Air {", "Air(vec3f(0.0), vec3f(1.0))")]],
  "no environment": [[
    cut("fn environment_radiance(p: vec3f, r: vec3f, rough: f32) -> vec3f {", "vec3f(0.1)"),
    cut("fn environment_irradiance(p: vec3f, n: vec3f) -> vec3f {", "vec3f(0.1)"),
  ]],
  "surface only": [[["  let n = s.normal;\n", "  let n = s.normal;\n  if g.near > -1.0 { return vec4f(s.base, 1.0); }\n"]]],
  "no fs at all": [[["-> @location(0) vec4f {\n", "-> @location(0) vec4f {\n  if g.near > -1.0 { return vec4f(0.5); }\n"]]],
};
for (const [name, [swaps, query]] of Object.entries(VARIANTS)) {
  console.log(`\n${name}`);
  await run([], false, swaps, query, SUSPECTS);
}
server.close(); process.exit(0);
