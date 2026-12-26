// The flight, the finish, the podium, replays, photo mode and the race behind the menu, played in the built page: skipped by key,
// gamepad and thumb, and once watched to the end. Nothing is drawn and the clock runs as fast as it can.
//   pnpm --filter @vektor/formula show [part of a name]     about a minute each
import { createRequire } from "node:module";
import { preview } from "vite-plus";
import { PHONES, viewportOf } from "../../../packages/shell/phone.mjs";
import { undrawn } from "./pilot.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");

/** Runs before the page's scripts: no draws, a sixtieth of a second per frame, a gamepad to press. */
function prepare() {
  for (const [type, methods] of [
    [GPURenderPassEncoder, ["draw", "drawIndexed", "drawIndirect", "drawIndexedIndirect"]],
    [GPUComputePassEncoder, ["dispatchWorkgroups", "dispatchWorkgroupsIndirect"]],
  ])
    for (const name of methods) type.prototype[name] = () => {};
  let clock = performance.now();
  const { port1, port2 } = new MessageChannel();
  const waiting = [];
  globalThis.ticked = 0;
  globalThis.on = (it) => !!it && !it.hidden && it.getClientRects().length > 0;
  port1.addEventListener("message", () => {
    clock += 1000 / 60;
    globalThis.ticked++;
    for (const then of waiting.splice(0)) then(clock);
  });
  port1.start();
  window.requestAnimationFrame = (then) => {
    if (waiting.push(then) === 1) port2.postMessage(0);
    return 1;
  };
  performance.now = () => clock;
  const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
  globalThis.pad = (i, on) => (buttons[i] = { pressed: on, value: on ? 1 : 0 });
  let there = false;
  globalThis.plug = () => (there = true);
  navigator.getGamepads = () =>
    there
      ? [
          {
            connected: true,
            mapping: "standard",
            id: "test",
            index: 0,
            timestamp: clock,
            axes: [0, 0, 0, 0],
            buttons: [...buttons],
          },
        ]
      : [];
}

const server = await preview({ root: process.cwd(), preview: { port: 0 } });
const browser = await chromium.launch({
  args: [
    "--enable-unsafe-webgpu",
    "--enable-features=Vulkan",
    "--use-vulkan=swiftshader",
    "--use-angle=swiftshader",
  ],
});
let failed = 0;

/** What a person sees of it, without the picture. */
const state = (page) =>
  page.evaluate(() => {
    const hud = document.getElementById("hud");
    return {
      scene: hud.classList.contains("on-air"),
      deck: hud.classList.contains("deck-open"),
      display: on(hud.querySelector(".tv")),
      hint: on(hud.querySelector(".show-hint")) ? hud.querySelector(".show-hint").textContent : "",
      title: on(hud.querySelector(".ps-menu")) ? hud.querySelector(".ps-menu h1").textContent : "",
      lights: hud.querySelectorAll(".lights .on").length,
      frame: globalThis.ticked,
    };
  });

async function until(page, what, good, frames = 3000) {
  const first = (await state(page)).frame;
  for (;;) {
    const now = await state(page);
    if (good(now)) return (now.frame - first) / 60;
    if (now.frame - first > frames) throw new Error(`${what}: ${JSON.stringify(now)}`);
    await new Promise((done) => setTimeout(done, 20));
  }
}
const frames = (page, n) =>
  state(page).then(({ frame }) => until(page, "frames", (now) => now.frame >= frame + n, n + 6000));
