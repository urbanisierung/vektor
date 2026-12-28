// The cockpit and the flying school in the built game, headless: parts `hands` (the first lesson, by mouse and keys),
// `phone` (the same by fingers on the emulated phone, `UPRIGHT=1` turns it), `takeoff`, `landing`, `heron`, `wasp` (flown by the instructor, "Show me" at every step). About a minute or two each.
//   pnpm --filter @vektor/hudson build && node scripts/school.mjs out/ [part ...]
// PICTURES=0: none. Drawing is off but for the pictures, as in play.mjs.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { preview } from "vite-plus";
import { fingers, phonePage } from "../../../packages/shell/phone.mjs";

const [folder = "school", ...wanted] = process.argv.slice(2);
const out = resolve(process.env.INIT_CWD ?? ".", folder);
mkdirSync(out, { recursive: true });
const { chromium } = createRequire(import.meta.url)("playwright");
const server = await preview({
  root: fileURLToPath(new URL("..", import.meta.url)),
  preview: { port: 0 },
});
const url = server.resolvedUrls.local[0];
const [width, height] = (process.env.SIZE ?? "960x540").split("x").map(Number);

/** Draws and dispatches do nothing while `window.drawing` is false, after the surfaces have been painted. */
function muteGpu() {
  window.drawing = false;
  let loading = true;
  let first = true;
  const settle = (frames) =>
    frames > 0 ? requestAnimationFrame(() => settle(frames - 1)) : (loading = false);
  for (const [type, methods] of [
    [GPURenderPassEncoder, ["draw", "drawIndexed", "drawIndirect", "drawIndexedIndirect"]],
    [GPUComputePassEncoder, ["dispatchWorkgroups", "dispatchWorkgroupsIndirect"]],
  ])
    for (const name of methods) {
      const real = type.prototype[name];
      type.prototype[name] = function (...args) {
        if (first && name.startsWith("draw")) {
          first = false;
          settle(3);
        }
        if (window.drawing || loading) real.apply(this, args);
      };
    }
}

