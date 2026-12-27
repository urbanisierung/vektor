// The built game in headless Chromium: the menu, a whole race, the result, the link to its ghost, and a race against it. Exits 1 on
// a failed check or any console error.
//   pnpm --filter @vektor/greenwave-wasm build && pnpm --filter @vektor/greenwave build
//   pnpm --filter @vektor/greenwave play [out/]            the computer drives the player's car, the clock runs six times faster
//   pnpm --filter @vektor/greenwave play [out/] fingers    two thumbs on the emulated phone drive the first `METERS` (default 1500)
// Nothing is drawn. With `out/`, pictures of the display. Needs Playwright, like shot.mjs.
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { preview } from "vite-plus";
import { fingers, phonePage, viewportOf } from "../../../packages/shell/phone.mjs";
import { placeAt, readCourse } from "../src/course/course.ts";

const args = process.argv.slice(2);
const touch = args.includes("fingers");
const folder = args.find((a) => a !== "fingers");
const out = folder && resolve(process.env.INIT_CWD ?? ".", folder);
if (out) mkdirSync(out, { recursive: true });
/** `CITY=paris`. */
const city = process.env.CITY ?? "new-york";
const course = readCourse(
  JSON.parse(readFileSync(new URL(`../data/${city}.json`, import.meta.url), "utf8")),
);
/** Bytes until the menu can be used. */
const BUDGET = 15e6;
const { chromium } = createRequire(import.meta.url)("playwright");
const server = await preview({
  root: fileURLToPath(new URL("..", import.meta.url)),
  preview: { port: 0 },
});
const url = server.resolvedUrls.local[0];

/** Runs before the page: a clock that can run faster, and a look at the sim. */
function prepare() {
  const race = (window.race = { speed: 1 });
  const frame = requestAnimationFrame.bind(window);
  let clock = performance.now();
  let last = clock;
  window.requestAnimationFrame = (then) =>
    frame((now) => {
      if (race.wait) return race.wait.push(then);
      clock += Math.min(100, Math.max(0, now - last) * race.speed);
      last = now;
      then(clock);
    });
  performance.now = () => clock;
  const stream = WebAssembly.instantiateStreaming;
  WebAssembly.instantiateStreaming = async (...given) => {
    const made = await stream(...given);
    if (made.instance.exports.command) race.sim = made.instance.exports;
    return made;
  };
}
const browser = await chromium.launch({
  // This exact set: see packages/shell/shot.mjs.
  args: [
    "--enable-unsafe-webgpu",
    "--enable-features=Vulkan",
    "--use-vulkan=swiftshader",
    "--use-angle=swiftshader",
  ],
});
const errors = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) errors.push(what);
};
/** `Car`, `Own` and `Word` of packages/greenwave-wasm. */
const read = (page) =>
  page.evaluate(() => {
    const { sim } = window.race;
    const f = new Float32Array(sim.memory.buffer, sim.floats(), 280);
    const w = new Uint32Array(sim.memory.buffer, sim.words(), 24);
    return {
      x: f[0],
      z: f[2],
      v: Math.hypot(f[7], f[9]),
      nose: Math.atan2(-2 * (f[3] * f[5] + f[6] * f[4]), -(1 - 2 * (f[3] ** 2 + f[4] ** 2))),
      s: f[26],
      store: f[12],
      time: f[264],
      phase: w[0],
      greens: w[6],
      place: w[17] & 15,
    };
  });
const mb = (bytes) => (bytes / 1e6).toFixed(1);
const middle = async (page, selector) => {
  const b = await page.locator(selector).boundingBox();
  return [b.x + b.width / 2, b.y + b.height / 2];
};

async function open(query = "") {
  const page = await phonePage(browser, { dry: true, dpr: touch ? 2 : 1 });
  page.setDefaultTimeout(60_000);
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.addInitScript(prepare);
  const sizes = [];
  page.on("requestfinished", (request) =>
    sizes.push(
      request.sizes().then(
        (s) => s.responseBodySize,
        () => 0,
      ),
    ),
  );
  await page.goto(`${url}?city=${city}${query.replace("?", "&")}`);
  await page.locator("#loading").waitFor({ state: "detached", timeout: 120_000 });
  const loaded = (await Promise.all(sizes)).reduce((a, b) => a + b, 0);
  return { page, loaded };
}
const picture = async (page, name) => {
  if (!out) return;
  // Nothing is drawn: a plain colour stands for the street. The game waits, or the picture never gets its turn.
  const style = await page.addStyleTag({
    content: "#view { display: none } html, body { background: #2b3440 !important }",
  });
  await page.evaluate(() => (window.race.wait = []));
  await page.screenshot({ path: join(out, `${name}.png`) });
  await page.evaluate(() => {
    const { wait } = window.race;
    window.race.wait = undefined;
    for (const then of wait) requestAnimationFrame(then);
  });
  await style.evaluate((e) => e.remove());
};
const memory = async (page, when) => {
  const [now, peak] = await page.evaluate(() => [window["__phone"].bytes, window["__phone"].peak]);
  check(peak < 262e6, `memory of the graphics card ${when}: ${mb(now)} MB, at most ${mb(peak)}`);
};
const until = async (page, seconds, done) => {
  for (const end = Date.now() + seconds * 1000; Date.now() < end;) {
    const s = await read(page);
    if (done(s)) return s;
    await page.waitForTimeout(200);
  }
  return null;
};
const between = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

