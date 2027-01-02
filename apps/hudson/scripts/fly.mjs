// Long flights in the built game in headless Chromium, faster than time. Nothing is drawn.
//   pnpm --filter @vektor/hudson fly tasks 0/3     every task to its end with each aircraft, a third of them;
//                                                  after it the name of one task, if wanted
//                                                  `CITY=venice` before it: the tasks of that place
//   pnpm --filter @vektor/hudson fly late          JFK to the George Washington Bridge at 150 m: is a tile late?
//   pnpm --filter @vektor/hudson fly hour          an hour of evening tours: does the memory grow?
// Exits 1 on any console error and when something is not as it should be. Needs `build` and Playwright.
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { preview } from "vite-plus";

const [mode = "tasks", part = "0/1"] = process.argv.slice(2);
const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("..", import.meta.url));
const server = await preview({ root, preview: { port: 0 } });

/** Runs before the page: no draws, a clock of our own, and a look at the sim, the tiles and the GPU's memory. */
function prepare(speed) {
  for (const [type, methods] of [
    [GPURenderPassEncoder, ["draw", "drawIndexed", "drawIndirect", "drawIndexedIndirect"]],
    [GPUComputePassEncoder, ["dispatchWorkgroups", "dispatchWorkgroupsIndirect"]],
  ])
    for (const name of methods) type.prototype[name] = () => {};

  const fly = (window.fly = {
    bytes: 0,
    buffers: 0,
    textures: 0,
    levels: new Map(),
    late: new Map(),
  });
  // More than six times as fast needs more frames than the browser gives: a tenth of a second is the longest.
  const real =
    speed > 6
      ? (then) => setTimeout(() => then(Date.now()), 100 / speed)
      : requestAnimationFrame.bind(window);
  let clock = performance.now();
  let last = speed > 6 ? Date.now() : clock;
  /** Seconds that the game has seen. */
  fly.time = 0;
  window.requestAnimationFrame = (then) =>
    real((now) => {
      const passed = Math.min(100, Math.max(0, now - last) * speed);
      last = now;
      clock = Math.max(clock + passed, clock);
      fly.time += passed / 1000;
      then(clock);
    });
  performance.now = () => clock;

  const stream = WebAssembly.instantiateStreaming;
  WebAssembly.instantiateStreaming = async (...args) => {
    const made = await stream(...args);
    const x = made.instance.exports;
    if (x.command) fly.sim = x;
    return made;
  };
  fly.floats = (n) => new Float32Array(fly.sim.memory.buffer, fly.sim.floats(), n);
  fly.words = (n) => new Uint32Array(fly.sim.memory.buffer, fly.sim.words(), n);

  // The memory asked for and not given back; what the collector takes without `destroy` counts as kept.
  // It runs in the page, so it has to stand here.
  // oxlint-disable-next-line unicorn/consistent-function-scoping
  const size = (d) => {
    const s = d.size;
    const [w, h = 1, layers = 1] = Array.isArray(s) ? s : [s.width, s.height, s.depthOrArrayLayers];
    const f = d.format;
    const texel = /^bc[14]|^etc2-rgb8/.test(f)
      ? 0.5
      : /^bc|^astc|^r8/.test(f)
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
  for (const [name, count, bytes] of [
    ["createBuffer", "buffers", (d) => d.size],
    ["createTexture", "textures", size],
  ]) {
    const create = GPUDevice.prototype[name];
    GPUDevice.prototype[name] = function (d) {
      const made = create.call(this, d);
      const n = bytes(d);
      fly.bytes += n;
      fly[count]++;
      const destroy = made.destroy.bind(made);
      let gone = false;
      made.destroy = () => {
        if (!gone) {
          fly.bytes -= n;
          fly[count]--;
        }
        gone = true;
        destroy();
      };
      return made;
    };
  }

  /** Tiles that should be here in more detail, on `high`, and by how many metres they are late. */
  fly.missing = () => {
    const SEEN = [2200, 6200, 10_500]; // `WHOLE` and `RANGES` of packages/newyork/src/block.ts
    const [x, , z] = fly.floats(3);
    const all = [];
    for (let id = 0; id < 1600; id++) {
      const left = (id % 40) * 1024 - 20_480;
      const top = Math.floor(id / 40) * 1024 - 20_480;
      const dx = Math.max(left - x, 0, x - left - 1024);
      const dz = Math.max(top - z, 0, z - top - 1024);
      const away = Math.hypot(dx, dz);
      const need = SEEN.findIndex((s) => away < s);
      if (need >= 0 && (fly.levels.get(id) ?? 3) > need)
        all.push([`${id % 40}_${Math.floor(id / 40)} level ${need}`, SEEN[need] - away]);
    }
    return all;
  };

  // Which level of each tile has come back from the workers.
  const RealWorker = Worker;
  window.Worker = class extends RealWorker {
    constructor(...args) {
      super(...args);
      this.asked = new Map();
      super.addEventListener("message", ({ data }) => {
        if ("skyline" in data) fly.skyline = true;
        else if (this.asked.has(data.id)) fly.levels.set(data.id, this.asked.get(data.id));
      });
    }
    postMessage(order, ...rest) {
      if (order && "level" in order) this.asked.set(order.id, order.level);
      super.postMessage(order, ...rest);
    }
  };
}

const browser = await chromium.launch({
  // This exact set: see packages/shell/shot.mjs.
  args: [
    "--enable-unsafe-webgpu",
    "--enable-features=Vulkan",
    "--use-vulkan=swiftshader",
    "--use-angle=swiftshader",
    "--enable-precise-memory-info",
    "--js-flags=--expose-gc",
  ],
});
/** `CITY=venice`: the tasks of another place, by its number in the sim. */
const city = process.env.CITY;
const PLACES = [
  "",
  "karlsruhe",
  "allgaeu",
  "dolomites",
  "venice",
  "montblanc",
  "costabrava",
  "barcelona",
  "como",
  "cinqueterre",
  "latium",
  "jungfrau",
  "matterhorn",
  "riviera",
  "loreley",
  "cologne",
  "amsterdam",
  "iledefrance",
  "etretat",
  "montsaintmichel",
];
const place = city ? PLACES.indexOf(city) : 0;
const errors = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) errors.push(what);
};
const SPEED = Number(process.env.SPEED) || { tasks: 16, late: 4, hour: 60 }[mode];
const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
page.setDefaultTimeout(60_000);
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

