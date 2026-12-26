// An emulated phone for headless Chromium: screen, touch, the WebGPU an older phone offers, and a count
// of the memory the page takes. Safe-area insets are not emulated.
// As a tool, from a built app's directory (as shot.mjs):
//   node ../../packages/shell/phone.mjs out.png "<query>" [phone] [portrait]
// With `shot=` it waits for the still, without for the menu. DPR=3 draws at that pixel ratio (very slow in
// software; 1 otherwise). DRY=1 draws nothing: a black picture, but the memory is right and takes seconds.
// TOP=20 lists more of the memory. Prints one JSON line and exits 1 on any console error.
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const ios =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";
const android =
  "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36";

/** Screens in CSS pixels, upright. */
export const PHONES = {
  "iphone-18-pro": { width: 402, height: 874, dpr: 3, userAgent: ios },
  "iphone-16": { width: 393, height: 852, dpr: 3, userAgent: ios },
  "iphone-se": { width: 375, height: 667, dpr: 2, userAgent: ios },
  "pixel-8": { width: 412, height: 915, dpr: 2.625, userAgent: android },
};

/** Height the browser's bar takes from a phone held sideways. */
const BAR = 50;

function phoneNamed(name) {
  const phone = PHONES[name];
  if (!phone) throw new Error(`No phone "${name}". Known: ${Object.keys(PHONES).join(", ")}`);
  return phone;
}

export function viewportOf(name, landscape = true) {
  const { width, height } = phoneNamed(name);
  return landscape ? { width: height, height: width - BAR } : { width, height };
}

/** Features that a phone two years old may lack. */
const LACKING = [
  "timestamp-query",
  "clip-distances",
  "indirect-first-instance",
  "float32-filterable",
  "rg11b10ufloat-renderable",
  "shader-f16",
];

/** The limits every WebGPU device guarantees: a phone is taken to offer no more. */
const LIMITS = {
  maxTextureDimension1D: 8192,
  maxTextureDimension2D: 8192,
  maxTextureDimension3D: 2048,
  maxTextureArrayLayers: 256,
  maxBindGroups: 4,
  maxBindGroupsPlusVertexBuffers: 24,
  maxBindingsPerBindGroup: 1000,
  maxDynamicUniformBuffersPerPipelineLayout: 8,
  maxDynamicStorageBuffersPerPipelineLayout: 4,
  maxSampledTexturesPerShaderStage: 16,
  maxSamplersPerShaderStage: 16,
  maxStorageBuffersPerShaderStage: 8,
  maxStorageBuffersInVertexStage: 8,
  maxStorageBuffersInFragmentStage: 8,
  maxStorageTexturesPerShaderStage: 4,
  maxStorageTexturesInVertexStage: 4,
  maxStorageTexturesInFragmentStage: 4,
  maxUniformBuffersPerShaderStage: 12,
  maxUniformBufferBindingSize: 65_536,
  maxStorageBufferBindingSize: 134_217_728,
  minUniformBufferOffsetAlignment: 256,
  minStorageBufferOffsetAlignment: 256,
  maxVertexBuffers: 8,
  maxBufferSize: 268_435_456,
  maxVertexAttributes: 16,
  maxVertexBufferArrayStride: 2048,
  maxInterStageShaderVariables: 16,
  maxColorAttachments: 8,
  maxColorAttachmentBytesPerSample: 32,
  maxComputeWorkgroupStorageSize: 16_384,
  maxComputeInvocationsPerWorkgroup: 256,
  maxComputeWorkgroupSizeX: 256,
  maxComputeWorkgroupSizeY: 256,
  maxComputeWorkgroupSizeZ: 64,
  maxComputeWorkgroupsPerDimension: 65_535,
};