/** Walks through the menu by its keys. */
async function choose(page, label) {
  for (let i = 0; i < 30; i++) {
    const at = await page.evaluate(
      () => document.querySelector(".ps-menu [aria-current]")?.textContent ?? "",
    );
    if (at.startsWith(label)) return page.keyboard.press("Enter");
    await page.keyboard.press("ArrowDown");
    await frames(page, 2);
  }
  throw new Error(`no "${label}" in the menu`);
}
/** A finger on the first such thing in sight, which must be large enough and not lie under another. */
async function tap(page, selector, words = "") {
  const at = await page.evaluate(
    ([s, text]) => {
      const it = [...document.querySelectorAll(s)].find(
        (e) => on(e) && e.textContent.includes(text),
      );
      if (!it) return null;
      it.scrollIntoView({ block: "nearest" });
      const { left, top, width, height } = it.getBoundingClientRect();
      const [x, y] = [left + width / 2, top + height / 2];
      const hit = document.elementFromPoint(x, y);
      return { x, y, width, height, free: it.contains(hit), by: hit?.className };
    },
    [selector, words],
  );
  if (!at) throw new Error(`nothing to tap: ${selector} ${words}`);
  if (!at.free) throw new Error(`${selector} ${words} lies under ${at.by}`);
  if (at.width < 40 || at.height < 40)
    console.log(`     small: ${selector} ${Math.round(at.width)}x${Math.round(at.height)}`);
  await page.touchscreen.tap(at.x, at.y);
  await frames(page, 4);
}
const menu = (title) => (now) => now.title.startsWith(title) && !now.deck;
const road = (now) => !now.scene && now.display;

const PARTS = {
  async "flight: watched, then the lights"(page) {
    const long = await until(page, "end of the flight", road);
    if (long < 7 || long > 11) throw new Error(`the flight took ${long} s`);
    await until(page, "the lights", (now) => now.lights > 0, 600);
  },
  async "flight: key"(page) {
    await until(page, "flight", (now) => now.scene);
    await page.keyboard.press("Space");
    await until(page, "the road", road, 5);
  },
  async "flight: Escape is no pause"(page) {
    await until(page, "flight", (now) => now.scene);
    await page.keyboard.press("Escape");
    await frames(page, 5);
    const now = await state(page);
    if (!road(now) || now.title) throw new Error(JSON.stringify(now));
  },
  async "flight: gamepad"(page) {
    await until(page, "flight", (now) => now.scene);
    await page.evaluate(() => plug());
    await frames(page, 3);
    await page.evaluate(() => pad(0, true));
    await until(page, "the road", road, 10);
  },
  async "flight: thumb"(page) {
    await until(page, "flight", (now) => now.scene && now.hint.startsWith("Tap"));
    await page.touchscreen.tap(300, 200);
    await until(page, "the road", road, 10);
  },
  async "finish: watched to the result, then again"(page) {
    await until(page, "the flag", (now) => now.scene, 20_000);
    const long = await until(page, "result", menu("Finished"), 3000);
    if (long < 20 || long > 32) throw new Error(`the finish took ${long} s`);
    await choose(page, "Replay");
    await until(page, "replay", (now) => now.deck, 60);
    await page.keyboard.press("Space");
    await frames(page, 30);
    await page.keyboard.press("KeyN");
    await frames(page, 90);
    await page.keyboard.press("Escape");
    await until(page, "result again", menu("Finished"), 30);
  },
  async "finish: key"(page) {
    await until(page, "the flag", (now) => now.scene && now.hint !== "", 20_000);
    await page.keyboard.press("Enter");
    await until(page, "result", menu("Finished"), 5);
  },
  async "finish: thumb"(page) {
    await until(page, "the flag", (now) => now.scene && now.hint !== "", 20_000);
    await page.touchscreen.tap(300, 200);
    await until(page, "result", menu("Finished"), 10);
  },
  async "grid: pause, replay, photo, quit to a race behind the menu, and out of it"(page) {
    await until(page, "flight", (now) => now.scene);
    await page.keyboard.press("Enter");
    await frames(page, 600);
    for (const label of ["Replay", "Photo mode"]) {
      await page.keyboard.press("Escape");
      await until(page, "pause", menu("Paused"), 30);
      await choose(page, label);
      await until(page, label, (now) => now.deck, 60);
      await frames(page, 60);
      await page.keyboard.press("Escape");
      await until(page, "pause again", menu("Paused"), 30);
      await page.keyboard.press("Escape");
      await until(page, "the road", road, 30);
    }
    await page.keyboard.press("Escape");
    await until(page, "pause", menu("Paused"), 30);
    await choose(page, "Quit");
    await until(page, "race behind the menu", (now) => now.scene && now.title !== "", 60);
    await frames(page, 900);
    await choose(page, "Watch a race");
    await until(page, "the race alone", (now) => now.scene && !now.title && now.display, 30);
    await frames(page, 60);
    await page.keyboard.press("Enter");
    await until(page, "main menu", (now) => now.scene && now.title !== "", 30);
    await choose(page, "Quick race");
    await frames(page, 5);
    await choose(page, "Start");
    await until(page, "own race", road, 30);
    await until(page, "the lights", (now) => now.lights > 0, 600);
  },
  async "pause: replay and photo by thumb"(page) {
    await until(page, "flight", (now) => now.scene);
    await page.touchscreen.tap(300, 150);
    await frames(page, 600);
    for (const label of ["Replay", "Photo mode"]) {
      await tap(page, "#hud .pause");
      await until(page, "pause", menu("Paused"), 60);
      await tap(page, ".ps-row", label);
      await until(page, label, (now) => now.deck, 60);
      // Every button in sight can be hit, and none of them ends it but the last one.
      const acts = await page.evaluate(() =>
        [...document.querySelectorAll("[data-do]")].filter(on).map((b) => b.dataset.do),
      );
      if (acts.length < 3) throw new Error(`${label}: only ${acts.join()}`);
      for (const act of acts)
        if (!["photo", "close", "save", "hide"].includes(act))
          await tap(page, `[data-do="${act}"]`);
      if (acts.includes("hide")) {
        await tap(page, '[data-do="hide"]');
        await tap(page, '[data-do="hide"]');
      }
      await tap(page, '[data-do="close"]');
      await until(page, "pause again", menu("Paused"), 60);
      await tap(page, ".ps-row", "Resume");
      await until(page, "the road", road, 60);
    }
  },
  async "watch: a race, its podium, the next one"(page) {
    await until(page, "watching", (now) => now.scene && now.display);
    await until(page, "podium", (now) => now.scene && !now.display, 25_000);
    await until(page, "next race", (now) => now.scene && now.display, 3000);
    await until(page, "the lights", (now) => now.lights > 0, 900);
    await page.keyboard.press("Enter");
    await until(page, "main menu", (now) => now.title !== "", 30);
  },
};
const QUERY = { finish: "laps=1&auto&place=4", watch: "watch&laps=1" };

