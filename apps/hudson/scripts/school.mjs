// The cockpit and the flying school in the built game, headless. Parts:
//   first      the first flight, flown by keys; the offer at the start, the debrief, what is remembered
//   thumbs     the same by fingers on the emulated phone, on its side; `UPRIGHT=1` turns it
//   hands      the cockpit lesson, by mouse and keys       phone   the same by fingers
//   lessons    every lesson flown by the instructor, "Show me" at every step; `LESSONS="Turns,Landing"`
//   trainer    on final again and again, with a debrief    guide   "what do I do now?", and down by its words
//   cards      no card lies over the dials it speaks of, on three sizes of screen
//   looks      for pictures: some lessons after a while, `LOOK="Landing:3,Turns" WAIT=25`, drawn whole
//   pnpm --filter @vektor/hudson build && node scripts/school.mjs out/ [part ...]
// PICTURES=0: none. With them the land is painted, which takes software long: PATIENCE=6. Drawing is off but for the pictures, as in play.mjs. CITY=venice: elsewhere.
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
const CITY = process.env.CITY ?? "";
const url = server.resolvedUrls.local[0];
const [width, height] = (process.env.SIZE ?? "960x540").split("x").map(Number);

/** Draws and dispatches do nothing while `window.drawing` is false, after the surfaces have been painted. */
function muteGpu(paints) {
  window.drawing = false;
  // The land is painted once, page by page, as one comes near: without that it stays black. In software that takes long: for pictures only.
  for (const begin of ["beginRenderPass", "beginComputePass"]) {
    const real = GPUCommandEncoder.prototype[begin];
    GPUCommandEncoder.prototype[begin] = function (how) {
      const pass = real.call(this, how);
      pass.keeps = paints && /street/.test(how?.label ?? "");
      return pass;
    };
  }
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
        if (window.drawing || loading || this.keeps) real.apply(this, args);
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
  const stream = WebAssembly.instantiateStreaming;
  WebAssembly.instantiateStreaming = async (...args) => {
    const made = await stream(...args);
    if (made.instance.exports.command) window.sim = made.instance.exports;
    return made;
  };
}

/** What the sim says, and where that is seen from Teterboro's runway 19. */
const read = (page) =>
  page.evaluate(() => {
    const f = new Float32Array(window.sim.memory.buffer, window.sim.floats(), 80);
    const w = new Uint32Array(window.sim.memory.buffer, window.sim.words(), 16);
    const heading = Math.atan2(-7623 + 7504, -(-12068 + 14198));
    const [dx, dz] = [f[0] + 7504, f[2] + 14198];
    const by = f[18] - heading;
    const card = document.querySelector(".sc-card");
    return {
      along: dx * Math.sin(heading) - dz * Math.cos(heading),
      off: dx * Math.cos(heading) + dz * Math.sin(heading),
      turned: (Math.atan2(Math.sin(by), Math.cos(by)) * 180) / Math.PI,
      bank: (f[17] * 180) / Math.PI,
      up: f[19],
      carried: (w[5] & 6) !== 0,
      ended: w[0],
      step: Number(/, (\d+) of/.exec(card.querySelector("small").textContent)?.[1] ?? 0),
      done: card.classList.contains("done"),
      hint: card.querySelector(".sc-hint").textContent,
    };
  });
/** What a beginner's hands do in the first flight: -1, 0 or 1 across and along, and the lever. */
function beginner(s) {
  const wish = Math.max(-25, Math.min(25, -s.off * 0.25)) - s.turned;
  const across =
    Math.abs(wish) > 3 ? Math.sign(wish) * (Math.abs(s.bank) < 14 || s.bank * wish < 0) : 0;
  return {
    across: s.step === 1 ? -1 : s.step === 2 ? 1 : s.step === 8 || s.step === 9 ? across : 0,
    pull: s.step === 4 ? -1 : s.step === 5 ? 1 : 0,
    less: s.step === 7,
    brake: s.step === 10,
  };
}