/** Presses a button of the page by its name, without waiting for a frame. */
const press = (name) =>
  page.evaluate((wanted) => {
    const named = (b) => (b.getAttribute("aria-label") ?? b.textContent) === wanted;
    const b = [...document.querySelectorAll("button")].find(named);
    if (!b) throw new Error(`no button ${wanted}`);
    b.click();
  }, name);
const command = (...args) =>
  page.evaluate((a) => window.fly.sim.command(...a, ...Array(5 - a.length).fill(0)), args);
const memory = () =>
  page.evaluate(async () => {
    for (let i = 0; i < 3; i++) {
      window.gc();
      await new Promise((done) => setTimeout(done, 50));
    }
    const { bytes, buffers, textures, sim, time } = window.fly;
    // oxlint-disable-next-line unicorn/consistent-function-scoping
    const mb = (n) => Math.round(n / 1e5) / 10;
    const heap = mb(window.performance.memory.usedJSHeapSize);
    return {
      minute: Math.round(time / 60),
      heap,
      gpu: mb(bytes),
      buffers,
      textures,
      sim: mb(sim.memory.buffer.byteLength),
    };
  });

async function tasks() {
  const { TASKS } = await import("../../../packages/hudson-wasm/src/tasks.ts");
  const [mine, of] = part.split("/").map(Number);
  const only = process.argv[4];
  const list = TASKS.filter((task) => task.place === place)
    .flatMap((task, index) =>
      [0, 1, 2]
        .filter((a) => task.machines & (1 << a))
        .map((aircraft) => ({ ...task, index, aircraft })),
    )
    .filter((t) => !only || t.id === only)
    .filter((_, i) => i % of === mine);
  const machines = ["Kite, light aircraft", "Heron, seaplane", "Wasp, small helicopter"];
  for (const { id, index, aircraft, kind } of list) {
    await page.keyboard.press("Escape");
    await press("Fly");
    await press("Aircraft");
    await press(machines[aircraft]);
    await page.keyboard.press("Escape");
    await press("Tasks");
    await page.evaluate((i) => {
      // A task that runs says "Stop": without it in the list every other one would be counted wrongly.
      const all = document.querySelectorAll(
        '.hd-menu [aria-label^="Start "], .hd-menu [aria-label^="Stop "]',
      );
      const label = all[i].getAttribute("aria-label");
      if (!label.startsWith("Start ")) throw new Error(`still running: ${label}`);
      all[i].click();
    }, index);
    // While the graphics are behind, frames go by without a tick of the sim: only from its first one do its words say anything.
    const begun = await page.evaluate(
      async (number) => {
        const from = Date.now();
        while (Date.now() - from < 60_000) {
          const w = window.fly.words(16);
          if (w[7] === number && w[8] === 1) return true;
          await new Promise((done) => setTimeout(done, 5));
        }
        return false;
      },
      TASKS.findIndex((t) => t.id === id) + 1,
    );
    if (!begun) {
      check(false, `${id}, ${machines[aircraft].split(",")[0]}: did not begin within a minute`);
      continue;
    }
    if (kind !== "tour") await command(6, 1);
    if (id === "photo-sunset") await page.keyboard.down("c");
    const end = await page.evaluate(
      async ({ photo }) => {
        const { fly } = window;
        const from = fly.time;
        let ends = 0;
        let was = 0;
        // By the page's clock: on a busy computer the sim leaves out ticks. The tour takes the sim 850 s.
        while (fly.time - from < 4000) {
          const w = fly.words(16);
          if (w[0] && !was) ends++;
          was = w[0];
          if (w[0] && ends)
            return {
              state: w[8],
              ended: w[0],
              step: w[9],
              ends,
              at: [...fly.floats(3)].map(Math.round),
              seconds: Math.round(fly.time - from),
            };
          if (w[8] !== 1 && fly.time - from > 1)
            return {
              state: w[8],
              step: w[9],
              medal: w[10],
              aircraft: w[4],
              ends,
              seconds: Math.round(fly.time - from),
            };
          if (photo) {
            dispatchEvent(new KeyboardEvent("keydown", { code: "KeyC", key: "c" }));
            await new Promise((done) => setTimeout(done, 60));
            dispatchEvent(new KeyboardEvent("keyup", { code: "KeyC", key: "c" }));
          }
          await new Promise((done) => setTimeout(done, 20));
        }
        return { state: -1, step: fly.words(16)[9], ends };
      },
      { photo: id === "photo-sunset" },
    );
    const good = end.state === 2 && end.ends === 0 && end.aircraft === aircraft;
    check(good, `${id}, ${machines[aircraft].split(",")[0]}: ${JSON.stringify(end)}`);
    // The words that say how it ended.
    await page.waitForTimeout(1500);
  }
}

