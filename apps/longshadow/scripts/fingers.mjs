// The first chapter of the built game on an emulated phone, by touch alone:
//   pnpm --filter @vektor/longshadow build
//   pnpm --filter @vektor/longshadow fingers out/
// Title, New game, Bram, the wheel, the first warden, the Dipper, the first bell, the Hour ring, the map, pause, and the
// page is dropped and Continue. Pictures of walking, talk, fight, ring, map and pause go into the folder.
//
// Real: the built page, `phonePage`'s screen and limits, the sim unchanged, and every command reaches the game through its
// touch controls, menus and talks: no keys, no Playwright clicks, no `set_input`. Menus, the map and one fight against
// the first warden use the browser's own touches (CDP).
// Not real: the other fingers are `PointerEvent`s of type "touch" made in the page at what `elementFromPoint` finds, with
// pointer capture stubbed out for them. Time is virtual and drawing is off but for the pictures, surfaces are not painted
// (`texels=64`). Where to go and when to strike comes from the sim's numbers (src/whole); she sees a warden's sign 250 ms
// late and each finger is felt 60 ms late. Two thumbs: stick and one button or look drag (the Sprint tap comes on top).
// Exits 1 on any page or console error. `FINGERS_DIST=dir` serves another build, `FINGERS_TRIES` (5) tries per fight.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build, preview } from "vite-plus";
import { phonePage } from "../../../packages/shell/phone.mjs";
import { prepare } from "./prepare.mjs";

const out = resolve(process.env.INIT_CWD ?? ".", process.argv[2] ?? "fingers");
mkdirSync(out, { recursive: true });
const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("..", import.meta.url));
const TRIES = Number(process.env.FINGERS_TRIES ?? 5);
/** `FoeKind` of the sim: whose fight ends a try. */
const MOWER = 1;
const BELL = 6;

async function bundle() {
  const result = await build({
    root,
    configFile: false,
    logLevel: "warn",
    build: {
      write: false,
      minify: false,
      target: "es2023",
      lib: { entry: join(root, "src/whole/fingers.ts"), formats: ["iife"], name: "thumbs" },
    },
  });
  const { output } = [result].flat()[0];
  return `${output.find((o) => o.type === "chunk").code}\nthumbs.install();`;
}

const started = Date.now();
const seconds = () => ((Date.now() - started) / 1000).toFixed(0);
const say = (text) => console.log(`[${seconds()} s] ${text}`);
const code = await bundle();
const server = await preview({
  root,
  build: { outDir: process.env.FINGERS_DIST ?? "dist" },
  preview: { port: 0 },
});
const url = `${server.resolvedUrls.local[0]}?offline&texels=64`;
const browser = await chromium.launch({
  args: [
    "--enable-unsafe-webgpu",
    "--enable-features=Vulkan",
    "--use-vulkan=swiftshader",
    "--use-angle=swiftshader",
    "--mute-audio",
  ],
});
const errors = [];
const problems = new Set();
let page;
let touch;

/**
 * As `fingers` of `phone.mjs`, but a finger is lifted by an end that holds it: Chromium keeps a point that a move only
 * leaves out, and the button stays held.
 */
async function hands(of) {
  const cdp = await of.context().newCDPSession(of);
  const held = new Map();
  const send = (type, touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  return {
    async down(id, x, y) {
      held.set(id, { id, x, y });
      await send("touchStart", [...held.values()]);
    },
    async move(id, x, y) {
      held.set(id, { id, x, y });
      await send("touchMove", [...held.values()]);
    },
    async up(id) {
      const point = held.get(id);
      if (!held.delete(id)) return;
      await send("touchEnd", held.size > 0 ? [point] : []);
    },
  };
}

/** Listeners and the clock for a page of the phone, and the title. */
async function open(made) {
  page = made;
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
    else if (m.text().startsWith("pilot: ")) say(m.text().slice(7));
  });
  touch = await hands(page);
  await page.exposeFunction("realFinger", (op, id, x, y) =>
    op === "up" ? touch.up(id) : touch[op](id, x, y),
  );
  await page.exposeFunction("saveShot", async (name) => {
    const path = join(out, `${name}.png`);
    await page.screenshot({ path, timeout: 300_000 });
    say(`picture ${path}`);
  });
  await page.addInitScript(prepare, true);
  await page.goto(url, { timeout: 300_000 });
  await page.locator(".ls-menu button, #fatal:not([hidden])").first().waitFor({ timeout: 900_000 });
  await page.locator("#loading").waitFor({ state: "detached", timeout: 900_000 });
  say("title");
}

/** A tap of a real finger on what `selector` finds. */
async function tap(selector, text) {
  let target = page.locator(selector);
  if (text) target = target.filter({ hasText: text });
  target = target.first();
  await target.waitFor({ timeout: 120_000 });
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  await touch.down(9, box.x + box.width / 2, box.y + box.height / 2);
  await touch.up(9);
}

const chapter = (call, ...args) =>
  page.evaluate(([c, a]) => window.chapter()[c](...a), [call, args]);
const hidden = () => page.locator(".ls-menu").waitFor({ state: "hidden", timeout: 120_000 });

async function play(part, how = {}) {
  const report = await chapter("play", part, { seed: 1, once: -1, real: false, ...how });
  for (const p of report.problems) problems.add(p);
  return report;
}

/** Where she is and what she has, as the sim tells it. */
const state = () =>
  page.evaluate(() => {
    const x = window.play.exports;
    const [, , , floats, words] = new Uint32Array(x.memory.buffer, x.layout(), 7);
    const all = new Uint32Array(x.memory.buffer, x.words(), words);
    return {
      pos: [...new Float32Array(x.memory.buffer, x.floats(), floats).slice(0, 3)],
      flags: all.slice(-16).join(),
      hour: all[1],
    };
  });

