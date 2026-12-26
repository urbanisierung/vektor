// Somebody drives with nothing but arrow keys, through the game's own hands.
//   pnpm --filter @vektor/formula drive [beginner|casual|quick] [laps] ["query"]    seconds; needs formula-wasm's build
//   PAGE=1 pnpm --filter @vektor/formula drive ...      the built page, faster than time, nothing drawn; minutes (`SECONDS=20` of the race: one)
// Prints every lap (time, seconds beyond the edge, spins, hits, whether it counts) and where it went wrong.
// `help=63` in the query is the usual help, `help=0` none; `wet=0.8`; `trial` alone, else `laps=`, `place=`, `rivals=`,
// `level=`. Exits 1 on an error in the page.
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { preview } from "vite-plus";

/**
 * `late`: seconds until the hands do what the eyes saw. `tap`: seconds that a key is held at least. `line`: share of the
 * ideal line they find. `nerve`: speed in bends as a share of the ideal one. `early`: share of the way to a bend that they brake on.
 * `loose`: radians beside the aim that they let be. `lift`: whether they go off the throttle in a slide.
 */
const PEOPLE = {
  beginner: { late: 0.3, tap: 0.1, line: 0.35, nerve: 0.78, early: 0.7, loose: 0.035, lift: 0 },
  casual: { late: 0.22, tap: 0.07, line: 0.7, nerve: 0.88, early: 0.8, loose: 0.022, lift: 1 },
  quick: { late: 0.16, tap: 0.05, line: 0.95, nerve: 0.96, early: 0.9, loose: 0.014, lift: 1 },
};

/** Runs in the page before its scripts: no draws, a clock that goes a sixtieth per frame, and the sim's exports. */
function prepare() {
  for (const [type, methods] of [
    [GPURenderPassEncoder, ["draw", "drawIndexed", "drawIndirect", "drawIndexedIndirect"]],
    [GPUComputePassEncoder, ["dispatchWorkgroups", "dispatchWorkgroupsIndirect"]],
  ])
    for (const name of methods) type.prototype[name] = () => {};
  let clock = performance.now();
  const { port1, port2 } = new MessageChannel();
  const waiting = [];
  port1.addEventListener("message", () => {
    clock += 1000 / 60;
    for (const then of waiting.splice(0)) then(clock);
  });
  port1.start();
  window.requestAnimationFrame = (then) => {
    if (waiting.push(then) === 1) port2.postMessage(0);
    return 1;
  };
  performance.now = () => clock;
  const stream = WebAssembly.instantiateStreaming;
  WebAssembly.instantiateStreaming = async (...args) => {
    const made = await stream(...args);
    if (made.instance.exports.command) window.sim = made.instance.exports;
    return made;
  };
}