/** `dry`: nothing is ever drawn and it loads in seconds; that page is a phone with a keyboard. */
async function open(dry = false) {
  const began = Date.now();
  const page = dry
    ? await phonePage(browser, { dry })
    : await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(60_000 * Number(process.env.PATIENCE ?? 1));
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  // LIVE=1: everything is drawn, about a frame a second: right light, wrong pace.
  if (process.env.LIVE !== "1" && !dry)
    await page.addInitScript(muteGpu, process.env.PICTURES !== "0");
  await page.addInitScript(prepare);
  await page.goto(
    `${url}?tier=${process.env.TIER ?? "low"}&scale=${process.env.SCALE ?? 0.5}${CITY ? `&city=${CITY}` : ""}`,
  );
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
    async menu() {
      await page.keyboard.press("Escape");
      await page.getByRole("tab", { name: "Learn" }).click();
    },
    async learn(name) {
      await this.menu();
      await page
        .locator(".lp-lesson", { has: page.locator("b", { hasText: new RegExp(`^${name}$`) }) })
        .first()
        .click();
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
  async first() {
    const s = await open(process.env.PICTURES === "0");
    const { page } = s;
    const { keyboard } = page;
    await s.card.waitFor({ timeout: 90_000 });
    check((await s.card.innerText()).includes("Three minutes"), "a newcomer is asked");
    await s.picture("offer");
    check(
      !(await page.getByRole("dialog", { name: "Menu" }).isVisible()),
      "and flies on meanwhile",
    );
    await keyboard.press("Enter");
    await page.evaluate((v) => (window.pace = v), Number(process.env.PACE ?? 2));
    const flown = await fly(
      page,
      async (h) => {
        const want = new Set();
        if (h.across) want.add(h.across < 0 ? "ArrowLeft" : "ArrowRight");
        if (h.pull) want.add(h.pull < 0 ? "ArrowUp" : "ArrowDown");
        if (h.less) want.add("Control");
        if (h.brake) want.add("Space");
        for (const key of ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Control", "Space"])
          await (want.has(key) ? keyboard.down(key) : keyboard.up(key));
      },
      s.picture,
    );
    check(flown, "the first flight by keys, to the ground");
    const text = await s.card.innerText();
    check(
      /of 100/.test(text) && (await page.locator(".sc-path").isVisible()),
      `its debrief: ${text.split("\n").join(" | ")}`,
    );
    await s.picture("first-done");
    await page.getByRole("button", { name: "Fly on", exact: true }).click();
    check(await s.card.isHidden(), "the card is gone");
    await s.menu();
    const lesson = page.locator(".lp-lesson").first();
    check((await lesson.innerText()).includes("✓"), "the lesson is remembered");
    await s.picture("menu");
    await page.close();
  },
  async thumbs() {
    const { page, hand, s, size, picture, tap, named } = await phone();
    await s.card.waitFor({ timeout: 60_000 });
    await picture("offer");
    await tap(named("Yes, let us fly"));
    await page.evaluate((v) => (window.pace = v), Number(process.env.PACE ?? 2));
    const [x, y] = [size.width * 0.75, size.height * 0.72];
    let steering = false;
    const flown = await fly(
      page,
      async (h) => {
        if (h.across || h.pull) {
          if (!steering) await hand.down(2, x, y);
          steering = true;
          await hand.move(2, x + h.across * 45, y + h.pull * 45);
        } else if (steering) {
          steering = false;
          await hand.up(2);
        }
        if (h.less) {
          const track = await page.locator(".lever i").boundingBox();
          await hand.down(1, track.x + track.width / 2, track.y + track.height * 0.3);
          await hand.move(1, track.x + track.width / 2, track.y + track.height * 0.7);
          await page.waitForTimeout(120);
          await hand.up(1);
        }
        if (h.brake) {
          const b = await page.locator(".touchpad .brakes").boundingBox();
          if (b) {
            await hand.down(3, b.x + 20, b.y + 20);
            await page.waitForTimeout(500);
            await hand.up(3);
          }
        }
      },
      picture,
    );
    check(flown, "the first flight by thumbs, to the ground");
    await picture("first-done");
    const box = await s.card.boundingBox();
    check(box.y + box.height < size.height * 0.95, "the debrief fits on the screen");
    await tap(named("Fly on"));
    await tap(page.locator(".touchpad .more"));
    await tap(page.locator(".touchpad .guide"));
    await s.card.waitFor();
    await picture("ask");
    check((await s.card.innerText()).includes("instructor"), "Ask: the instructor answers");
    await page.context().close();
  },
  async hands() {
    const s = await open();
    const { page } = s;
    const { mouse, keyboard } = page;
    await s.learn("Your cockpit");
    await page.waitForTimeout(1500);
    await s.picture("cockpit");
    await keyboard.press("Enter");
    await s.next(1, "read");
    await mouse.click(...(await s.middle(0)));
    await s.next(2, "a dial is clicked");
    await keyboard.press("Enter");
    await s.next(3, "read");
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
    await s.next(4, "the yoke is turned by the mouse");
    await drag([0, 80], [0, -80]);
    await s.next(5, "and pulled and pushed");
    for (const key of ["q", "e"]) {
      await keyboard.down(key);
      await page.waitForTimeout(600);
      await keyboard.up(key);
    }
    await s.next(6, "pedals by keys");
    await drag([0, 90]);
    await s.next(7, "flaps dragged down");
    await drag([0, -160]);
    await s.next(8, "flaps dragged up");
    await mouse.click(...(await s.middle(0)));
    if ((await s.step()) === 9) await mouse.click(...(await s.middle(1)));
    await s.next(9, "the key is turned");
    // The revs are marked, too, and come first.
    ring = 1;
    await drag([0, -70]);
    await s.next(10, "throttle dragged up");
    ring = 0;
    await drag([0, 160]);
    await s.next(11, "throttle dragged down");
    check((await s.card.innerText()).includes("done"), "the lesson is done");
    await page.getByRole("button", { name: "Fly on", exact: true }).click();
    await keyboard.press("n");
    await page.locator(".cp-badge:visible").first().waitFor();
    const rows = await page.locator(".cp-list li").count();
    const badges = await page.locator(".cp-badge:visible").count();
    check(rows >= 20 && badges === rows, `names: ${rows} rows, ${badges} numbers`);
    await s.picture("names");
    await page.close();
  },
  async phone() {
    const { page, hand, s, size, picture, tap, named, touchAt } = await phone();
    await tap(page.locator(".touchpad .menu"));
    await tap(page.getByRole("tab", { name: "Learn" }));
    await picture("menu");
    await tap(page.locator(".lp-lesson", { hasText: "Your cockpit" }).first());
    await s.card.waitFor();
    await page.waitForTimeout(1500);
    await picture("cockpit");
    const box = await s.card.boundingBox();
    check(
      box.x >= 0 && box.y >= 0 && box.x + box.width <= size.width && box.height < size.height * 0.5,
      `the card takes ${Math.round(box.width)} by ${Math.round(box.height)} of ${size.width} by ${size.height}`,
    );
    await tap(named("Next"));
    await s.next(1, "read");
    await touchAt(...(await s.middle(0)));
    await s.next(2, "a dial is tapped");
    await tap(named("Next"));
    await s.next(3, "read");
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
    await s.next(4, "the yoke by the right thumb");
    await thumb(0.75, [0, 60], [0, -60]);
    await s.next(5, "pulled and pushed");
    await thumb(0.3, [-60, 0], [60, 0]);
    await s.next(6, "pedals by the left thumb");
    for (const [i, name] of [
      [7, ".down-flaps"],
      [8, ".touchpad .up"],
    ]) {
      const b = await page.locator(name).boundingBox();
      await hand.down(3, b.x + 20, b.y + 20);
      await page.waitForTimeout(1800);
      await hand.up(3);
      await s.next(i, name);
    }
    await touchAt(...(await s.middle(0)));
    if ((await s.step()) === 9) await touchAt(...(await s.middle(1)));
    await s.next(9, "the key is tapped");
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
    await s.next(10, "the lever up");
    await slide(0);
    await s.next(11, "the lever down");
    check((await s.card.innerText()).includes("done"), "the lesson is done");
    await picture("done");
    await page.context().close();
  },
  async lessons() {
    const s = await open(true);
    await s.menu();
    const names = await s.page.locator(".lp-lesson b").allInnerTexts();
    await s.page.keyboard.press("Escape");
    const only = process.env.LESSONS?.split(",");
    // On a check flight nobody shows anything: those are flown in school.test.ts.
    for (const [i, name] of names.entries())
      if (name !== "Check flight" && (!only || only.includes(name)))
        await shown(s, name, names.indexOf(name) === i ? 0 : 1);
    await s.menu();
    await s.picture("licences");
    await s.page.close();
  },
  async trainer() {
    const s = await open(process.env.PICTURES === "0");
    const { page } = s;
    await s.menu();
    await page.locator(".lp-choice").nth(1).getByRole("button", { name: "Left" }).click();
    await page.getByRole("button", { name: "Put me on final" }).click();
    for (const round of [1, 2]) {
      await page.keyboard.press("t");
      await page.evaluate((v) => (window.pace = v), Number(process.env.PACE ?? 3));
      if (round === 1) {
        await page.waitForTimeout(2500);
        await s.picture("trainer");
      }
      const down = await until(
        page,
        (c) => c.classList.contains("done"),
        200,
        async () => {
          const again = page.getByRole("button", { name: "Show me" });
          if (await again.isVisible()) await page.keyboard.press("t");
        },
      );
      check(down, `landing ${round}: ${(await s.card.innerText()).split("\n").join(" | ")}`);
      if (down) await s.picture("debrief");
      const began = Date.now();
      await page.keyboard.press("Enter");
      const back = await until(page, (c) => !c.classList.contains("done"), 10);
      check(back, `on final again after ${((Date.now() - began) / 1000).toFixed(1)} s`);
    }
    await page.close();
  },
  async guide() {
    const s = await open(true);
    const { page } = s;
    for (const [i, name] of ["Kite", "Heron", "Wasp"].entries()) {
      if (i > 0) {
        await page.keyboard.press("Escape");
        await page.getByRole("tab", { name: "Fly" }).click();
        await page.locator('.hd-menu .hd-ticket[aria-label="Aircraft"]').click();
        await page.getByRole("button", { name: new RegExp(`^${name}`) }).click();
        await page.waitForTimeout(500);
      }
      // An answer goes away by itself, by the page's own clock.
      await page.evaluate(() => (window.pace = 0.2));
      await page.keyboard.press("g");
      await s.card.waitFor();
      console.log(`     ${(await s.card.innerText()).split("\n").join(" | ")}`);
      await s.picture(`guide-${name}`);
      await page.keyboard.press("g");
      await page.waitForTimeout(400);
      check((await s.card.innerText()).includes("Landing here"), `${name}: the way in begins`);
      await page.evaluate((v) => (window.pace = v), Number(process.env.PACE ?? 4));
      const down = await until(
        page,
        (c) => c.classList.contains("done"),
        300,
        async () => {
          const flies = page.getByRole("button", { name: "You fly" });
          if (await flies.isVisible()) await page.keyboard.press("t");
        },
      );
      check(down, `${name}: ${(await s.card.innerText()).split("\n").join(" | ")}`);
      await page.keyboard.press("Enter");
    }
    await page.close();
  },
  async cards() {
    for (const [w, h] of [
      [1280, 720],
      [960, 540],
      [1024, 768],
    ]) {
      const s = await open(true);
      await s.page.setViewportSize({ width: w, height: h });
      // That page is a phone with a keyboard: a key puts the thumbs' controls away.
      for (const name of ["Your cockpit", "Slow, with flaps", "The wing lets go", "Landing"]) {
        await s.learn(name);
        await s.page.waitForTimeout(700);
        const over = await s.page.evaluate(() => {
          const c = document.querySelector(".sc-card").getBoundingClientRect();
          return [...document.querySelectorAll(".cp-ring:not(.cp-focus)")]
            .filter((r) => !r.hidden)
            .map((r) => r.getBoundingClientRect())
            .filter(
              (r) => r.left < c.right && r.right > c.left && r.top < c.bottom && r.bottom > c.top,
            ).length;
        });
        check(over === 0, `${w} by ${h}, ${name}: ${over} rings under the card`);
      }
      await s.page.context().close();
    }
  },
  /** With LIVE=1 everything is drawn all the time. "Landing:4": its fourth step, as far as the instructor gets it. */
  async looks() {
    const s = await open();
    for (const look of (process.env.LOOK ?? "Your cockpit,Landing").split(";")) {
      const [name, to = "1", wait = process.env.WAIT ?? "20"] = look.split(":");
      await s.learn(name);
      await s.page.evaluate(() => (window.pace = 3));
      const end = Date.now() + 300_000 * Number(process.env.PATIENCE ?? 1);
      while ((await s.step()) < Number(to) && Date.now() < end) {
        if (
          await s.page
            .getByRole("button", { name: /^(Show me|Next)/ })
            .first()
            .isVisible()
        )
          await s.page.keyboard.press(
            (await s.page.getByRole("button", { name: /^Next/ }).isVisible()) ? "Enter" : "t",
          );
        await s.page.waitForTimeout(150);
      }
      await s.page.evaluate(() => (window.pace = 1));
      // T again would take it away from the instructor.
      if (await s.page.getByRole("button", { name: /^Show me/ }).isVisible())
        await s.page.keyboard.press("t");
      await s.page.waitForTimeout(Number(wait) * 1000);
      await s.page.evaluate(() => (window.pace = 0));
      await s.picture(look.replace(/\W+/g, "-").toLowerCase());
    }
    await s.page.close();
  },
};

/** Until the card is as wanted: true, or false after so many seconds. */
async function until(page, like, seconds, meanwhile) {
  const end = Date.now() + seconds * 1000 * Number(process.env.PATIENCE ?? 1);
  while (Date.now() < end) {
    if (await page.locator(".sc-card").evaluate(like)) return true;
    await meanwhile?.();
    await page.waitForTimeout(100);
  }
  return false;
}

/** The first flight by `hands`, which hears what a beginner would do. */
async function fly(page, hands, picture) {
  const end = Date.now() + 400_000;
  let step = 0;
  while (Date.now() < end) {
    const s = await read(page);
    if (s.done) return true;
    if (s.step !== step) {
      step = s.step;
      console.log(
        `     step ${step}, along ${Math.round(s.along)}, off ${Math.round(s.off)}, ${Math.round(s.up)} m`,
      );
      if ([1, 6, 8, 9].includes(step)) {
        await page.waitForTimeout(400);
        await page.evaluate(() => ([window.was, window.pace] = [window.pace, 0.05]));
        await picture(`first-${step}`);
        await page.evaluate(() => (window.pace = window.was));
      }
    }
    await hands(beginner(s));
    await page.waitForTimeout(30);
  }
  return false;
}

/** The emulated phone, past the offer of the tilt. */
async function phone() {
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
  const picture = async (name) => {
    if (process.env.PICTURES === "0") return;
    // Nothing is drawn: a plain blue stands for the sky.
    const style = await page.addStyleTag({
      content: "#view { opacity: 0 } html, body { background: #4a78a8 !important }",
    });
    await page.screenshot({ path: join(out, `phone-${landscape ? "" : "upright-"}${name}.png`) });
    await style.evaluate((e) => e.remove());
  };
  if (await page.locator(".by-thumb").isVisible()) await tap(page.locator(".by-thumb"));
  const named = (name) => page.getByRole("button", { name, exact: true });
  return { page, hand, s: school(page), size: page.viewportSize(), touchAt, tap, picture, named };
}

/** A lesson that the instructor flies, asked for at every step. `nth`: of those of that name. */
async function shown(s, name, nth) {
  const { page, card } = s;
  await s.menu();
  await page
    .locator(".lp-lesson", {
      has: page.locator("b", { hasText: new RegExp(`^${name.replace(/[.*+?()]/g, "\\$&")}$`) }),
    })
    .nth(nth)
    .click();
  await card.waitFor();
  await page.evaluate((v) => (window.pace = v), Number(process.env.PACE ?? 4));
  let retries = 0;
  let last = 0;
  const done = await until(
    page,
    (c) => c.classList.contains("done"),
    420,
    async () => {
      const at = await s.step();
      if (at < last && at > 0) retries++;
      if (at > 0) last = at;
      // Looked at and pressed in one go: a lesson that ends in between offers "Next lesson".
      await page.evaluate(() => {
        if (document.querySelector(".sc-card").classList.contains("done")) return;
        const buttons = [...document.querySelectorAll(".sc-row button")].filter((b) => !b.hidden);
        const named = (text) => buttons.find((b) => b.textContent.startsWith(text));
        (named("Next") ?? named("Show me"))?.click();
      });
    },
  );
  const says = await card.innerText();
  check(
    done && retries === 0 && says.startsWith(`${name}: done`),
    `${name}: ${says.split("\n").join(" | ").slice(0, 200)}`,
  );
}

try {
  for (const part of wanted.length ? wanted : ["first", "hands", "lessons", "trainer", "guide"])
    await PARTS[part]();
} catch (e) {
  errors.push(String(e.stack ?? e));
} finally {
  await browser.close();
  await server.close();
}
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
process.exit(0);