const at = (s) => `${s.pos.map((v) => v.toFixed(1)).join(", ")}, hour ${s.hour}`;

/** What is saved now, by way of pause and the title. */
async function keep() {
  await tap(".pad-tap.pause");
  // A frame with the menu up lets the pad go of whatever it held, as on a screen that draws.
  await chapter("frames", 2);
  await tap(".ls-menu button", "Quit to title");
  const saved = await page.evaluate(() => ({ ...localStorage }));
  await tap(".ls-menu button", "Continue");
  await hidden();
  await chapter("frames", 10);
  return saved;
}
/** Back to what was saved then: title, the storage of then, Continue. */
async function back(saved) {
  await tap(".pad-tap.pause");
  // A frame with the menu up lets the pad go of whatever it held, as on a screen that draws.
  await chapter("frames", 2);
  await tap(".ls-menu button", "Quit to title");
  await page.evaluate((all) => Object.assign(localStorage, all), saved);
  await tap(".ls-menu button", "Continue");
  await hidden();
  await chapter("frames", 10);
}

/**
 * `part` several times from the same save, then once more that stays. Returns the fights against `kind`. `real`: the one
 * that stays is played with the browser's own touches.
 */
async function tries(part, kind, saved, real) {
  const fights = [];
  for (let n = TRIES; n >= 1; n--) {
    await back(saved);
    const report = await play(part, { seed: n, once: n > 1 ? kind : -1, real: real && n === 1 });
    const fight = report.fights.find((f) => f.foe === (kind === BELL ? "bell" : "mower"));
    if (!fight) throw new Error(`${part}: no fight`);
    say(
      `${part} try ${n}${real && n === 1 ? " (real touches)" : ""}: ${fight.won ? "won" : "LOST"}, ` +
        `${fight.embers} embers left, ${fight.seconds} s`,
    );
    fights.push(fight);
  }
  return fights;
}

/** Pinch, drag and a pin, with real fingers. */
async function map() {
  await tap(".pad-tap.map");
  await chapter("frames", 60);
  const canvas = page.locator(".ls-map canvas");
  const picture = () => canvas.evaluate((c) => c.toDataURL());
  const box = await canvas.boundingBox();
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  const whole = await picture();
  await touch.down(1, x - 30, y);
  await touch.down(2, x + 30, y);
  for (let i = 1; i <= 8; i++) {
    await touch.move(1, x - 30 - i * 8, y);
    await touch.move(2, x + 30 + i * 8, y);
  }
  await touch.up(2);
  await touch.up(1);
  const zoomed = await picture();
  if (zoomed === whole) errors.push("map: a pinch changes nothing");
  await touch.down(1, x, y);
  for (let i = 1; i <= 8; i++) await touch.move(1, x + i * 8, y + i * 6);
  await touch.up(1);
  if ((await picture()) === zoomed) errors.push("map: a drag changes nothing");
  await tap(".ls-map canvas");
  const pins = await page.evaluate(() => localStorage.getItem("longshadow.pins.0"));
  if (!pins || pins === "[]") errors.push("map: no pin after a tap");
  await chapter("frames", 60);
  await chapter("shot", "map");
  await tap(".ls-map button", "Close");
  await chapter("frames", 10);
}

try {
  await open(await phonePage(browser));
  await tap(".ls-menu button", "New game");
  await tap(".ls-menu button");
  await hidden();
  await page.addScriptTag({ content: code });
  await play("opening");
  say("Bram, the wheel and the tools");
  // Every try begins at home with the tools.
  const home = await keep();
  const mower = await tries("mower", MOWER, home, true);
  const dipper = await tries("nine", BELL, home, false);
  await play("hours");
  say("the first bell and the hour");
  await map();
  say("map");

  await tap(".pad-tap.pause");
  await chapter("shot", "pause");
  await tap(".ls-menu button", "Resume");
  await chapter("frames", 60);
  const report = await play("hours");
  const before = await state();
  // Dropped as iOS drops a page: the process ends, and no event tells the game.
  const context = page.context();
  const cdp = await context.newCDPSession(page);
  cdp.send("Page.crash").catch(() => {});
  await new Promise((done) => setTimeout(done, 2000));
  await open(await context.newPage());
  await tap(".ls-menu button", "Continue");
  await hidden();
  await page.waitForTimeout(1000);
  const after = await state();
  const far = Math.hypot(...before.pos.map((v, i) => v - after.pos[i]));
  say(`dropped at ${at(before)}; Continue at ${at(after)}, ${far.toFixed(0)} m away`);
  if (before.flags !== after.flags || before.hour !== after.hour)
    errors.push("dropped page: the flags or the hour differ");

  for (const [name, fights] of [
    ["first warden", mower],
    ["Dipper", dipper],
  ])
    say(
      `${name}: won ${fights.filter((f) => f.won).length} of ${fights.length}, embers left ` +
        fights.map((f) => f.embers).join(" "),
    );
  say(`presses ${JSON.stringify(report.pressed)}, ${(report.ticks / 3600).toFixed(1)} virtual min`);
} catch (error) {
  errors.push(String(error));
  await page?.screenshot({ path: join(out, "failure.png"), timeout: 120_000 }).catch(() => {});
} finally {
  await browser.close();
  await server.close();
}
for (const p of problems) say(`problem: ${p}`);
say("end");
if (errors.length > 0) {
  console.error(errors.slice(0, 10).join("\n"));
  process.exit(1);
}
