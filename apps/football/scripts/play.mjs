// Smoke test of the built game in headless Chromium: every menu screen, a short match by keys, a league
// match played to the result, then a match by touch on two phone sizes. Fails on any console error.
//   pnpm --filter @vektor/football-wasm build && pnpm --filter @vektor/football build
//   pnpm --filter @vektor/football play out/
// `out/ http://host/football/play` plays on a running build instead. `ONLY=keys|menu|touch` runs one part.
// Drawing is off but for the pictures: software rendering cannot keep up. Needs Playwright, like shot.mjs.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { preview } from "vite-plus";
import { fingers, phonePage } from "../../../packages/shell/phone.mjs";

const out = resolve(process.env.INIT_CWD ?? ".", process.argv[2] ?? "play");
mkdirSync(out, { recursive: true });
const { chromium } = createRequire(import.meta.url)("playwright");
const given = process.argv[3];
const server = given
  ? undefined
  : await preview({
      root: fileURLToPath(new URL("..", import.meta.url)),
      preview: { port: 0 },
    });
const url = new URL(given ? `${given.replace(/\/?$/, "/")}` : server.resolvedUrls.local[0]);
const only = process.env.ONLY;

/**
 * Runs before the page: draws and dispatches do nothing while `window.drawing` is false. All up to a few
 * frames after the first draw is let through: it paints the surfaces and the sky.
 */
function muteGpu() {
  window.drawing = false;
  let loading = true;
  let first = true;
  const settle = (frames) =>
    frames > 0 ? requestAnimationFrame(() => settle(frames - 1)) : (loading = false);
  for (const [type, methods] of [
    [GPURenderPassEncoder, ["draw", "drawIndexed", "drawIndirect", "drawIndexedIndirect"]],
    [GPUComputePassEncoder, ["dispatchWorkgroups", "dispatchWorkgroupsIndirect"]],
  ]) {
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

async function watch(page) {
  page.setDefaultTimeout(180_000);
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.addInitScript(muteGpu);
  return page;
}

/** The page and what stands on it. */
function on(page) {
  const menu = page.locator("#menu");
  const go = (name) => menu.locator(`[data-go="${name}"]`);
  return {
    menu,
    go,
    press: (name) => go(name).first().click(),
    screen: (name, timeout = 180_000) =>
      page.locator(`#menu[data-screen="${name}"]:not([hidden])`).waitFor({ timeout }),
    async open(query) {
      await page.goto(`${url}?tier=low&scale=0.5${query}`);
      await this.loaded();
    },
    async loaded() {
      await page.locator("#loading").waitFor({ state: "detached", timeout: 600_000 });
      check(!(await page.locator("#fatal").isVisible()), "started, the loading picture is gone");
    },
    /** Draws for a moment, so that the ground is behind the page's own things. */
    async picture(name) {
      await page.evaluate(() => (window.drawing = true));
      await page.waitForTimeout(5000);
      await page.screenshot({ path: join(out, `${name}.png`), timeout: 600_000 });
      await page.evaluate(() => (window.drawing = false));
    },
    /** Nothing in the menu is wider than the screen, outside what scrolls by itself. */
    async fits(name) {
      const wide = await menu.evaluate((m) => m.scrollWidth - m.clientWidth);
      check(wide <= 1, `${name}: no sideways scroll (${wide} px)`);
    },
    /** Plates and buttons of the display and the touch pad that lie on one another. */
    async clear(name) {
      const hit = await page.evaluate(() => {
        const boxes = [
          ...document.querySelectorAll(
            "#hud .fl-plate, #hud .fl-radar, #hud .pad-hold, #hud .pad-tap, #hud .pad-ring",
          ),
        ]
          .filter((e) => !e.closest(".fl-tag"))
          .filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
          .map((e) => [e.textContent.trim() || e.className, e.getBoundingClientRect()])
          .filter(([, r]) => r.width > 0 && r.height > 0);
        const found = [];
        for (const [i, [a, r]] of boxes.entries()) {
          if (r.left < 0 || r.top < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)
            found.push(`${a} leaves the screen`);
          for (const [b, s] of boxes.slice(i + 1))
            if (r.left < s.right && s.left < r.right && r.top < s.bottom && s.top < r.bottom)
              found.push(`${a} on ${b}`);
        }
        return found;
      });
      check(hit.length === 0, `${name}: nothing overlaps ${hit.join(", ")}`);
    },
  };
}

const leagueDay = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("floodlight.league"))?.league.day);