async function acrossTown() {
  // Straight on from JFK, hands off but for the throttle.
  const jfk = [3, 14_900, 155, 10_200, (331 * Math.PI) / 180];
  await command(...jfk);
  // Until all is there that is seen from here. One circles by then, so back to the start.
  await page.evaluate(async () => {
    window.fly.sim.command(6, 1, 0, 0, 0);
    while (window.fly.missing().length > 0) await new Promise((done) => setTimeout(done, 100));
    window.fly.sim.command(6, 0, 0, 0, 0);
  });
  await command(...jfk);
  await page.keyboard.down("Shift");
  const result = await page.evaluate(async () => {
    const { fly } = window;
    const from = fly.time;
    let checks = 0;
    let lateFor = 0;
    const late = new Map();
    const heights = [];
    let speed = 0;
    let ends = 0;
    for (let was = 0, before = fly.time; fly.time - from < 700;) {
      const f = fly.floats(80);
      const [, y, z] = f;
      if (z < -13_500) break;
      speed = Math.max(speed, f[13]);
      heights.push(y);
      const w = fly.words(16)[0];
      if (w && !was) ends++;
      was = w;
      const passed = fly.time - before;
      before = fly.time;
      let any = false;
      for (const [key, by] of fly.missing()) {
        any = true;
        late.set(key, Math.max(late.get(key) ?? 0, by));
      }
      checks++;
      if (any) lateFor += passed;
      await new Promise((done) => setTimeout(done, 30));
    }
    const f = fly.floats(80);
    return {
      seconds: Math.round(fly.time - from),
      checks,
      speed: Math.round(speed),
      ends,
      lateFor: Math.round(lateFor * 10) / 10,
      lowest: Math.round(Math.min(...heights)),
      highest: Math.round(Math.max(...heights)),
      end: [f[0], f[1], f[2]].map(Math.round),
      late: [...late]
        .toSorted((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([k, v]) => `${k}: ${Math.round(v)} m`),
      tiles: late.size,
    };
  });
  console.log(JSON.stringify(result, null, 1));
  // What the start still loads does not count.
  check(result.lateFor < 1, "no tile is late");
}

async function hour() {
  // Not even empty passes: the software renderer would take most of the time.
  await page.evaluate(() => (GPUQueue.prototype.submit = () => {}));
  // Round and round Manhattan; the task begins anew when it is done.
  await press("Fly on").catch(() => {});
  const seen = [];
  const from = await page.evaluate(() => window.fly.time);
  for (let minutes = 0; minutes <= 60;) {
    await page.evaluate(
      async (until) => {
        const { fly } = window;
        while (fly.time < until) {
          if (fly.words(16)[8] !== 1) {
            fly.sim.command(4, 12, 0, 0, 0);
            fly.sim.command(6, 1, 0, 0, 0);
          }
          await new Promise((done) => setTimeout(done, 10));
        }
      },
      from + minutes * 60,
    );
    const now = await memory();
    seen.push(now);
    if (minutes === 0) await page.evaluate(() => (window.fly.frames = 0));
    console.log(JSON.stringify(now));
    minutes += 10;
  }
  const mean = (key) => [seen[2][key], seen.at(-1)[key]];
  for (const key of ["heap", "gpu", "buffers", "textures", "sim"]) {
    const [a, b] = mean(key);
    check(b <= a * 1.05 + 2, `${key}: ${a} after 20 minutes, ${b} after an hour`);
  }
}

try {
  await page.addInitScript(prepare, SPEED);
  const url = server.resolvedUrls.local[0];
  await page.goto(
    `${url}?${city ? `city=${city}&` : ""}tier=${mode === "tasks" ? "low" : "high"}&scale=0.5&fixed`,
  );
  await page.locator("#loading").waitFor({ state: "detached", timeout: 300_000 });
  await { tasks, late: acrossTown, hour }[mode]();
} catch (error) {
  errors.push(String(error));
} finally {
  await browser.close();
  await server.close();
}
if (errors.length > 0) {
  console.error(errors.slice(0, 10).join("\n"));
  process.exit(1);
}
