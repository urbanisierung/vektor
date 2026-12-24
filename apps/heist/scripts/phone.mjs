// An emulated phone plays by touch alone: menu, settings, a round as a drone to its results and into the
// next one, then a turn as a guard.
//   pnpm --filter @vektor/heist build && pnpm --filter @vektor/heist play phone out/ [phone]
// Drawing is off except for pictures, as in play.mjs.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { fingers, phonePage } from "../../../packages/shell/phone.mjs";

const out = resolve(process.env.INIT_CWD ?? ".", process.argv[3] ?? "play");
const phone = process.argv[4] ?? "iphone-18-pro";
mkdirSync(out, { recursive: true });
const { preview } = await import("vite-plus");
const { chromium } = createRequire(import.meta.url)("playwright");
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failures.push(what);
};

/** Runs before the page: nothing is drawn while `window.drawing` is false. */
function prepare() {
  localStorage.setItem("heist.settings", JSON.stringify({ name: "Ada" }));
  window.drawing = false;
  window.drawn = 0;
  // While not drawing, the frame is not even recorded: command buffers that are never submitted pile up
  // in headless Chromium until, after some minutes, it loses the device.
  const nothing = new Proxy(function () {}, {
    get: (_, name) => (name === "then" ? undefined : nothing),
    apply: () => nothing,
  });
  const record = GPUDevice.prototype.createCommandEncoder;
  GPUDevice.prototype.createCommandEncoder = function (...args) {
    return window.drawing ? record.apply(this, args) : nothing;
  };
  // Nor is the canvas touched: an untouched one does not stall the compositor, which taps need.
  const current = GPUCanvasContext.prototype.getCurrentTexture;
  GPUCanvasContext.prototype.getCurrentTexture = function () {
    return window.drawing ? current.call(this) : nothing;
  };
  const submit = GPUQueue.prototype.submit;
  GPUQueue.prototype.submit = function (list) {
    // An empty submit while not drawing: else every frame's `writeBuffer` waits in the queue.
    if (!window.drawing) return submit.call(this, []);
    submit.call(this, list);
    window.queue = this;
    window.drawn++;
  };
  // `hold` stops the frames for a picture: software drawing would fall behind without end.
  const frame = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => {
    const next = (now) => {
      if (window.hold) return frame(next);
      if (window.drawing && window.drawn >= 6) {
        window.hold = true;
        window.drawing = false;
        window.done = window.queue.onSubmittedWorkDone();
        return frame(next);
      }
      f(now);
    };
    return frame(next);
  };
  const load = WebAssembly.instantiateStreaming;
  WebAssembly.instantiateStreaming = async (...args) => {
    const result = await load(...args);
    window.sim = result.instance.exports;
    return result;
  };
}

