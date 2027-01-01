// A flight by fingers only on the emulated phone: start on a slow net, the Heron onto the water and off again,
// the Statue of Liberty, the Wasp onto the heliport, pause, away and tilt. Exits 1 on a failed check or console error.
//   pnpm --filter @vektor/hudson-wasm build && pnpm --filter @vektor/hudson build
//   pnpm --filter @vektor/hudson touch [out/]     with `out/`, pictures there
// Nothing is drawn and the clock runs up to four times faster. The sim is only read; every input is a finger.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { preview } from "vite-plus";
import { fingers, phonePage, viewportOf } from "../../../packages/shell/phone.mjs";

const PHONE = "iphone-18-pro";
/** Megabytes until the flight begins. */
const BUDGET = 15;
/** Fingers: left thumb or lever, right thumb, one that taps. */
const [LEFT, RIGHT, TAP] = [1, 2, 3];

const out = process.argv[2] && resolve(process.env.INIT_CWD ?? ".", process.argv[2]);
if (out) mkdirSync(out, { recursive: true });
const { chromium } = createRequire(import.meta.url)("playwright");
const server = await preview({
  root: fileURLToPath(new URL("..", import.meta.url)),
  preview: { port: 0 },
});

/** A button of the menu by its words. */
const button = (text) => `.hd-menu button:text-is("${text}")`;
const clamp = (v, m = 1) => Math.max(-m, Math.min(m, v));
/** What the stick takes of a deflection is `curve` in touch.ts, turned round here. */
const travel = (wish) =>
  wish ? Math.sign(wish) * (0.08 + 0.92 * Math.min(1, Math.abs(wish)) ** (1 / 1.5)) * 52 : 0;
const turnTo = (s, x, z) => {
  const off = Math.atan2(x - s.x, s.z - z) - s.heading;
  return Math.atan2(Math.sin(off), Math.cos(off));
};
const brief = (s) =>
  s
    ? `${Math.round(s.v)} m/s, ${Math.round(s.height)} m up, flags ${s.flags}`
    : "not in time or flight over";
/** Metres to the target. */
const off = (s) => Math.hypot(s.target[0] - s.x, s.target[2] - s.z);

