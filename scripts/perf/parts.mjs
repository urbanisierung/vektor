// What each part of a frame costs on a GPU without timestamps: one frame at a time, with parts left out in turn and
// compared with whole frames in between. `mode=compile` instead: how long the pipelines take, one by one or in parallel.
//   node parts.mjs <folder of the built site> <out folder> <name=path?query ...>
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { extname, join, resolve } from "node:path";

const [site, out, ...runs] = process.argv.slice(2);
const SOFTWARE = process.env.SOFTWARE === "1";
const SECONDS = Number(process.env.SECONDS ?? 70);
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".wasm": "application/wasm", ".svg": "image/svg+xml", ".json": "application/json" };
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ? resolve(process.env.PLAYWRIGHT) : "playwright");

function parts(SECONDS, DRY, SHADING) {
  const wrapped = (type, name, make) => {
    const p = globalThis[type]?.prototype;
    if (p?.[name]) p[name] = make(p[name]);
  };
  // Shaders of the opaque pass with a part taken out.
  const FS = "fn fs(input: Varying, @builtin(front_facing) front: bool) -> @location(0) vec4f {";
  const patches = {
    "shading: all (flat colour)": (c) => c.replace(FS, `${FS}\n  if g.frame < 4000000000u { return vec4f(0.1); }`),
    "shading: textures and material": (c) => c.replace("var s = surface(in);", "var s = Surface(material.base, material.metallic, normalize(in.normal), material.roughness, mix(vec3f(0.04), material.base, material.metallic), 1.0, 0.05, 0.0);"),
    "shading: bounce light": (c) => c.replace("if day.volume_on == 0.0 {", "if g.frame < 4000000000u {"),
    "shading: all lamps": (c) => c.replace("i < list.count; i++", "i < min(list.count, u32(g.frame == 4294967295u)); i++"),
    "shading: shadows of lamps": (c) => c.replace("color += added * shadow_of(index, in.world, side, light.to_light);", "color += added;"),
    "shading: sun": (c) => c.replace("if day.sun_on > 0.0 {\n    color += sunlight", "if day.sun_on > 1.0e9 {\n    color += sunlight"),
    "shading: soft edge of the sun's shadow": (c) => c.replace("let turn = shadow_rotation(at);", "let turn = shadow_rotation(at);\n  if g.frame < 4000000000u { return vec3f(textureSampleCompareLevel(sun_maps, shadow_sampler, uv, cascade, base)); }"),
    "shading: probes": (c) => c.replace("let ambient = environment_irradiance(in.world, n);\n  var around = environment_radiance(in.world, r, s.roughness);", "let ambient = vec3f(0.1);\n  var around = vec3f(0.1);"),
  };
  const twins = new WeakMap(); // module or pipeline -> { patch name: module or pipeline }
  wrapped("GPUDevice", "createShaderModule", (old) => function (d) {
    const m = old.call(this, d);
    if (/^opaque( cut)?$/.test(d.label ?? "")) {
      const t = {};
      for (const [name, patch] of Object.entries(patches)) {
        const code = patch(d.code);
        if (code === d.code) console.error(`${d.label}: nothing to change for ${name}`);
        else t[name] = old.call(this, { ...d, code });
      }
      twins.set(m, t);
    }
    return m;
  });
  wrapped("GPUDevice", "createRenderPipeline", (old) => function (d) {
    const p = old.call(this, d);
    const t = d.fragment && twins.get(d.fragment.module);
    if (t) twins.set(p, Object.fromEntries(Object.entries(t).map(([name, module]) => [name, old.call(this, { ...d, vertex: { ...d.vertex, module }, fragment: { ...d.fragment, module } })])));
    return p;
  });
  let variant = "whole";
  let test = () => false;
  const seen = new Map();
  const off = new WeakSet();
  const begun = (kind) => (old) => function (d) {
    const label = kind + (d?.label ?? "?").replace(/ (face )?\d$/, "");
    seen.set(label, (seen.get(label) ?? 0) + 1);
    const pass = old.call(this, d);
    if (test(label)) off.add(pass);
    return pass;
  };
  wrapped("GPUCommandEncoder", "beginRenderPass", begun(""));
  wrapped("GPUCommandEncoder", "beginComputePass", begun("(c) "));
  for (const n of ["draw", "drawIndexed", "drawIndirect", "drawIndexedIndirect"]) wrapped("GPURenderPassEncoder", n, (old) => function (...a) { if (!off.has(this)) old.apply(this, a); });
  for (const n of ["dispatchWorkgroups", "dispatchWorkgroupsIndirect"]) wrapped("GPUComputePassEncoder", n, (old) => function (...a) { if (!off.has(this)) old.apply(this, a); });
  wrapped("GPURenderPassEncoder", "setPipeline", (old) => function (p) { old.call(this, twins.get(p)?.[variant] ?? p); });

  // One frame at a time: the next begins when the GPU has finished this one.
  let waiting = 0, first = 0, frames = 0;
  const done = globalThis.__parts = { state: "loading", text: "" };
  const samples = new Map();
  const started = [];
  let plan = [], at = 0, phase = "warm", quiet = 0, zero = 0, end = 0;
  const group = {
    "nothing drawn at all": () => true,
    "all shadow maps": (l) => /shadow|sun|above|rain cover/.test(l),
    "depth + opaque": (l) => /^(prepass|prepass late|opaque)$/.test(l),
    "culling": (l) => /^\(c\).*(main view|pyramid|cull|glass|scatter|shadow|sun)/.test(l),
    "screen effects": (l) => /hiz|occlusion|reflections|\(c\) fog/.test(l),
    "after the picture": (l) => /taa|bloom|meter|lens/.test(l),
  };
  const next = () => {
    // Three frames each way of drawing, the first does not count.
    if (at >= plan.length * 3) {
      const all = [...new Set([...Object.keys(patches), ...(SHADING ? ["opaque", "depth + opaque", "nothing drawn at all"] : [...Object.keys(group), ...often])])];
      for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
      plan = all.flatMap((v, i) => (i % 3 === 0 ? ["whole", v] : [v]));
      at = 0;
    }
    variant = plan[Math.floor(at / 3)];
    test = group[variant] ?? (variant === "whole" || patches[variant] ? () => false : (l) => l === variant);
    at++;
  };
  let often = [];
  const sample = (ms) => {
    const now = performance.now();
    frames++;
    if (phase === "warm") {
      zero ||= now;
      started.push(ms);
      quiet = ms > 250 ? now : quiet || now;
      if ((now - quiet > 5000 && now - zero > 12000) || now - zero > 90000) {
        done.smooth = quiet - zero;
        done.stalls = started.filter((x) => x > 100).map(Math.round);
        phase = "wait"; done.state = "picture";
        setTimeout(() => { seen.clear(); frames = 0; phase = "count"; }, 1500);
      }
    } else if (phase === "count" && frames === 40) {
      often = [...seen].filter(([, n]) => n > 12).map(([l]) => l);
      phase = "measure"; end = now + SECONDS * 1000; next();
    } else if (phase === "measure") {
      if ((at - 1) % 3 > 0) { const s = samples.get(variant) ?? []; samples.set(variant, s); s.push(ms); }
      if (now > end) {
        phase = "over"; variant = "whole"; test = () => false;
        const q = (a, p) => a.toSorted((x, y) => x - y)[Math.floor((a.length - 1) * p)];
        const whole = samples.get("whole"), w = q(whole, 0.5);
        done.text = `whole frame ${w.toFixed(2)} ms (quarters ${q(whole, 0.25).toFixed(2)} to ${q(whole, 0.75).toFixed(2)}, n ${whole.length})\n` +
          [...samples].filter(([k]) => k !== "whole").map(([k, a]) => [k, w - q(a, 0.5), a, q(whole, 0.25) - q(a, 0.25)]).toSorted((a, b) => b[1] - a[1])
            .map(([k, d, a, d25]) => `${k.padEnd(34)} ${d.toFixed(2).padStart(7)} ms ${((100 * d) / w).toFixed(0).padStart(4)} %   by lower quarter ${d25.toFixed(2).padStart(6)}   n ${a.length}`).join("\n");
        done.state = "done";
      } else next();
    }
  };
  wrapped("GPUQueue", "submit", (old) => function (list) {
    if (waiting++ === 0) first = performance.now();
    old.call(this, DRY ? [] : list);
    this.onSubmittedWorkDone().then(() => { if (--waiting === 0) sample(performance.now() - first); });
  });
  const raf = globalThis.requestAnimationFrame.bind(globalThis);
  globalThis.requestAnimationFrame = (f) => raf(function go(t) { if (waiting > 0) raf(go); else f(t); });
}