async function byFingers(page) {
  await page.locator(".gw-panel button.main").tap();
  const hand = await fingers(page);
  const size = viewportOf("iphone-18-pro");
  const left = [size.width * 0.18, size.height * 0.7];
  const boost = await middle(page, ".pad-hold.boost");
  const brake = await middle(page, ".pad-hold.brake");
  await hand.down(1, ...left);
  const goal = Number(process.env.METERS ?? 1500);
  const spot = [0, 0, 0, 0];
  let [held, seen, fastest] = [null, null, 0];
  for (const end = Date.now() + 150_000; Date.now() < end;) {
    const s = await read(page);
    if (s.s > goal) {
      seen = s;
      break;
    }
    fastest = Math.max(fastest, s.v);
    // Towards the middle a moment ahead, slower where the way bends within the next two seconds.
    placeAt(course, s.s + 8 + s.v * 0.7, spot);
    const off = between(Math.atan2(spot[0] - s.x, spot[2] - s.z) - s.nose);
    const way = spot[3];
    placeAt(course, s.s + 14 + s.v * 2.2, spot);
    const bend = Math.abs(between(spot[3] - way));
    // To the right the angle grows smaller. The hands' own curve is turned round.
    const steer = Math.max(-1, Math.min(1, -off * 2.2));
    await hand.move(1, left[0] + Math.sign(steer) * Math.abs(steer) ** (1 / 1.5) * 50, left[1]);
    const want =
      bend > 0.5 && s.v > 17 ? brake : bend < 0.15 && s.store > 0.3 && s.v > 20 ? boost : null;
    if (want !== held) {
      if (held) await hand.up(2);
      if (want) await hand.down(2, ...want);
      held = want;
    }
    await page.waitForTimeout(30);
  }
  await picture(page, "race");
  const how = seen
    ? ` in ${seen.time.toFixed(1)} s, ${seen.greens} greens, place ${seen.place + 1}`
    : "";
  check(seen !== null, `two thumbs drive ${goal} m${how}, up to ${Math.round(fastest * 3.6)} km/h`);
  await hand.up(1);
  if (held) await hand.up(2);
  await memory(page, "in the race");
  await page.locator(".pad-tap.pause").tap();
  await page.locator(".gw-panel.pause").waitFor();
  await picture(page, "pause");
  await page.getByRole("button", { name: "Go on" }).tap();
  await page.locator(".gw-panel").waitFor({ state: "hidden" });
  check(true, "pause, and on");
}

const faster = () => (window.race.speed = 6);

async function wholeRace(page) {
  await page.evaluate(faster);
  await page.keyboard.press("Enter");
  check(!!(await until(page, 30, (s) => s.phase === 1 && s.s > 300)), "the race runs");
  await picture(page, "race");
  check(!!(await until(page, 90, (s) => s.s > 5000)), "half of the way");
  await memory(page, "half way");
  await page.locator(".gw-panel.result").waitFor({ timeout: 150_000 });
  await page.evaluate(() => (window.race.speed = 1));
  const end = await read(page);
  check(
    end.time > 150 && end.time < 260,
    `over the line after ${end.time.toFixed(1)} s, ${end.greens} greens, place ${end.place + 1}`,
  );
  await memory(page, "at the end");
  // The link, as the button makes it.
  const link = await page.evaluate(
    () =>
      new Promise((done) => {
        const take = (d) => {
          done(typeof d === "string" ? d : d.url);
          return Promise.resolve();
        };
        Object.defineProperty(navigator, "share", { value: take, configurable: true });
        Object.defineProperty(navigator, "clipboard", {
          value: { writeText: take },
          configurable: true,
        });
        [...document.querySelectorAll(".gw-panel button")]
          .find((b) => b.textContent.startsWith("Copy"))
          .click();
      }),
  );
  check(link.includes("#ghost=") && link.length < 5000, `a link of ${link.length} characters`);
  await page.context().close();

  const { page: second } = await open(link.slice(link.indexOf("#")));
  const words = await second.locator(".gw-ghost").innerText();
  check(words.startsWith("You race the ghost of"), words);
  await second.evaluate(faster);
  await second.keyboard.press("Enter");
  const shown = await until(second, 30, (s) => s.phase === 1 && s.time > 3);
  await second.waitForTimeout(400);
  const behind = await second.locator("[data-ghost]").innerText();
  check(!!shown && /[+-]\d/.test(behind), `the display says: ${behind}`);
  await picture(second, "ghost");
  await second.context().close();
  if (!out) return;
  // After minutes without a drawn frame the browser gives no picture any more: the result of a short race.
  const { page: short } = await open("?auto&s=9100");
  await short.keyboard.press("Enter");
  await short.locator(".gw-panel.result").waitFor();
  await picture(short, "result");
  await short.context().close();
}

try {
  const { page, loaded } = await open(touch ? "" : "?auto");
  check(loaded > 0 && loaded < BUDGET, `menu after ${mb(loaded)} MB`);
  await picture(page, "menu");
  await (touch ? byFingers(page) : wholeRace(page));
} catch (e) {
  errors.push(String(e));
} finally {
  await browser.close();
  await server.close();
}
if (errors.length > 0) {
  console.error(errors.slice(0, 10).join("\n"));
  process.exit(1);
}