/** Runs before the page: a clock that can run faster, iOS's question for tilt, a look at the sim. */
function prepare() {
  const fly = (window.fly = { speed: 1 });
  const frame = requestAnimationFrame.bind(window);
  let clock = performance.now();
  let last = clock;
  window.requestAnimationFrame = (then) =>
    frame((now) => {
      clock += Math.min(100, Math.max(0, now - last) * fly.speed);
      last = now;
      then(clock);
    });
  performance.now = () => clock;

  DeviceOrientationEvent.requestPermission = () => Promise.resolve("granted");

  const stream = WebAssembly.instantiateStreaming;
  WebAssembly.instantiateStreaming = async (...args) => {
    const made = await stream(...args);
    const x = made.instance.exports;
    if (x.command) fly.sim = x;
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
/** Seconds until a leg of the flight counts as failed; generous, because a busy machine flies slowly. */
const PATIENCE = 120;
const began = Date.now();
const mb = (bytes) => (bytes / 1e6).toFixed(1);
let page;
try {
  page = await phonePage(browser, { phone: PHONE, dpr: 2, dry: true });
  page.setDefaultTimeout(30_000);
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.addInitScript(prepare);
  const hand = await fingers(page);
  const size = viewportOf(PHONE);

  const picture = async (name) => {
    if (!out) return;
    // Nothing is drawn: a plain blue stands for the sky, so that the controls' contrast shows.
    const style = await page.addStyleTag({
      content: "#view { opacity: 0 } html, body { background: #4a78a8 !important }",
    });
    await page.screenshot({ path: join(out, `${name}.png`) });
    await style.evaluate((e) => e.remove());
  };

  // 1. The start, on a mobile net. Workers' requests are not the page's, so Playwright counts them.
  const net = await page.context().newCDPSession(page);
  await net.send("Network.enable");
  await net.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 60,
    downloadThroughput: 20e6 / 8,
    uploadThroughput: 5e6 / 8,
  });
  let ofPage = 0;
  net.on("Network.loadingFinished", (e) => (ofPage += e.encodedDataLength));
  const sizes = [];
  const count = (request) =>
    sizes.push(
      request.sizes().then(
        (s) => s.responseBodySize + s.responseHeadersSize,
        () => 0,
      ),
    );
  page.on("requestfinished", count);
  const from = Date.now();
  await page.goto(server.resolvedUrls.local[0]);
  await page.locator("#loading").waitFor({ state: "detached", timeout: 90_000 });
  const seconds = (Date.now() - from) / 1000;
  page.off("requestfinished", count);
  const all = (await Promise.all(sizes)).reduce((a, b) => a + b, 0);
  const loaded = Math.max(all, ofPage);
  check(
    loaded > 0 && loaded <= BUDGET * 1e6,
    `start: ${mb(loaded)} MB (${mb(ofPage)} of them the page's own) in ${seconds.toFixed(1)} s`,
  );
  await net.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: -1,
  });

  const speed = (n) => page.evaluate((v) => (window.fly.speed = v), n);
  const read = () =>
    page.evaluate(() => {
      const { sim } = window.fly;
      const f = new Float32Array(sim.memory.buffer, sim.floats(), 80);
      const w = new Uint32Array(sim.memory.buffer, sim.words(), 16);
      return {
        x: f[0],
        y: f[1],
        z: f[2],
        v: Math.hypot(f[7], f[8], f[9]),
        climb: f[8],
        bank: f[17],
        heading: f[18],
        height: f[19],
        target: [f[64], f[65], f[66]],
        ended: w[0],
        tick: w[3],
        aircraft: w[4],
        flags: w[5],
        state: w[8],
      };
    });

  /** Where the middle of what `selector` names is, if a finger there would meet it. */
  const spot = async (selector) => {
    const target = page.locator(selector).first();
    await target.waitFor({ state: "visible" });
    return target.evaluate((e) => {
      const r = e.getBoundingClientRect();
      const [x, y] = [r.x + r.width / 2, r.y + r.height / 2];
      return { x, y, met: e.contains(document.elementFromPoint(x, y)) };
    });
  };
  const touchDown = async (x, y) => {
    await hand.down(TAP, x, y);
    await page.waitForTimeout(40);
    await hand.up(TAP);
    await page.waitForTimeout(120);
  };
  /** A tap; in the menu the finger first scrolls until the thing is there. */
  const tap = async (selector) => {
    let at = await spot(selector);
    for (let i = 0; !at.met && i < 12; i++) {
      const box = await page.locator(".hd-menu section").boundingBox();
      const x = box.x + box.width - 8;
      const way = at.y > box.y + box.height / 2 ? -1 : 1;
      const middle = box.y + box.height / 2;
      await hand.down(TAP, x, middle - way * 60);
      for (let k = -2; k <= 3; k++) await hand.move(TAP, x, middle + way * k * 20);
      await page.waitForTimeout(150);
      await hand.up(TAP);
      await page.waitForTimeout(250);
      at = await spot(selector);
    }
    if (!at.met) throw new Error(`${selector} is not under the finger`);
    await touchDown(at.x, at.y);
  };

  // 2. The offer, and the Heron.
  await page.locator(".offer:not([hidden])").waitFor();
  await picture("start");
  await tap(".by-thumb");
  check(await page.locator(".offer").isHidden(), "tilt offer: the thumb chosen");
  await tap(".touchpad .menu");
  await tap('.hd-menu .hd-ticket[aria-label="Aircraft"]');
  await picture("menu");
  await tap('.hd-menu [aria-label="Heron, seaplane"]');
  await page.waitForFunction(() => document.querySelector('.hd-menu[aria-label="Menu"]').hidden);
  await page.waitForTimeout(300);
  check((await read()).aircraft === 1, "menu: the Heron flies");

  // The thumbs.
  const right = { x: size.width * 0.72, y: size.height * 0.6, down: false };
  const steer = async (roll, pitch) => {
    if (!right.down) await hand.down(RIGHT, right.x, right.y);
    right.down = true;
    await hand.move(RIGHT, right.x + travel(roll), right.y + travel(pitch));
  };
  const lift = async () => {
    await hand.up(RIGHT);
    await hand.up(LEFT);
    right.down = false;
  };
  /** The left finger takes the lever in its middle and pushes it to full (1) or idle (0), and stays. */
  const lever = async (share) => {
    const track = await page.locator(".lever i").boundingBox();
    const x = track.x + track.width / 2;
    const y = track.y + track.height / 2;
    await hand.up(LEFT);
    await hand.down(LEFT, x, y);
    for (let k = 1; k <= 4; k++)
      await hand.move(LEFT, x, y + ((0.5 - share) * track.height * k) / 4);
  };
  /** Reads and moves the thumbs until `done`, at most `limit` seconds of the wall clock. */
  const flyUntil = async (limit, done, act) => {
    const end = Date.now() + limit * 1000;
    for (;;) {
      const s = await read();
      if (await done(s)) return s;
      if (Date.now() > end || s.ended) {
        console.log(`     gave up: ${JSON.stringify(s)}`);
        return null;
      }
      await act(s);
      await page.waitForTimeout(30);
    }
  };

  // Down to the water: throttle back, the nose a little down, gently near the water.
  await speed(4);
  await lever(0);
  await page.waitForTimeout(100);
  check((await page.locator(".lever output").innerText()) === "0%", "lever: idle in one stroke");
  const down = await flyUntil(
    PATIENCE,
    (s) => s.flags & 4 && s.v < 4,
    (s) =>
      steer(clamp(-s.bank), s.flags & 4 ? 0 : s.height > 60 ? -0.45 : s.height > 12 ? -0.2 : -0.05),
  );
  check(!!down, `Heron: down on the harbour and standing: ${brief(down)}`);
  await picture("water");
  // Full throttle, and pull once it planes.
  await lever(1);
  await page.waitForTimeout(100);
  check((await page.locator(".lever output").innerText()) === "100%", "lever: full in one stroke");
  const up = await flyUntil(
    PATIENCE,
    (s) => !(s.flags & 6) && s.height > 40,
    (s) => steer(clamp(-s.bank), s.v > 24 ? 0.4 : 0),
  );
  check(!!up, `Heron: off the water again: ${brief(up)}`);

  // 3. To the statue.
  // Still at full: the finger rests.
  const found = page.locator(".hd-card:not([hidden]) small", { hasText: "Found" });
  const statue = await flyUntil(
    PATIENCE,
    () => found.isVisible(),
    (s) => steer(clamp(turnTo(s, -6288, 4526) * 1.5, 0.7), clamp((160 - s.y) / 150, 0.4)),
  );
  const title = statue ? await page.locator(".hd-card h2").innerText() : "";
  check(title === "Statue of Liberty", `sight: ${title || "none"} found`);
  await picture("statue");
  await lift();

  // 5. Tilt: asked for in the settings, granted by a tap, then the phone is rolled.
  await speed(1);
  await tap(".touchpad .menu");
  await tap('.hd-menu [role=tab]:text-is("Settings")');
  await tap('.hd-menu label:has-text("Tilt the phone to steer") input');
  await tap(button("Fly on"));
  await tap(".touchpad .ask");
  const held = (roll) =>
    page.evaluate((deg) => {
      // Held sideways, leaning back; `roll` lowers the right end.
      const turned = screen.orientation.angle === 90;
      const init = turned ? { beta: deg, gamma: -45 } : { beta: 45, gamma: deg };
      dispatchEvent(new DeviceOrientationEvent("deviceorientation", { alpha: 0, ...init }));
    }, roll);
  await speed(2);
  await held(0);
  await page.waitForTimeout(500);
  const level = (await read()).bank;
  let bank = level;
  for (let i = 0; i < 30 && bank - level <= 0.12; i++) {
    await held(20);
    await page.waitForTimeout(100);
    bank = (await read()).bank;
  }
  check(bank - level > 0.12, `tilt: bank ${level.toFixed(2)} to ${bank.toFixed(2)} rad`);
  await picture("tilt");
  await held(0);
  await speed(1);
  await tap(".touchpad .menu");
  await tap('.hd-menu [role=tab]:text-is("Settings")');
  await tap('.hd-menu label:has-text("Tilt the phone to steer") input');
  await tap(button("Fly on"));

  // 4. The Wasp onto the heliport: the task brings it there.
  await tap(".touchpad .menu");
  await tap('.hd-menu [role=tab]:text-is("Tasks")');
  // The eighth of TASKS: the heliport.
  await tap('.hd-menu [aria-label^="Start "] >> nth=7');
  await page.waitForTimeout(500);
  const task = await read();
  check(task.aircraft === 2 && task.state === 1, "Wasp: the heliport task runs");
  await speed(4);
  // Left thumb: sideways the pedals, up and down the lever from where it stood.
  const left = { x: size.width * 0.24, y: size.height * 0.45 };
  await hand.down(LEFT, left.x, left.y);
  const stood = Number.parseInt(await page.locator(".lever output").innerText(), 10) / 100;
  const power = (rudder, share) => {
    const by = share - stood;
    return hand.move(
      LEFT,
      left.x + travel(rudder),
      left.y - (by < 0 ? -1 : 1) * (8.5 + Math.abs(by) * 160),
    );
  };
  let slowed = false;
  const landed = await flyUntil(
    PATIENCE,
    (s) => s.flags & 2 && s.v < 1,
    async (s) => {
      const d = off(s);
      if (d < 120 && !slowed) {
        slowed = true;
        await speed(2);
      }
      const [dx, dz] = [s.target[0] - s.x, s.target[2] - s.z];
      const [sin, cos] = [Math.sin(s.heading), Math.cos(s.heading)];
      const ahead = dx * sin - dz * cos;
      const aside = dx * cos + dz * sin;
      const turn = d > 25 ? turnTo(s, s.target[0], s.target[2]) : 0;
      const fast = Math.abs(turn) > 0.6 ? 0 : clamp(ahead * 0.12, 30);
      const pitch = -fast / (fast > 0 ? 54 : 14);
      const roll = d > 25 ? 0 : clamp((aside * 0.15) / 11, 0.5);
      const over = s.target[1] + (d > 80 ? 45 : d > 8 ? 15 : -10);
      await power(clamp(turn * 1.2, 0.8), 0.5 + clamp((over - s.y) * 0.1, 3) / 12);
      await steer(roll, clamp(pitch, 0.7));
      if (s.flags & 2) await power(0, 0.2);
    },
  );
  check(
    !!landed && off(landed) < 30,
    `Wasp: set down on the heliport: ${brief(landed)}, ${landed ? Math.round(off(landed)) : "?"} m off`,
  );
  await picture("heliport");
  await lift();
  await speed(1);

  // 5. Pause, "Fly on", and away.
  await tap(".touchpad .menu");
  // The next frame opens it, and that one still flies.
  await page.locator('.hd-menu[aria-label="Menu"]').waitFor();
  const still = (await read()).tick;
  await page.waitForTimeout(500);
  check((await read()).tick === still, "Menu: the flight rests");
  await tap(button("Fly on"));
  await page.waitForTimeout(500);
  check((await read()).tick > still, "Fly on: it goes on");
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForTimeout(200);
  const away = (await read()).tick;
  await page.waitForTimeout(500);
  check(
    (await read()).tick === away && (await page.locator('.hd-menu[aria-label="Menu"]').isVisible()),
    "hidden tab: paused, the menu is there",
  );
  // oxlint-disable-next-line eslint/no-underscore-dangle
  const peak = await page.evaluate(() => Math.round(window.__phone.peak / 1e6));
  check(peak < 300, `graphics memory: at most ${peak} MB in the whole flight`);
} catch (error) {
  errors.push(String(error));
  if (out) await page?.screenshot({ path: join(out, "failed.png") }).catch(() => {});
} finally {
  await browser.close();
  await server.close();
}
console.log(`${Math.round((Date.now() - began) / 1000)} s`);
if (errors.length > 0) {
  console.error(errors.slice(0, 10).join("\n"));
  process.exit(1);
}