const server = await preview({
  root: fileURLToPath(new URL("..", import.meta.url)),
  preview: { port: 0 },
});
const browser = await chromium.launch({
  args: [
    "--enable-unsafe-webgpu",
    "--enable-features=Vulkan",
    "--use-vulkan=swiftshader",
    "--use-angle=swiftshader",
  ],
});
try {
  const page = await phonePage(browser, { phone });
  page.on("pageerror", (e) => failures.push(String(e)));
  page.on("console", (m) => m.type() === "error" && failures.push(m.text()));
  await page.addInitScript(prepare);
  await page.goto(`${server.resolvedUrls.local[0]}?offline`);
  const { width, height } = page.viewportSize();
  const touch = await fingers(page);
  const sleep = (ms) => page.waitForTimeout(ms);

  const state = () =>
    page.evaluate(() => {
      const { memory, floats, words, seat } = window.sim;
      const f = new Float32Array(memory.buffer, floats(), 120);
      const w = new Uint32Array(memory.buffer, words(), 20);
      const s = f.subarray(seat() * 20, seat() * 20 + 20);
      return {
        phase: w[0],
        role: s[0],
        alive: s[1],
        pos: [s[2], s[3], s[4]],
        yaw: s[12],
        cloaked: s[15],
        node: s[18],
      };
    });
  const until = async (done, seconds) => {
    for (let i = 0; i < seconds * 4; i++) {
      const now = await state();
      if (done(now)) return now;
      await sleep(250);
    }
    return null;
  };
  const middle = async (selector) => {
    const target = page.locator(selector).first();
    await target.waitFor({ timeout: 120_000 });
    await target.scrollIntoViewIfNeeded();
    const box = await target.boundingBox();
    return [box.x + box.width / 2, box.y + box.height / 2];
  };
  const tap = async (selector) => {
    const at = await middle(selector);
    await touch.down(9, ...at);
    await sleep(80);
    await touch.up(9);
    await sleep(250);
  };
  const visible = (selector) => page.locator(selector).first().isVisible();
  /** Buttons on screen that a thumb would miss, and words too small to read. */
  const fits = async (what) => {
    const bad = await page.evaluate(() => {
      const seen = { visibilityProperty: true };
      const small = [...document.querySelectorAll("#hud button")]
        .filter((e) => e.checkVisibility(seen))
        .map((e) => [e.textContent.trim(), e.getBoundingClientRect()])
        .filter(([, b]) => Math.min(b.width, b.height) < 43.5)
        .map(([name, b]) => `${name} ${Math.round(b.width)}x${Math.round(b.height)}`);
      const tiny = [...document.querySelectorAll("#hud *")]
        .filter(
          (e) =>
            e.checkVisibility(seen) &&
            [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()),
        )
        .filter((e) => !e.closest("svg") && parseFloat(getComputedStyle(e).fontSize) < 12)
        .map((e) => `"${e.textContent.trim().slice(0, 20)}"`);
      return [...small, ...tiny];
    });
    check(bad.length === 0, `${what}: buttons of 44px, text of 12px ${bad.join(", ")}`);
  };
  const picture = async (name) => {
    await page.evaluate(() => {
      window.drawn = 0;
      window.drawing = true;
    });
    await page.waitForFunction(() => window.hold, null, { timeout: 600_000, polling: 500 });
    await page.evaluate(() => window.done);
    await page.screenshot({ path: join(out, `${name}.png`), timeout: 600_000 });
    await page.evaluate(() => (window.hold = false));
  };

  const whole = !process.env.GUARD;
  if (whole) {
    // Menu and settings.
    await page.locator(".menu .play").waitFor({ timeout: 300_000 });
    await fits("title");
    await picture("title");
    await tap('.menu [data-go="settings"]');
    check(await visible(".padrows"), "settings have the rows for the controls");
    check(!(await visible(".bindings")), "no keys in the settings of a phone");
    check(await visible('[data-choice="tier"] [value="phone"]'), "the phone tier is offered");
    await fits("settings");
    await tap('[data-choice="padhand"] [value="left"]');
    await tap('[data-choice="padhand"] [value="right"]');
    await picture("settings");
    await tap('section[data-screen="settings"] .leave');
    await tap('.menu [data-go="how"]');
    await fits("how to play");
    await tap('section[data-screen="how"] .leave');

    // A round as a drone.
    await tap(".menu .play");
    check(await until((s) => s.phase === 2, 60), "the round runs");
    const start = await state();
    check(start.role === 1, "flying first");
    for (const b of [".climb", ".sink", ".special"])
      check(await visible(`.pad-hold${b}`), `button ${b}`);
    await fits("flying");
    const [sx, sy] = [110, height - 100];
    await touch.down(1, sx, sy);
    await touch.move(1, sx, sy - 70);
    await touch.down(2, width * 0.65, height * 0.45);
    for (let i = 1; i <= 8; i++) await touch.move(2, width * 0.65 - i * 12, height * 0.45);
    await touch.up(2);
    await touch.down(3, ...(await middle(".pad-hold.climb")));
    await sleep(1500);
    await touch.up(3);
    await touch.up(1);
    const flown = await state();
    const away = Math.hypot(...flown.pos.map((v, i) => v - start.pos[i]));
    check(away > 1, `flew ${away.toFixed(1)} m with the left thumb`);
    check(Math.abs(flown.yaw - start.yaw) > 0.2, "turned with the right thumb");
    check(flown.pos[1] > start.pos[1] + 0.2, "climbed with Up");
    if (flown.alive) {
      await tap(".pad-hold.special");
      check((await state()).cloaked > 0, "cloaked");
      check(!(await visible(".pad-hold.special")), "no Cloak button while it recharges");
    }
    await picture("drone");
    await tap(".pad-tap.map");
    check(await visible(".plan.full"), "the floor plan opens");
    await fits("floor plan");
    await picture("map");
    await tap(".plan .head button");
    check(!(await visible(".plan.full")), "and closes");
    await tap(".pad-tap.pause");
    check(await visible('section[data-screen="pause"]'), "Pause");
    await fits("pause");
    await tap(".menu .resume");
    check(!(await visible(".menu")), "Resume");
    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        get: () => "hidden",
      });
      document.dispatchEvent(new Event("visibilitychange"));
      delete document.visibilityState;
    });
    await sleep(500);
    check(await visible('section[data-screen="pause"]'), "leaving the tab pauses");
    await tap(".menu .resume");
    check(await until((s) => s.phase === 3, 300), "the round ends");
    await sleep(500);
    check(await visible(".results"), "results");
    await fits("results");
    // No picture here: headless Chromium does not finish one of the page at the end of a round.
    check(!(await visible("#fatal")), "the graphics device is still there");
    check(await until((s) => s.phase === 2, 60), "the next round runs");

    // As a guard: back to the title and choose that side.
    await tap(".pad-tap.pause");
    await tap(".menu .quit");
    check(await visible('section[data-screen="title"]'), "back at the title");
    const security = '[data-choice="side"] [value="security"]';
    await tap(security);
    check(
      (await page.locator(security).getAttribute("aria-pressed")) === "true",
      "security chosen",
    );
    await tap(".menu .play");
    check(!(await visible(".menu")), "into the next match");
  } else {
    await tap('[data-choice="side"] [value="security"]');
    await tap(".menu .play");
  }

  const onWatch = await until((s) => s.phase === 2 && s.role === 2, 60);
  const fatal = await page.locator("#fatal").textContent();
  check(onWatch, `a round as a guard ${onWatch ? "" : JSON.stringify(await state())} ${fatal}`);
  const guard = await state();
  check(guard.role === 2, "on watch");
  await sleep(500);
  check(await visible(".pad-hold.fire"), "button Fire");
  await fits("on watch");
  await touch.down(2, width * 0.6, height * 0.4);
  for (let i = 1; i <= 6; i++) await touch.move(2, width * 0.6 + i * 10, height * 0.4);
  await touch.up(2);
  await touch.down(3, ...(await middle(".pad-hold.fire")));
  await sleep(1500);
  await picture("guard");
  await touch.up(3);
  await tap(".pad-tap.next");
  check(await until((s) => s.node !== guard.node, 5), "Next takes another camera");
  await tap(".pad-tap.map");
  await picture("guard-map");
  await tap(".plan .head button");

  check(!(await visible("#fatal")), "no error on the page");
  console.log(
    await page.evaluate(() => {
      // What phone.mjs counts.
      const { bytes, peak, wasm, jsHeap } = window["__phone"];
      const [g, top, w, heap] = [bytes, peak, wasm, jsHeap].map((n) => Math.round(n / 1e6));
      return `memory MB: graphics ${g}, peak ${top}, wasm ${w}, heap ${heap}`;
    }),
  );
} finally {
  await browser.close();
  server.httpServer.close();
}
if (failures.length > 0) {
  console.error(failures.slice(0, 10).join("\n"));
  process.exitCode = 1;
}
