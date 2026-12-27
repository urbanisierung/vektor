// Measures the games' own speed tests (?bench) in Chrome, with GPU times by pass, a profile of the main thread and
// counts of what a frame asks of WebGPU. For the performance analysis; .github/workflows/perf.yml runs it on a Mac.
//   node perf.mjs <folder of the built site> <out folder> <name=path?query ...>
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { extname, join, resolve } from "node:path";

const [site, out, ...runs] = process.argv.slice(2);
const SOFTWARE = process.env.SOFTWARE === "1";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".wasm": "application/wasm", ".svg": "image/svg+xml", ".json": "application/json" };
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ? resolve(process.env.PLAYWRIGHT) : "playwright");

function probe() {
  const c = (globalThis.__c = { on: false, frames: 0, pipelines: 0, pipelineMs: 0, modules: 0, moduleBytes: 0, async: 0 });
  const wrap = (type, name, before) => {
    const old = globalThis[type]?.prototype[name];
    if (!old) return;
    globalThis[type].prototype[name] = function (...a) {
      const t = before(a, this);
      const r = old.apply(this, a);
      if (typeof t === "function") t(r);
      return r;
    };
  };
  const add = (k, n = 1) => { if (c.on) c[k] = (c[k] ?? 0) + n; };
  for (const [t, n] of [
    ["GPUCommandEncoder", "copyTextureToTexture"], ["GPUCommandEncoder", "copyBufferToBuffer"], ["GPUDevice", "createBindGroup"],
    ["GPUTexture", "createView"], ["GPURenderPassEncoder", "setBindGroup"], ["GPURenderPassEncoder", "setPipeline"],
    ["GPUComputePassEncoder", "setBindGroup"], ["GPUComputePassEncoder", "dispatchWorkgroups"], ["GPUComputePassEncoder", "dispatchWorkgroupsIndirect"],
    ["GPURenderPassEncoder", "draw"], ["GPURenderPassEncoder", "drawIndirect"], ["GPURenderPassEncoder", "drawIndexed"], ["GPURenderPassEncoder", "drawIndexedIndirect"], ["GPUQueue", "submit"],
    ["GPUDevice", "createBuffer"], ["GPUDevice", "createTexture"], ["GPUQueue", "copyExternalImageToTexture"], ["GPUQueue", "writeTexture"], ["GPUBuffer", "mapAsync"],
  ]) wrap(t, n, () => add(n));
  c.passes = {};
  c.writes = {};
  wrap("GPUCommandEncoder", "beginRenderPass", ([d]) => { add("render passes"); if (c.on) c.passes[d.label ?? "?"] = (c.passes[d.label ?? "?"] ?? 0) + 1; });
  wrap("GPUCommandEncoder", "beginComputePass", ([d]) => { add("compute passes"); if (c.on) { const l = `(c) ${d?.label ?? "?"}`; c.passes[l] = (c.passes[l] ?? 0) + 1; } });
  wrap("GPUQueue", "writeBuffer", ([b, , d, from = 0, size]) => {
    if (!c.on) return;
    const unit = d.BYTES_PER_ELEMENT ?? 1;
    const n = size === undefined ? d.byteLength - from * unit : size * unit;
    add("writeBuffer"); add("writeBuffer bytes", n);
    const w = (c.writes[b.label || "?"] ??= [0, 0]); w[0]++; w[1] += n;
  });
  for (const n of ["createRenderPipeline", "createComputePipeline"]) wrap("GPUDevice", n, () => { c.pipelines++; const t = performance.now(); return () => { c.pipelineMs += performance.now() - t; }; });
  for (const n of ["createRenderPipelineAsync", "createComputePipelineAsync"]) wrap("GPUDevice", n, () => { c.async++; });
  wrap("GPUDevice", "createShaderModule", ([d]) => { c.modules++; c.moduleBytes += d.code.length; });
  // Experiments: `&x=flat,surface,aniso,bounce` in the address, to see what a part of the shading costs.
  const x = new Set((new URLSearchParams(location.search).get("x") ?? "").split(","));
  // Canvases that are read back stay in the processor's memory.
  if (x.has("cpu")) for (const C of [HTMLCanvasElement, OffscreenCanvas]) { const get = C.prototype.getContext; C.prototype.getContext = function (k, o) { return get.call(this, k, k === "2d" ? { ...o, willReadFrequently: true } : o); }; }
  const FS = "fn fs(input: Varying, @builtin(front_facing) front: bool) -> @location(0) vec4f {";
  const make = GPUDevice.prototype.createShaderModule;
  GPUDevice.prototype.createShaderModule = function (d) {
    let { code } = d;
    const swap = (from, to) => { if (code.includes(from)) { code = code.replace(from, to); c[`patched ${d.label}`] = "yes"; } };
    if (/^opaque/.test(d.label ?? "")) {
      if (x.has("flat")) swap(FS, `${FS}\n  if g.frame < 4000000000u { return vec4f(0.1); }`);
      if (x.has("surface")) swap("var s = surface(in);", "var s = Surface(material.base, material.metallic, normalize(in.normal), material.roughness, mix(vec3f(0.04), material.base, material.metallic), 1.0, 0.05, 0.0);");
      if (x.has("bounce")) swap("if day.volume_on == 0.0 {", "if g.frame < 4000000000u {");
      if (x.has("sun")) swap("let turn = shadow_rotation(at);", "let turn = shadow_rotation(at);\n  if g.frame < 4000000000u { return vec3f(textureSampleCompareLevel(sun_maps, shadow_sampler, uv, cascade, base)); }");
    }
    return make.call(this, { ...d, code });
  };
  const sampler = GPUDevice.prototype.createSampler;
  GPUDevice.prototype.createSampler = function (d = {}) { return sampler.call(this, x.has("aniso") && d.maxAnisotropy > 1 ? { ...d, maxAnisotropy: 1 } : d); };
  // Memory by label.
  const held = (globalThis.__held = new Map());
  const per = (f) => /^(bc[14]-|etc2-rgb8|eac-r11)/.test(f) ? 0.5 : /^(bc|etc2|eac|astc-4x4)/.test(f) ? 1 : /^(r8|stencil8)/.test(f) ? 1 : /^(rg8|r16|depth16)/.test(f) ? 2 : /^(rgba16|rg32)/.test(f) ? 8 : /^rgba32/.test(f) ? 16 : 4;
  const track = (label, bytes) => (made) => {
    held.set(label, (held.get(label) ?? 0) + bytes);
    const d = made.destroy.bind(made); let gone = false;
    made.destroy = () => { if (!gone) held.set(label, held.get(label) - bytes); gone = true; return d(); };
  };
  wrap("GPUDevice", "createBuffer", ([d]) => track(d.label ?? "?", d.size));
  wrap("GPUDevice", "createTexture", ([d]) => {
    const [w = 1, h = 1, l = 1] = Symbol.iterator in d.size ? [...d.size] : [d.size.width, d.size.height, d.size.depthOrArrayLayers];
    return track(d.label ?? "?", w * h * l * per(d.format) * ((d.mipLevelCount ?? 1) > 1 ? 4 / 3 : 1));
  });
  if (DRY) globalThis.GPUQueue.prototype.submit = function () { add("submit"); };
  const tick = () => { if (c.on) c.frames++; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  c.long = [];
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) c.long.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ entryTypes: ["longtask"] }); } catch {}
}