/** Every screen of the front menu. */
async function menus() {
  const page = await watch(await browser.newPage({ viewport: { width: 960, height: 540 } }));
  const ui = on(page);
  await ui.open("");
  await ui.screen("main");
  await ui.picture("menu");
  await ui.fits("main");
  for (const name of ["setup", "cup", "league", "shootout", "training", "settings"]) {
    await ui.press(name);
    await ui.screen(name);
    await ui.picture(`menu-${name}`);
    await ui.fits(name);
    if (name === "cup" || name === "league") {
      await ui.press("club:lanterns");
      await ui.go("play").waitFor();
      await ui.picture(`menu-${name}-table`);
      await ui.fits(`${name} table`);
    }
    await ui.press("back");
    await ui.screen("main");
  }
  await page.context().close();
}

/** A short match by keys, then a league match of the same length to its result. */
async function keys() {
  const page = await watch(await browser.newPage({ viewport: { width: 960, height: 540 } }));
  const ui = on(page);
  // One minute a half: the menu's matches take their length from what was chosen last.
  await page.addInitScript(() => {
    if (!localStorage.getItem("floodlight.settings"))
      localStorage.setItem("floodlight.settings", JSON.stringify({ last: { minutes: 1 } }));
  });
  await ui.open("&minutes=1&go=1&intro=0&seed=3");
  const tap = async (key, held = 150) => {
    await page.keyboard.down(key);
    await page.waitForTimeout(held);
    await page.keyboard.up(key);
  };
  await page.locator(".fl-bug").waitFor();
  for (const key of ["KeyS", "ArrowRight", "KeyW", "ArrowUp", "KeyD", "Space", "KeyA"])
    await tap(key, key.startsWith("Arrow") ? 600 : 150);
  await ui.picture("match");
  await ui.clear("match");

  await page.keyboard.press("Escape");
  await ui.screen("pause");
  await ui.picture("pause");
  await ui.press("lineup");
  await ui.screen("lineup");
  await ui.press("bench:11");
  await ui.press("place:9");
  check((await ui.menu.innerText()).includes("4 changes left"), "line-up: a substitute is ordered");
  await ui.picture("lineup");
  await ui.fits("lineup");
  await ui.press("back");
  await ui.press("settings");
  await ui.screen("settings");
  await ui.press("back");
  await ui.press("photo");
  await ui.menu.waitFor({ state: "hidden" });
  await page.locator(".photo").waitFor();
  check(true, "photo mode opens");
  await ui.picture("photo");
  await page.keyboard.press("Escape");
  await ui.screen("pause");
  await ui.press("resume");
  await ui.menu.waitFor({ state: "hidden" });

  await page.keyboard.press("Escape");
  await ui.press("quit");
  await ui.screen("main");
  await ui.loaded();
  await ui.press("league");
  await ui.press("club:lanterns");
  await ui.press("play");
  await page.waitForURL(/contest=league/);
  await ui.loaded();
  await page.locator(".fl-bug").waitFor();

  /** Keys until `name` stands. */
  const playUntil = async (name, minutes) => {
    const end = Date.now() + minutes * 60_000;
    const at = page.locator(`#menu[data-screen="${name}"]:not([hidden])`);
    let shown = 0;
    while (Date.now() < end) {
      if (await at.isVisible()) return true;
      // Hands off in the breaks: a press there is "go on".
      const word = await page.locator(".fl-word").textContent();
      if (word !== "Half-time" && word !== "Full-time") {
        await tap("KeyS");
        await tap("ArrowRight", 500);
        await tap("KeyD", 300);
      }
      if (++shown % 20 === 0)
        console.log(`     clock ${await page.locator(".fl-bug").textContent()}`);
      await page.waitForTimeout(500);
    }
    return false;
  };
  check(await playUntil("halftime", 15), "half time comes");
  await ui.picture("halftime");
  await ui.fits("halftime");
  await tap("KeyS");
  await page.waitForTimeout(2000);
  check(
    await page.locator('#menu[data-screen="halftime"]').isVisible(),
    "half time: the numbers stay until Continue",
  );
  await ui.press("continue");
  await ui.menu.waitFor({ state: "hidden" });
  check(await playUntil("result", 15), "full time comes");
  await ui.picture("result");
  check(!(await page.locator(".fl-bug").isVisible()), "result: the match display is away");
  await ui.fits("result");
  check((await leagueDay(page)) === 1, "league: the match day is recorded");
  await ui.press("continue");
  await ui.screen("league");
  await ui.picture("league-after");
  await page.context().close();
}