/** Runs in the page before its own scripts, so it can use nothing from this module. */
// Its helpers have to stand inside it, and `__phone` is what others read.
/* oxlint-disable unicorn/consistent-function-scoping, eslint/no-underscore-dangle */
function inPage({ lacking, limits, apple, dry }) {
  // Nothing is drawn, so what the software GPU draws wrong may be on, as on a phone.
  if (dry)
    Object.defineProperty(GPUAdapterInfo.prototype, "architecture", { get: () => "common-3" });

  if (apple) {
    delete Element.prototype.requestFullscreen;
    delete Element.prototype.webkitRequestFullscreen;
    delete Element.prototype.requestPointerLock;
  }

  const memories = new Set();
  const keep = (instance) => {
    for (const x of Object.values(instance.exports))
      if (x instanceof WebAssembly.Memory) memories.add(x);
  };
  for (const name of ["instantiate", "instantiateStreaming"]) {
    const real = WebAssembly[name];
    WebAssembly[name] = async (...args) => {
      const made = await real(...args);
      keep(made.instance ?? made);
      return made;
    };
  }
  WebAssembly.Memory = new Proxy(WebAssembly.Memory, {
    construct(target, args, self) {
      const made = Reflect.construct(target, args, self);
      memories.add(made);
      return made;
    },
  });

  const labels = new Map();
  const phone = {
    bytes: 0,
    peak: 0,
    /** Pictures asked of the canvas. */
    frames: 0,
    /** Submits to the queue. */
    submits: 0,
    pipelines: 0,
    late: [],
    byLabel: () =>
      [...labels]
        .filter(([, bytes]) => bytes > 0)
        .toSorted((a, b) => b[1] - a[1])
        .slice(0, 40),
    get jsHeap() {
      return performance.memory?.usedJSHeapSize ?? 0;
    },
    get wasm() {
      let sum = 0;
      for (const m of memories) sum += m.buffer.byteLength;
      return sum;
    },
  };
  window.__phone = phone;

  // Canvases and bitmaps: in Safari they are memory of the same process as WebGPU's.
  const canvases = [];
  const sized = (c) => (c.width * c.height * 4) / 1e6;
  for (const type of [HTMLCanvasElement, OffscreenCanvas]) {
    const context = type.prototype.getContext;
    type.prototype.getContext = function (kind, ...rest) {
      if (kind === "2d" && !this.counted) {
        this.counted = true;
        canvases.push({
          ref: new WeakRef(this),
          made: sized(this),
          read: !!rest[0]?.willReadFrequently,
        });
      }
      return context.call(this, kind, ...rest);
    };
  }
  const bitmaps = [];
  const bitmap = window.createImageBitmap;
  window.createImageBitmap = async (...args) => {
    const made = await bitmap(...args);
    bitmaps.push({ made: sized(made), ref: new WeakRef(made) });
    return made;
  };
  const sum = (list, of) => Math.round(list.reduce((a, c) => a + of(c), 0));
  phone.pictures = () => ({
    canvases: canvases.length,
    canvasesMade: sum(canvases, (c) => c.made),
    canvasesHeld: sum(canvases, (c) => (c.ref.deref() ? sized(c.ref.deref()) : 0)),
    largestHeld: canvases
      .map((c) =>
        c.ref.deref() ? `${c.ref.deref().width}x${c.ref.deref().height}${c.read ? "r" : ""}` : "",
      )
      .filter(Boolean)
      .toSorted(
        (a, b) =>
          b.split("x")[0] * parseInt(b.split("x")[1]) - a.split("x")[0] * parseInt(a.split("x")[1]),
      )
      .slice(0, 12)
      .join(" "),
    bitmaps: bitmaps.length,
    bitmapsMade: sum(bitmaps, (b) => b.made),
    bitmapsHeld: sum(bitmaps, (b) => (b.ref.deref() ? sized(b.ref.deref()) : 0)),
    written: Math.round(phone.written / 1e6),
    mostBetweenSubmits: Math.round(phone.most / 1e6),
    atOnce: phone.big
      .toSorted((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([l, n]) => `${l} ${Math.round(n / 1e5) / 10}`),
  });
  phone.written = 0;
  phone.since = 0;
  phone.most = 0;
  phone.big = [];
  if (!window.GPUAdapter) return;
  const wrote = (label, n) => {
    phone.written += n;
    phone.since += n;
    phone.most = Math.max(phone.most, phone.since);
    if (n > 5e5) phone.big.push([label, n]);
  };
  const { writeBuffer, writeTexture } = GPUQueue.prototype;
  GPUQueue.prototype.writeBuffer = function (to, at, data, from = 0, size = undefined) {
    const unit = data.BYTES_PER_ELEMENT ?? 1;
    wrote(to.label, size === undefined ? data.byteLength - from * unit : size * unit);
    return writeBuffer.call(this, to, at, data, from, size);
  };
  GPUQueue.prototype.writeTexture = function (to, data, ...rest) {
    wrote(to.texture.label, data.byteLength);
    return writeTexture.call(this, to, data, ...rest);
  };

  const real = (name) => Object.getOwnPropertyDescriptor(GPUAdapter.prototype, name).get;
  const features = real("features");
  Object.defineProperty(GPUAdapter.prototype, "features", {
    get() {
      return new Set([...features.call(this)].filter((f) => !lacking.includes(f)));
    },
  });
  const offered = real("limits");
  Object.defineProperty(GPUAdapter.prototype, "limits", {
    get() {
      const all = offered.call(this);
      const clamped = {};
      // The values are getters on the prototype: `for in` sees them, spreading does not.
      for (const name in all) {
        const bound = limits[name];
        const pick = name.startsWith("min") ? Math.max : Math.min;
        clamped[name] = bound === undefined ? all[name] : pick(all[name], bound);
      }
      return clamped;
    },
  });
  const request = GPUAdapter.prototype.requestDevice;
  GPUAdapter.prototype.requestDevice = async function (wanted = {}) {
    for (const f of wanted.requiredFeatures ?? [])
      if (lacking.includes(f)) throw new TypeError(`This phone has no feature ${f}`);
    for (const [name, value] of Object.entries(wanted.requiredLimits ?? {})) {
      const has = this.limits[name];
      if (name.startsWith("min") ? value < has : value > has)
        throw new DOMException(`This phone has ${name} ${has}, not ${value}`, "OperationError");
    }
    return request.call(this, wanted);
  };

  const picture = GPUCanvasContext.prototype.getCurrentTexture;
  GPUCanvasContext.prototype.getCurrentTexture = function () {
    phone.frames++;
    return picture.call(this);
  };

  const { submit } = GPUQueue.prototype;
  GPUQueue.prototype.submit = function (buffers) {
    phone.submits++;
    phone.since = 0;
    if (!dry) submit.call(this, buffers);
  };

  const textureBytes = (d) => {
    const s = d.size;
    const [w, h = 1, layers = 1] =
      Symbol.iterator in s ? [...s] : [s.width, s.height, s.depthOrArrayLayers];
    const f = d.format;
    const texel = /^bc[14]|^etc2-rgb8/.test(f)
      ? 0.5
      : /^bc|^astc|^etc2|^eac|^r8/.test(f)
        ? 1
        : /^rg8|^r16|depth16/.test(f)
          ? 2
          : /^rgba16|^rg32/.test(f)
            ? 8
            : f.startsWith("rgba32")
              ? 16
              : 4;
    return w * h * layers * texel * ((d.mipLevelCount ?? 1) > 1 ? 4 / 3 : 1) * (d.sampleCount ?? 1);
  };
  for (const [name, kind, bytes] of [
    ["createBuffer", "buffer", (d) => d.size],
    ["createTexture", "texture", textureBytes],
  ]) {
    const create = GPUDevice.prototype[name];
    GPUDevice.prototype[name] = function (d) {
      const made = create.call(this, d);
      const n = bytes(d);
      const label = d.label || `(unlabelled ${kind})`;
      const count = (by) => {
        phone.bytes += by;
        phone.peak = Math.max(phone.peak, phone.bytes);
        labels.set(label, (labels.get(label) ?? 0) + by);
      };
      count(n);
      const destroy = made.destroy.bind(made);
      let gone = false;
      made.destroy = () => {
        if (!gone) count(-n);
        gone = true;
        destroy();
      };
      return made;
    };
  }
  // A pipeline made while the page draws can stop it for a moment; the async ones do not.
  for (const name of ["createRenderPipeline", "createComputePipeline"]) {
    const create = GPUDevice.prototype[name];
    GPUDevice.prototype[name] = function (d) {
      phone.pipelines++;
      if (phone.frames > 0) phone.late.push(d.label || d.compute?.entryPoint || "(unlabelled)");
      return create.call(this, d);
    };
  }
}

/* oxlint-enable unicorn/consistent-function-scoping, eslint/no-underscore-dangle */

/**
 * A new page that is a phone. `dpr` is 1 unless given, as software drawing is slow; the phone's own is in
 * `PHONES`. Features named in `features` are not taken away. `dry`: the GPU gets no work. Closing `page.context()` closes it.
 */
export async function phonePage(
  browser,
  { phone = "iphone-18-pro", landscape = true, dpr = 1, features = [], dry = false } = {},
) {
  const { userAgent } = phoneNamed(phone);
  const viewport = viewportOf(phone, landscape);
  const context = await browser.newContext({
    viewport,
    screen: viewport,
    deviceScaleFactor: dpr,
    hasTouch: true,
    isMobile: true,
    userAgent,
  });
  await context.addInitScript(inPage, {
    lacking: LACKING.filter((f) => !features.includes(f)),
    limits: LIMITS,
    apple: userAgent === ios,
    dry,
  });
  return context.newPage();
}

/** Several fingers on the screen at once, in CSS pixels; each has a number of the caller's choice. */
export async function fingers(page) {
  const cdp = await page.context().newCDPSession(page);
  const held = new Map();
  const send = (type) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: [...held.values()] });
  return {
    async down(id, x, y) {
      held.set(id, { id, x, y });
      await send("touchStart");
    },
    async move(id, x, y) {
      if (!held.has(id)) throw new Error(`Finger ${id} is not down`);
      held.set(id, { id, x, y });
      await send("touchMove");
    },
    async up(id) {
      const point = held.get(id);
      if (!held.delete(id)) return;
      // An end with a point lifts that finger alone; an end without points lifts all.
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: held.size > 0 ? [point] : [],
      });
    },
  };
}