/** Every pipeline is only compiled, nothing is drawn: in `parallel` all by the asynchronous call. */
function compile(parallel) {
  const done = globalThis.__parts = { state: "loading", text: "" };
  const jobs = [];
  let first = 0, last = 0, n = 0, autos = 0;
  const G = GPUDevice.prototype;
  for (const kind of ["Render", "Compute"]) {
    const sync = G[`create${kind}Pipeline`], later = G[`create${kind}PipelineAsync`];
    G[`create${kind}Pipeline`] = function (d) {
      first ||= performance.now(); last = performance.now(); n++;
      if (d.layout === "auto") autos++;
      if (!parallel || d.layout === "auto") return sync.call(this, d);
      jobs.push(later.call(this, d));
      return Object.create(globalThis[`GPU${kind}Pipeline`].prototype);
    };
  }
  GPURenderPassEncoder.prototype.setPipeline = GPUComputePassEncoder.prototype.setPipeline = () => {};
  let queue;
  GPUQueue.prototype.submit = function () { queue = this; };
  const look = async () => {
    if (!queue || performance.now() - last < 9000) return setTimeout(look, 200);
    const a = performance.now();
    await Promise.all(jobs); await queue.onSubmittedWorkDone();
    done.text = `${parallel ? "in parallel" : "one by one"}: ${n} pipelines (${autos} with automatic layout), all ready ${((performance.now() - first) / 1000).toFixed(1)} s after the first was asked for; the last was asked for after ${((last - first) / 1000).toFixed(1)} s; waited ${((performance.now() - a) / 1000).toFixed(1)} s at the end`;
    done.state = "done";
  };
  setTimeout(look, 1000);
}