/** By touch on a phone held sideways. */
async function touch(width, height) {
  const tag = `touch-${width}x${height}`;
  const page = await watch(await phonePage(browser));
  await page.setViewportSize({ width, height });
  const ui = on(page);
  await ui.open("");
  await ui.screen("main");
  await ui.picture(`${tag}-menu`);
  await ui.fits(`${tag} menu`);
  await ui.go("setup").tap();
  await ui.screen("setup");
  await ui.picture(`${tag}-setup`);
  await ui.fits(`${tag} setup`);
  await ui.go("minutes:2").tap();
  await ui.go("play").tap();
  await page.waitForURL(/go=1/);
  await ui.loaded();
  await page.locator(".fl-bug").waitFor();

  const hand = await fingers(page);
  const centre = async (selector) => {
    const box = await page.locator(selector).boundingBox();
    return [box.x + box.width / 2, box.y + box.height / 2];
  };
  // Walk-out, line-up and toss come first: a tap skips each.
  const pad = page.locator(".pad-hold.d");
  for (let quiet = 0, taps = 0; quiet < 4 && taps < 40; taps++) {
    await hand.down(4, width * 0.5, height * 0.4);
    await hand.up(4);
    await page.waitForTimeout(1500);
    quiet = (await pad.isVisible()) ? quiet + 1 : 0;
  }
  // The first touch shows the pad on any device.
  await hand.down(1, width * 0.2, height * 0.6);
  await hand.move(1, width * 0.2 + 40, height * 0.6 - 20);
  await page.locator(".pad-hold.a").waitFor();
  await page.waitForTimeout(1000);
  for (const name of ["b", "d", "c", "e", "a"]) {
    await hand.down(2, ...(await centre(`.pad-hold.${name}`)));
    await page.waitForTimeout(400);
    await hand.up(2);
  }
  // A swipe on the right half shoots.
  await hand.down(3, width * 0.6, height * 0.35);
  await hand.move(3, width * 0.68, height * 0.3);
  await hand.move(3, width * 0.76, height * 0.27);
  await hand.up(3);
  await hand.down(2, ...(await centre(".pad-hold.d")));
  await ui.picture(tag);
  await ui.clear(tag);
  await hand.up(2);
  await hand.up(1);

  await page.locator(".pad-tap.pause").tap();
  await ui.screen("pause");
  await ui.picture(`${tag}-pause`);
  await ui.fits(`${tag} pause`);
  await ui.go("lineup").tap();
  await ui.screen("lineup");
  await ui.picture(`${tag}-lineup`);
  await ui.fits(`${tag} lineup`);
  await ui.go("back").tap();
  await ui.go("resume").tap();
  await ui.menu.waitFor({ state: "hidden" });
  check(true, `${tag}: paused and resumed by touch`);
  await page.context().close();
}

try {
  if (!only || only === "menu") await menus();
  if (!only || only === "touch") {
    await touch(874, 402);
    await touch(667, 375);
  }
  if (!only || only === "keys") await keys();
} catch (error) {
  errors.push(String(error));
} finally {
  await browser.close();
  await server?.close();
}
if (errors.length > 0) {
  console.error(errors.slice(0, 20).join("\n"));
  process.exit(1);
}