const only = process.argv[2] ?? "";
try {
  for (const [name, run] of Object.entries(PARTS)) {
    if (!name.includes(only)) continue;
    const errors = [];
    const context = await browser.newContext(
      name.includes("thumb")
        ? {
            viewport: viewportOf("iphone-16"),
            userAgent: PHONES["iphone-16"].userAgent,
            hasTouch: true,
            isMobile: true,
          }
        : { viewport: { width: 640, height: 360 } },
    );
    const page = await context.newPage();
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.addInitScript(undrawn);
    await page.addInitScript(prepare);
    const query = QUERY[name.split(":")[0]] ?? "";
    await page.goto(`${server.resolvedUrls.local[0]}?texels=64&tier=low&scale=0.3&${query}`);
    const began = Date.now();
    try {
      await until(page, "the page", (now) => now.frame > 5);
      await run(page);
      if (errors.length > 0) throw new Error(errors.slice(0, 3).join("\n"));
      console.log(`ok   ${name} (${Math.round((Date.now() - began) / 1000)} s)`);
    } catch (error) {
      failed++;
      console.log(`FAIL ${name}: ${error.message} ${errors.slice(0, 3).join("\n")}`);
    }
    await context.close();
  }
} finally {
  await browser.close();
  await server.close();
}
process.exit(failed ? 1 : 0);