const PORT = Number(process.env.PORT ?? 8124);
const server = createServer((request, response) => {
  let file = join(site, decodeURIComponent(request.url.split("?")[0]));
  try {
    if (statSync(file).isDirectory()) file = join(file, "index.html");
    response.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(readFileSync(file));
  } catch { response.writeHead(404).end("missing"); }
});
await new Promise((d) => server.listen(PORT, "127.0.0.1", d));
mkdirSync(out, { recursive: true });
const LIMIT = Number(process.env.LIMIT ?? 260) * 1000;
for (const run of runs) {
  const at = run.indexOf("=");
  const [name, path] = [run.slice(0, at), run.slice(at + 1)];
  const browser = await chromium.launch({
    channel: SOFTWARE ? undefined : "chromium",
    args: SOFTWARE
      ? ["--enable-unsafe-webgpu", "--enable-features=Vulkan", "--use-vulkan=swiftshader", "--use-angle=swiftshader"]
      : ["--enable-unsafe-webgpu", "--use-angle=metal", "--ignore-gpu-blocklist", "--disable-frame-rate-limit", "--disable-gpu-vsync"],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const says = [];
  page.on("console", (m) => { if (m.type() === "error" && says.length < 6) says.push(`${m.type()}: ${m.text().slice(0, 300)}`); });
  page.on("pageerror", (e) => says.push(`page error: ${e.stack}`));
  const mode = new URLSearchParams(path.split("?")[1]).get("mode");
  await page.addInitScript(mode ? `(${compile})(${mode === "parallel"})` : `(${parts})(${SECONDS}, ${process.env.DRY === "1"}, ${process.env.SHADING === "1"})`);
  let text = `\n######## ${name}  ${path}\n`;
  try {
    const began = Date.now();
    await page.goto(`http://127.0.0.1:${PORT}${path}`);
    if (!mode) {
      await page.waitForFunction(() => globalThis.__parts.state === "picture" || globalThis.__parts.state === "done", null, { timeout: LIMIT, polling: 200 });
      text += await page.evaluate(() => `smooth ${(globalThis.__parts.smooth / 1000).toFixed(1)} s after the first frame; frames over 100 ms until then: ${globalThis.__parts.stalls.join(" ")}\n`);
      const shot = await page.screenshot({ path: join(out, `${name}.jpg`), type: "jpeg", quality: 50 }).catch(() => undefined);
      text += `picture ${shot?.length} bytes\n`;
    }
    await page.waitForFunction(() => globalThis.__parts.state === "done", null, { timeout: LIMIT, polling: 500 });
    text += `${await page.evaluate(() => globalThis.__parts.text)}\n(${((Date.now() - began) / 1000).toFixed(0)} s in all)\n`;
  } catch (e) { text += `FAILED ${String(e).slice(0, 300)} ${JSON.stringify(await page.evaluate(() => globalThis.__parts).catch(() => null)).slice(0, 400)}\n`; }
  text += says.join("\n");
  await browser.close();
  console.log(text);
  writeFileSync(join(out, `${name}.txt`), text);
}
server.close();