const server = createServer((request, response) => {
  let file = join(site, decodeURIComponent(request.url.split("?")[0]));
  try {
    if (statSync(file).isDirectory()) file = join(file, "index.html");
    response.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(readFileSync(file));
  } catch { response.writeHead(404).end("missing"); }
});
await new Promise((d) => server.listen(Number(process.env.PORT ?? 8124), "127.0.0.1", d));
mkdirSync(out, { recursive: true });

function top(profile, n = 25) {
  const self = new Map();
  const dt = profile.timeDeltas;
  const byId = new Map(profile.nodes.map((x) => [x.id, x]));
  let total = 0;
  profile.samples.forEach((id, i) => {
    const { functionName: f, url, lineNumber: l } = byId.get(id).callFrame;
    const key = `${f || "(anonymous)"} ${url.split("/").pop()}:${l + 1}`;
    const ms = Math.max(0, dt[i]) / 1000;
    total += ms;
    self.set(key, (self.get(key) ?? 0) + ms);
  });
  return [...self].toSorted((a, b) => b[1] - a[1]).slice(0, n).map(([k, ms]) => `${((100 * ms) / total).toFixed(1).padStart(5)} % ${ms.toFixed(1).padStart(8)} ms  ${k}`).join("\n");
}

const LIMIT = Number(process.env.LIMIT ?? 240) * 1000;
for (const run of runs) {
  const at = run.indexOf("=");
  const [name, path] = [run.slice(0, at), run.slice(at + 1)];
  const browser = await chromium.launch({
    channel: SOFTWARE ? undefined : (process.env.CHANNEL ?? "chromium"),
    headless: process.env.HEADED !== "1",
    args: SOFTWARE
      ? ["--enable-unsafe-webgpu", "--enable-features=Vulkan", "--use-vulkan=swiftshader", "--use-angle=swiftshader", "--enable-webgpu-developer-features"]
      : ["--enable-unsafe-webgpu", "--enable-webgpu-developer-features", "--use-angle=metal", "--ignore-gpu-blocklist", "--disable-frame-rate-limit", "--disable-gpu-vsync"],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const says = [];
  page.on("console", (m) => { if (m.type() !== "log" && says.length < 12) says.push(`${m.type()}: ${m.text().slice(0, 400)}`); });
  page.on("pageerror", (e) => says.push(`page error: ${e.stack}`));
  await page.addInitScript(`(${String(probe).replace(/\bDRY\b/, String(process.env.DRY === "1"))})()`);
  let text = "";
  console.log(`\n######## ${name}  ${path}`);
  try {
    const began = Date.now();
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Profiler.enable");
    await cdp.send("Profiler.setSamplingInterval", { interval: 1000 });
    await cdp.send("Profiler.start");
    await page.goto(`http://127.0.0.1:${process.env.PORT ?? 8124}${path}`);
    await page.waitForFunction(() => /left/.test(document.querySelector('[role="status"]')?.textContent ?? "") || document.documentElement.dataset.bench === "done", null, { timeout: LIMIT, polling: 100 });
    const ready = Date.now() - began;
    const load = await page.evaluate(() => { const c = globalThis.__c; return { pipelines: c.pipelines, async: c.async, pipelineMs: Math.round(c.pipelineMs), modules: c.modules, moduleKB: Math.round(c.moduleBytes / 1024), longTasks: c.long.length, longMs: c.long.reduce((a, [, d]) => a + d, 0), longest: Math.max(0, ...c.long.map(([, d]) => d)) }; });
    text += `flight begins after ${ready} ms ${JSON.stringify(load)}\n`;
    const loading = (await cdp.send("Profiler.stop")).profile;
    text += `main thread while loading:\n${top(loading, 16)}\n`;
    writeFileSync(join(out, `${name}.load.cpuprofile`), JSON.stringify(loading));
    await cdp.send("Profiler.setSamplingInterval", { interval: 200 });
    await page.waitForTimeout(4000);
    await page.evaluate(() => (globalThis.__c.on = true));
    await cdp.send("Profiler.start");
    const from = await page.evaluate(() => [performance.now(), performance.memory?.usedJSHeapSize]);
    await page.waitForTimeout(6000);
    const to = await page.evaluate(() => [performance.now(), performance.memory?.usedJSHeapSize]);
    const { profile } = await cdp.send("Profiler.stop");
    const c = await page.evaluate(() => { globalThis.__c.on = false; return globalThis.__c; });
    const f = Math.max(1, c.submit ?? c.frames);
    text += `patched: ${Object.keys(c).filter((k) => k.startsWith("patched")).join(", ")}\n`;
    text += `frames a second ${((c.frames * 1000) / (to[0] - from[0])).toFixed(1)}\nper frame:\n`;
    for (const [k, v] of Object.entries(c)) if (typeof v === "number" && !["pipelines", "pipelineMs", "modules", "moduleBytes", "async", "frames"].includes(k)) text += `  ${k.padEnd(28)} ${(v / f).toFixed(1)}\n`;
    text += `passes: ${Object.entries(c.passes).toSorted((a, b) => b[1] - a[1]).map(([l, n]) => `${l} ${(n / f).toFixed(2)}`).join(", ")}\n`;
    text += `writes: ${Object.entries(c.writes).toSorted((a, b) => b[1][1] - a[1][1]).slice(0, 14).map(([l, [n, b]]) => `${l} ${(n / f).toFixed(1)}x ${(b / f / 1024).toFixed(1)}KB`).join(", ")}\n`;
    text += `main thread, self time over 6 s:\n${top(profile)}\n`;
    writeFileSync(join(out, `${name}.cpuprofile`), JSON.stringify(profile));
    await page.waitForSelector('html[data-bench="done"]', { state: "attached", timeout: LIMIT });
    text += `${await page.locator('[aria-label="Speed test result"] pre').textContent()}\n`;
    text += `meshes: ${await page.evaluate(() => JSON.stringify(globalThis.__meshes ?? null))}\n`;
    text += `memory by label, MB: ${await page.evaluate(() => [...globalThis.__held].filter(([, b]) => b > 2e6).toSorted((a, b) => b[1] - a[1]).slice(0, 30).map(([l, b]) => `${l} ${(b / 1048576).toFixed(0)}`).join(", "))}\n`;
  } catch (e) { text += `FAILED ${String(e).slice(0, 600)}\n`; }
  text += says.join("\n");
  try { await page.screenshot({ path: join(out, `${name}.png`), timeout: 20_000 }); } catch {}
  await browser.close();
  console.log(text);
  writeFileSync(join(out, `${name}.txt`), text);
}
server.close();