// This exact set: see packages/shell/shot.mjs.
const browser = await chromium.launch({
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

/** A clock that can run faster: `window.pace`. */
function prepare() {
  window.pace = 1;
  const frame = requestAnimationFrame.bind(window);
  let clock = performance.now();
  let last = clock;
  window.requestAnimationFrame = (then) =>
    frame((now) => {
      clock += Math.min(100, Math.max(0, now - last) * window.pace);
      last = now;
      then(clock);
    });
  performance.now = () => clock;
}

/** `dry`: nothing is ever drawn and it loads in seconds; that page is a phone with a keyboard. */
async function open(dry = false) {
  const began = Date.now();
  const page = dry
    ? await phonePage(browser, { dry })
    : await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(60_000);
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  // LIVE=1: everything is drawn, about a frame a second: right light, wrong pace.
  if (process.env.LIVE !== "1" && !dry) await page.addInitScript(muteGpu);
  await page.addInitScript(prepare);
  await page.goto(`${url}?tier=${process.env.TIER ?? "low"}&scale=${process.env.SCALE ?? 0.5}`);
  await page.locator("#loading").waitFor({ state: "detached", timeout: 600_000 });
  console.log(`     loaded after ${Math.round((Date.now() - began) / 1000)} s`);
  return school(page);
}

function school(page) {
  const card = page.locator(".sc-card");
  return {
    page,
    card,
    async picture(name) {
      if (process.env.PICTURES === "0") return;
      await page.evaluate(() => (window.drawing = true));
      await page.waitForTimeout(4000);
      await page.screenshot({ path: join(out, `${name}.png`), timeout: 600_000 });
      await page.evaluate(() => (window.drawing = false));
    },
    async learn(name) {
      await page.keyboard.press("Escape");
      await page.getByRole("tab", { name: "Learn" }).click();
      await page.locator(".hd-lesson", { hasText: name }).first().click();
      await card.waitFor();
    },
    /** "3 of 14" of the card. */
    step: async () => Number(/, (\d+) of/.exec(await card.locator("small").innerText())?.[1] ?? 0),
    async next(from, what) {
      const gone = await page
        .waitForFunction(
          (n) => !document.querySelector(".sc-card small").textContent.includes(`, ${n} of`),
          from,
          { timeout: 15_000 },
        )
        .then(
          () => true,
          () => false,
        );
      check(
        gone,
        `step ${from}: ${what}${gone ? "" : `; hint "${await card.locator(".sc-hint").textContent()}"`}`,
      );
    },
    async middle(ring) {
      const box = await page.locator(".cp-ring:not(.cp-focus):visible").nth(ring).boundingBox();
      return [box.x + box.width / 2, box.y + box.height / 2];
    },
  };
}

const PARTS = {
  async hands() {
    const s = await open();
    const { page } = s;
    const { mouse, keyboard } = page;
    await s.learn("1. Your cockpit");
    await page.waitForTimeout(1500);
    await s.picture("cockpit");
    for (let i = 1; i <= 4; i++) {
      await keyboard.press("Enter");
      await s.next(i, "read");
    }
    await mouse.click(...(await s.middle(0)));
    await s.next(5, "a dial is clicked");
    /** Takes the marked thing and drags it past these places, x and y from where it was. */
    let ring = 0;
    const drag = async (...ways) => {
      const [x, y] = await s.middle(ring);
      await mouse.move(x, y);
      await mouse.down();
      for (const [dx, dy] of ways) {
        await mouse.move(x + dx, y + dy, { steps: 5 });
        await page.waitForTimeout(250);
      }
      await mouse.up();
    };
    await drag([-80, 0], [80, 0]);
    await s.next(6, "the yoke is turned by the mouse");
    await drag([0, 80], [0, -80]);
    await s.next(7, "and pulled and pushed");
    for (const key of ["q", "e"]) {
      await keyboard.down(key);
      await page.waitForTimeout(600);
      await keyboard.up(key);
    }
    await s.next(8, "pedals by keys");
    await drag([0, 90]);
    await s.next(9, "flaps dragged down");
    await drag([0, -160]);
    await s.next(10, "flaps dragged up");
    await keyboard.press("Enter");
    await s.next(11, "the brake is read about");
    await mouse.click(...(await s.middle(0)));
    await s.next(12, "the key is turned");
    // The revs are marked, too, and come first.
    ring = 1;
    await drag([0, -70]);
    await s.next(13, "throttle dragged up");
    ring = 0;
    await drag([0, 160]);
    await s.next(14, "throttle dragged down");
    check((await s.card.innerText()).includes("done"), "the lesson is done");
    await s.picture("done");
    await page.getByRole("button", { name: "Fly on", exact: true }).click();
    check(await s.card.isHidden(), "the card is gone");
    await keyboard.press("n");
    await page.locator(".cp-badge:visible").first().waitFor();
    const rows = await page.locator(".cp-list li").count();
    const badges = await page.locator(".cp-badge:visible").count();
    check(rows >= 20 && badges === rows, `names: ${rows} rows, ${badges} numbers`);
    await page.locator(".cp-list button", { hasText: "Turn and slip" }).click();
    await s.picture("names");
    await keyboard.press("n");
    await page.reload();
    await page.locator("#loading").waitFor({ state: "detached", timeout: 600_000 });
    await keyboard.press("Escape");
    await page.getByRole("tab", { name: "Learn" }).click();
    await page.waitForTimeout(200);
    const text = await page.locator(".hd-lesson").first().innerText();
    check(text.includes("Done"), "the lesson is remembered");
    await s.picture("menu");
    await page.close();
  },
  async phone() {
    const landscape = process.env.UPRIGHT !== "1";
    const page = await phonePage(browser, { landscape, dpr: 2, dry: true });
    page.setDefaultTimeout(30_000);
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.addInitScript(prepare);
    await page.goto(url);
    if (!landscape) await page.getByRole("button", { name: "Play upright anyway" }).tap();
    await page.locator("#loading").waitFor({ state: "detached", timeout: 90_000 });
    const hand = await fingers(page);
    const s = school(page);
    const size = page.viewportSize();
    const picture = async (name) => {
      if (process.env.PICTURES === "0") return;
      // Nothing is drawn: a plain blue stands for the sky.
      const style = await page.addStyleTag({
        content: "#view { opacity: 0 } html, body { background: #4a78a8 !important }",
      });
      await page.screenshot({ path: join(out, `phone-${landscape ? "" : "upright-"}${name}.png`) });
      await style.evaluate((e) => e.remove());
    };
    const touchAt = async (x, y) => {
      await hand.down(1, x, y);
      await page.waitForTimeout(60);
      await hand.up(1);
      await page.waitForTimeout(150);
    };
    const tap = async (locator) => {
      await locator.scrollIntoViewIfNeeded();
      const box = await locator.boundingBox();
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
      const met = await locator.evaluate(
        (e, [a, b]) => e.contains(document.elementFromPoint(a, b)),
        [x, y],
      );
      if (!met) check(false, `${await locator.innerText()} is under something else`);
      await touchAt(x, y);
    };
    const named = (name) => page.getByRole("button", { name, exact: true });
    if (await page.locator(".by-thumb").isVisible()) await tap(page.locator(".by-thumb"));
    await tap(page.locator(".touchpad .menu"));
    await tap(page.getByRole("tab", { name: "Learn" }));
    await picture("menu");
    await tap(page.locator(".hd-lesson", { hasText: "1. Your cockpit" }).first());
    await s.card.waitFor();
    await page.waitForTimeout(1500);
    await picture("cockpit");
    const box = await s.card.boundingBox();
    check(
      box.x >= 0 && box.y >= 0 && box.x + box.width <= size.width && box.height < size.height * 0.5,
      `the card takes ${Math.round(box.width)} by ${Math.round(box.height)} of ${size.width} by ${size.height}`,
    );
    for (let i = 1; i <= 4; i++) {
      await tap(named("Next"));
      await s.next(i, "read");
    }
    await touchAt(...(await s.middle(0)));
    await s.next(5, "a dial is tapped");
    /** A thumb comes down and goes to these places. */
    const thumb = async (x, ...ways) => {
      const y = size.height * 0.7;
      await hand.down(2, size.width * x, y);
      for (const [dx, dy] of ways) {
        await hand.move(2, size.width * x + dx, y + dy);
        await page.waitForTimeout(400);
      }
      await hand.up(2);
    };
    await thumb(0.75, [-60, 0], [60, 0]);
    await s.next(6, "the yoke by the right thumb");
    await thumb(0.75, [0, 60], [0, -60]);
    await s.next(7, "pulled and pushed");
    await thumb(0.3, [-60, 0], [60, 0]);
    await s.next(8, "pedals by the left thumb");
    for (const [i, name] of [
      [9, ".down-flaps"],
      [10, ".touchpad .up"],
    ]) {
      const b = await page.locator(name).boundingBox();
      await hand.down(3, b.x + 20, b.y + 20);
      await page.waitForTimeout(1800);
      await hand.up(3);
      await s.next(i, name);
    }
    await picture("brake");
    await tap(named("Next"));
    await s.next(11, "the brake is read about");
    await touchAt(...(await s.middle(0)));
    await s.next(12, "the key is tapped");
    const track = await page.locator(".lever i").boundingBox();
    const slide = async (share) => {
      const x = track.x + track.width / 2;
      await hand.down(1, x, track.y + track.height / 2);
      for (let k = 1; k <= 4; k++)
        await hand.move(1, x, track.y + track.height * (0.5 + ((0.5 - share) * k) / 4));
      await page.waitForTimeout(300);
      await hand.up(1);
    };
    await slide(0.95);
    await s.next(13, "the lever up");
    await slide(0);
    await s.next(14, "the lever down");
    check((await s.card.innerText()).includes("done"), "the lesson is done");
    await picture("done");
    await tap(page.locator(".touchpad .more"));
    await tap(page.locator(".touchpad .names"));
    await page.waitForTimeout(300);
    check((await page.locator(".cp-badge:visible").count()) > 15, "names: numbers on the elements");
    await picture("names");
    await tap(page.locator(".touchpad .more"));
    await tap(page.locator(".touchpad .names"));
    await tap(named("Next lesson"));
    await page.waitForTimeout(500);
    check((await s.card.innerText()).includes("Take-off, 1 of 6"), "on to the take-off");
    await touchAt(...(await s.middle(0)));
    await s.next(1, "the brake is tapped");
    await picture("takeoff");
    await tap(named("Show me"));
    await page.evaluate(() => (window.pace = 3));
    const flies = await page
      .waitForFunction(
        () => document.querySelector(".sc-card small").textContent.includes(", 3 of"),
        null,
        { timeout: 40_000 },
      )
      .then(
        () => true,
        () => false,
      );
    check(flies, "the instructor pushes the throttle");
    await page.context().close();
  },
  /** With LIVE=1, for pictures only: the first moments of some lessons. */
  async looks() {
    const s = await open();
    for (const name of (process.env.LOOK ?? "1. Your cockpit,6. Landing").split(",")) {
      await s.learn(name);
      await s.page.waitForTimeout(Number(process.env.WAIT ?? 25) * 1000);
      await s.picture(name.replace(/\W+/g, "-").toLowerCase());
    }
    await s.page.close();
  },
  takeoff: () => shown("2. Take-off", { 4: 5, 5: 25 }),
  landing: () => shown("6. Landing", { 2: 5, 4: 1 }),
  circuit: () => shown("7. Once around", { 6: 40, 9: 20 }),
  heron: () => shown("2. Onto the water", { 2: 8 }),
  wasp: () => shown("3. Landing on a spot", { 1: 6 }),
};

/** A lesson that the instructor flies; `pictures`: seconds into a step (by its number) at which one is taken. */
async function shown(name, pictures) {
  const s = await open(process.env.PICTURES === "0");
  await s.learn(name);
  await s.page.evaluate((v) => (window.pace = v), Number(process.env.PACE ?? 3));
  const until = Date.now() + 420_000;
  let at = 0;
  let since = 0;
  const short = name.replace(/\W+/g, "-").toLowerCase();
  const taken = new Set();
  while (Date.now() < until) {
    const text = await s.card.locator("small").innerText();
    if (text.includes("done")) break;
    const step = await s.step();
    if (step !== at) {
      console.log(`     ${text}`);
      [at, since] = [step, Date.now()];
      if (await s.page.getByRole("button", { name: "Show me" }).isVisible())
        await s.page.keyboard.press("t");
    }
    if (
      pictures[step] !== undefined &&
      !taken.has(step) &&
      Date.now() - since > pictures[step] * 1000
    ) {
      taken.add(step);
      await s.picture(`${short}-${step}`);
    }
    await s.page.waitForTimeout(100);
  }
  const text = await s.card.innerText();
  check(text.includes(": done"), `${name}: ${text.split("\n").join(" | ")}`);
  await s.picture(`${short}-done`);
  await s.page.close();
}

try {
  for (const part of wanted.length ? wanted : ["hands", "takeoff", "landing", "wasp"])
    await PARTS[part]();
} catch (e) {
  errors.push(String(e));
} finally {
  await browser.close();
  await server.close();
}
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
process.exit(0);
