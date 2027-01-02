// Somebody drives with nothing but arrow keys, through the game's own hands.
//   pnpm --filter @vektor/formula drive [beginner|casual|quick] [laps] ["query"]    seconds; needs formula-wasm's build
//   PAGE=1 pnpm --filter @vektor/formula drive ...      the built page, faster than time, nothing drawn; minutes (`SECONDS=20` of the race: one)
// Prints every lap (time, seconds beyond the edge, spins, hits, whether it counts) and where it went wrong.
// `help=447` in the query is the usual help, `help=0` none; `wet=0.8`; `trial` alone, else `laps=`, `place=`, `rivals=`,
// `level=`. Exits 1 on an error in the page.
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { preview } from "vite-plus";
import { ordersFor, pilot, prepare, undrawn } from "./pilot.mjs";

const [name = "beginner", laps = "4", query = "trial"] = process.argv.slice(2);
const { Button, Car, CAR_STRIDE, LAYOUT, openDesk, USUAL_HELP, Word } =
  await import("../../../packages/formula-wasm/src/index.ts");
const orders = ordersFor(name, {
  laps: Number(laps),
  seconds: Number(process.env.SECONDS ?? laps * 200),
});

/** Without a page: the sim, the hands and the pilot. */
async function here() {
  const { loadSim } = await import("../../../packages/shell/src/sim.ts");
  const { createHands } = await import("../../../packages/racing/src/hands.ts");
  const file = new URL("../../../packages/formula-wasm/dist/sim.wasm", import.meta.url);
  const sim = await loadSim(await readFile(file), LAYOUT);
  const params = new URLSearchParams(query);
  const n = (key, fallback) => Number(params.get(key) ?? fallback);
  const desk = openDesk(sim);
  sim.solo(0, 1, n("track", 0), n("seed", 1));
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
  void pilot({ ...orders, track: n("track", 0) }).then((r) => (end.report = r));
  while (!end.report) {
    const speed = sim.floats[sim.words[Word.own] * CAR_STRIDE + Car.speed];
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
    await page.addInitScript(undrawn);
    await page.addInitScript(prepare, true);
    await page.goto(`${server.resolvedUrls.local[0]}?texels=16&scale=0.5&${query}`);
    await page.waitForFunction(() => document.querySelector("#hud > *"), null, { polling: 200 });
    // As play.mjs: the sim's memory still grows before the first frames, and the pilot would read the old one.
    await page.evaluate(() => window.frames(5));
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
  `P${report.place}; top ${Math.round(report.top)} km/h; keys: left ${percent(left)}, right ${percent(right)}, throttle ${percent(full)}, brake ${percent(brake)}`,
);
console.log(report.wrongs.slice(0, 20).join("\n"));
if (errors.length > 0) {
  console.error(errors.slice(0, 10).join("\n"));
  process.exit(1);
}