/** Drives until `laps` are done. Everything it knows a person sees: the road ahead, the speed, how the car stands. */
function pilot({ who, laps, seconds, car: C, own: O, word: W, ownAt }) {
  const x = globalThis.sim;
  const { buffer } = x.memory;
  const f = new Float32Array(buffer, x.floats(), ownAt + 16);
  const w = new Uint32Array(buffer, x.words(), 28);
  const desk = new Float32Array(buffer, x.desk(), 4096 * 8);
  const ROAD = x.track_length(0);
  /** Once every 5 m: the ideal line's d and speed. */
  const N = Math.floor(ROAD / 5);
  for (let i = 0; i < N; i++) desk[i * 2] = i * 5;
  x.ideal(0, N);
  const ideal = desk.slice(0, N * 2);
  const at = (s) => (((Math.round(s / 5) % N) + N) % N) * 2;
  const down = new Map();
  let now = 0;
  const key = (code, on) => {
    const held = down.get(code);
    if (on === (held !== undefined)) return;
    if (!on && now - held < who.tap) return;
    if (on) down.set(code, now);
    else down.delete(code);
    dispatchEvent(new KeyboardEvent(on ? "keydown" : "keyup", { code }));
  };
  const plans = [];
  const report = { laps: [], wrongs: [], top: 0, shares: { left: 0, right: 0, full: 0, brake: 0 } };
  let lap = { off: 0, spins: 0, hits: 0, counts: true };
  let last = f[ownAt + O.last];
  let spun = 0;
  let still = 0;
  let off = false;
  let hitAt = -9;
  let speedBefore = 0;
  let wayBefore = 0;
  return new Promise((done) => {
    const step = () => {
      now += 1 / 60;
      const o = w[W.own] * 34;
      const [px, pz] = [f[o], f[o + 2]];
      const [qx, qy, qz, qw] = f.subarray(o + C.rot, o + C.rot + 4);
      const nose = Math.atan2(-2 * (qx * qz + qw * qy), 1 - 2 * (qx * qx + qy * qy));
      const v = Math.hypot(f[o + C.vel], f[o + C.vel + 2]);
      const way = v > 3 ? Math.atan2(f[o + C.vel], -f[o + C.vel + 2]) : nose;
      // It runs in the page, so it has to stand here.
      // oxlint-disable-next-line unicorn/consistent-function-scoping
      const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
      const slide = wrap(way - nose);
      const s = f[o + C.s];
      // Where to: a second ahead, on their idea of the line.
      const ahead = Math.max(9, v * 0.62);
      const to = s + ahead;
      desk[0] = to;
      desk[1] = ideal[at(to)] * who.line;
      x.road(0, 1);
      const bearing = Math.atan2(desk[0] - px, -(desk[2] - pz));
      // They know that the car goes on turning until their hands follow.
      const turning = wrap(way - wayBefore) * 60;
      wayBefore = way;
      const aside = wrap(bearing - way) - turning * (who.late + 0.13);
      // The bend with the least room to brake.
      let pedal = 1;
      for (let d = 5; d < 260; d += 5) {
        const there = ideal[at(s + d) + 1] * who.nerve;
        const slows = 14 + 0.0032 * v * v;
        if (v > there && (v * v - there * there) / (2 * slows) > d * who.early - 4) pedal = -1;
      }
      if (pedal > 0 && v > ideal[at(s) + 1] * who.nerve * 1.02) pedal = 0;
      if (who.lift && Math.abs(slide) > 0.16) pedal = Math.min(pedal, 0);
      // How far they want the wheel round; the way to there is by tapping.
      const want = Math.abs(aside) < who.loose ? 0 : Math.max(-1, Math.min(1, aside * 7));
      plans.push([want, pedal]);
      const [turn, foot] = plans.length > who.late * 60 ? plans.shift() : plans[0];
      const wheel = f[ownAt + O.steer];
      key("ArrowRight", turn > 0.05 && turn > wheel - 0.08);
      key("ArrowLeft", turn < -0.05 && turn < wheel + 0.08);
      key("ArrowUp", foot > 0);
      key("ArrowDown", foot < 0);
      if (down.has("ArrowLeft")) report.shares.left++;
      if (down.has("ArrowRight")) report.shares.right++;
      if (down.has("ArrowUp")) report.shares.full++;
      if (down.has("ArrowDown")) report.shares.brake++;
      report.top = Math.max(report.top, v * 3.6);

      const wrong = (what) =>
        report.wrongs.push(`${what} at ${Math.round(s)} m, ${Math.round(v * 3.6)} km/h`);
      const wide = (w[W.flags] & 1) !== 0;
      if (wide) lap.off += 1 / 60;
      if (wide && !off) wrong("off");
      off = wide;
      if (w[W.flags] & 2) lap.counts = false;
      if (Math.abs(slide) > 1 && v > 5 && now > spun) {
        lap.spins++;
        wrong("spin");
        spun = now + 3;
      }
      if (speedBefore - v > 4 && now - hitAt > 1) {
        lap.hits++;
        hitAt = now;
        wrong("hit");
      }
      speedBefore = v;
      still = v < 2 && w[W.phase] !== 0 ? still + 1 / 60 : 0;
      if (still > 3) {
        still = 0;
        wrong("stuck");
        dispatchEvent(new KeyboardEvent("keydown", { code: "KeyR" }));
      }
      const time = f[ownAt + O.last];
      if (time !== last) {
        last = time;
        report.laps.push({ time, ...lap });
        lap = { off: 0, spins: 0, hits: 0, counts: true };
      }
      if (report.laps.length >= laps || now > seconds) {
        for (const k in report.shares) report.shares[k] /= now * 60;
        report.time = now;
        report.unfinished = lap;
        done(report);
      } else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

const [name = "beginner", laps = "4", query = "trial"] = process.argv.slice(2);
const { Button, Car, LAYOUT, openDesk, Own, OWN_AT, USUAL_HELP, Word } =
  await import("../../../packages/formula-wasm/src/index.ts");
const orders = {
  who: PEOPLE[name],
  laps: Number(laps),
  seconds: Number(process.env.SECONDS ?? laps * 200),
  car: Car,
  own: Own,
  word: Word,
  ownAt: OWN_AT,
};

/** Without a page: the sim, the hands and the pilot. */
async function here() {
  const { loadSim } = await import("../../../packages/shell/src/sim.ts");
  const { createHands } = await import("../../../packages/racing/src/hands.ts");
  const file = new URL("../../../packages/formula-wasm/dist/sim.wasm", import.meta.url);
  const sim = await loadSim(await readFile(file), LAYOUT);
  const params = new URLSearchParams(query);
  const n = (key, fallback) => Number(params.get(key) ?? fallback);
  const desk = openDesk(sim);
  sim.solo(0, 1, 0, n("seed", 1));
  desk.help(n("help", USUAL_HELP));
  desk.wet(n("wet", 0));
  if (params.has("trial")) desk.trial();
  else desk.race(n("laps", orders.laps), n("place", 9), n("rivals", 19), n("level", 0.6));
  const keys = new Set();
  const waiting = [];
  Object.assign(globalThis, {
    sim: sim.exports,
    requestAnimationFrame: (then) => waiting.push(then),
    KeyboardEvent: class extends Event {
      constructor(type, { code }) {
        super(type);
        this.code = code;
      }
    },
    dispatchEvent({ type, code }) {
      if (type === "keyup") keys.delete(code);
      else if (code === "KeyR") desk.recover();
      else keys.add(code);
    },
  });
  const hands = createHands();
  const controls = { x: 0, y: 0, buttons: 0, yaw: 0, pitch: 0 };
  const key = (code) => (keys.has(code) ? 1 : 0);
  const end = {};
  sim.view(1);
  void pilot(orders).then((r) => (end.report = r));
  while (!end.report) {
    const speed = sim.floats[sim.words[Word.own] * 34 + Car.speed];
    hands.update(
      key("ArrowRight") - key("ArrowLeft"),
      key("ArrowUp") - key("ArrowDown"),
      true,
      speed,
      1 / 60,
    );
    controls.x = hands.steer;
    controls.y = hands.pedal;
    controls.buttons = key("Space") * Button.push;
    sim.setControls(controls);
    sim.step();
    sim.view(1);
    for (const then of waiting.splice(0)) then();
    if (waiting.length === 0) await Promise.resolve();
  }
  return end.report;
}

const errors = [];
async function inPage() {
  const { chromium } = createRequire(import.meta.url)("playwright");
  const root = fileURLToPath(new URL("..", import.meta.url));
  const server = await preview({ root, preview: { port: 0 } });
  const browser = await chromium.launch({
    // This exact set: see packages/shell/shot.mjs.
    args: [
      "--enable-unsafe-webgpu",
      "--enable-features=Vulkan",
      "--use-vulkan=swiftshader",
      "--use-angle=swiftshader",
    ],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
    page.setDefaultTimeout(600_000);
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.addInitScript(prepare);
    await page.goto(`${server.resolvedUrls.local[0]}?texels=16&scale=0.5&${query}`);
    await page.waitForFunction(() => document.querySelector("#hud > *"), null, { polling: 200 });
    return await page.evaluate(pilot, orders);
  } finally {
    await browser.close();
    await server.close();
  }
}

const report = await (process.env.PAGE ? inPage() : here());
const n = (v, digits = 1) => v.toFixed(digits);
for (const lap of [...report.laps, { time: 0, ...report.unfinished }])
  console.log(
    `${lap.time ? n(lap.time, 2) : "rest"} s, off ${n(lap.off)} s, ${lap.spins} spins, ${lap.hits} hits${lap.counts ? "" : ", does not count"}`,
  );
const { left, right, full, brake } = report.shares;
const percent = (v) => `${Math.round(v * 100)} %`;
console.log(
  `top ${Math.round(report.top)} km/h; keys: left ${percent(left)}, right ${percent(right)}, throttle ${percent(full)}, brake ${percent(brake)}`,
);
console.log(report.wrongs.slice(0, 20).join("\n"));
if (errors.length > 0) {
  console.error(errors.slice(0, 10).join("\n"));
  process.exit(1);
}