async function main([out = "phone.png", query = "", name = "iphone-18-pro", upright]) {
  const { preview } = await import("vite-plus");
  const { chromium } = createRequire(import.meta.url)("playwright");
  const landscape = upright !== "portrait";
  const size = viewportOf(name, landscape);
  const server = await preview({ root: process.cwd(), preview: { port: 0 } });
  const browser = await chromium.launch({
    // This exact set, as in shot.mjs.
    args: [
      "--enable-unsafe-webgpu",
      "--enable-features=Vulkan",
      "--use-vulkan=swiftshader",
      "--use-angle=swiftshader",
    ],
  });
  const errors = [];
  const report = { errors, phone: name, ...size };
  try {
    const page = await phonePage(browser, {
      phone: name,
      landscape,
      dpr: Number(process.env.DPR ?? 1),
      dry: process.env.DRY === "1",
    });
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.goto(`${server.resolvedUrls.local[0]}?${query}`);
    if (/\bhud=0\b/.test(query)) await page.addStyleTag({ content: "#hud { display: none }" });
    const shot = new URLSearchParams(query).get("shot");
    const save = (path) =>
      page.screenshot({ path: resolve(process.env.INIT_CWD ?? ".", path), timeout: 180_000 });
    for (const [i, view] of (shot?.split(",") ?? [null]).entries()) {
      if (i > 0) await page.evaluate(() => delete document.documentElement.dataset.shot);
      await page
        .waitForFunction(
          (still) =>
            document.querySelector("#fatal:not([hidden])") ||
            (still
              ? document.documentElement.dataset.shot === "ready"
              : document.querySelector("canvas") && document.querySelector("#hud > *")),
          view !== null,
          { timeout: view === null ? 180_000 : 900_000, polling: 250 },
        )
        .catch((e) => errors.push(String(e)));
      // The menu stands before the picture behind it does.
      if (view === null)
        await page
          .waitForFunction(() => window["__phone"].frames >= 8, null, {
            timeout: 180_000,
            polling: 250,
          })
          .catch((e) => errors.push(String(e)));
      await save(i === 0 ? out : out.replace(/(\.\w+)$/, `-${view}$1`));
    }
    // What is left after a collection, not what waits for one.
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("HeapProfiler.collectGarbage");
    const seen = await page.evaluate(
      ({ width, count }) => {
        // oxlint-disable-next-line unicorn/consistent-function-scoping
        const mb = (bytes) => Math.round(bytes / 1e5) / 10;
        const fatal = document.querySelector("#fatal:not([hidden])");
        const small = [...document.querySelectorAll("#hud button, #hud [role=button]")]
          .filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
          .map((e) => [e, e.getBoundingClientRect()])
          .filter(([, r]) => r.width > 0 && (r.width < 44 || r.height < 44))
          .map(
            ([e, r]) =>
              `${e.textContent.trim() || e.ariaLabel || e.className} ${Math.round(r.width)}x${Math.round(r.height)}`,
          );
        // oxlint-disable-next-line eslint/no-underscore-dangle
        const p = window.__phone;
        return {
          fatal: fatal?.textContent,
          gpuMB: mb(p.bytes),
          peakMB: mb(p.peak),
          frames: p.frames,
          submits: p.submits,
          pipelines: p.pipelines,
          latePipelines: p.late,
          wasmMB: mb(p.wasm),
          pictures: p.pictures(),
          jsHeapMB: mb(p.jsHeap),
          top: p
            .byLabel()
            .slice(0, count)
            .map(([label, bytes]) => [label, mb(bytes)]),
          overflowX: Math.max(0, document.documentElement.scrollWidth - width),
          smallButtons: small,
        };
      },
      { width: size.width, count: Number(process.env.TOP ?? 8) },
    );
    const { fatal, ...rest } = seen;
    if (fatal) errors.push(fatal);
    Object.assign(report, rest);
  } catch (e) {
    errors.push(String(e));
  } finally {
    await browser.close();
    await server.close();
  }
  report.errors = errors.slice(0, 10);
  console.log(JSON.stringify(report));
  if (errors.length > 0) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await main(process.argv.slice(2));
