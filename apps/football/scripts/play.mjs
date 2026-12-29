// Smoke test of the built game in headless Chromium: every menu screen, a short match by keys, a league
// match played to the result, then a match by touch on two phone sizes, a cup round, a penalty shootout,
// the six drills, the school's 17 lessons, and one and two gamepads with changed keys. Fails on any console error.
//   pnpm --filter @vektor/football-wasm build && pnpm --filter @vektor/football build
//   pnpm --filter @vektor/football play out/
// `out/ http://host/football/play` plays on a running build instead. `ONLY=keys|menu|touch|cup|shootout|training|school|school-touch|pads` runs one part.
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
      // The menu stands before the players are made: frames run only after that.
      await page.locator("html[data-live]").waitFor({ state: "attached", timeout: 600_000 });
      check(!(await page.locator("#fatal").isVisible()), "started, frames run");
    },
    /** Draws for a moment, so that the ground is behind the page's own things. */
    async picture(name) {
      if (process.env.PICTURES === "0") return;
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

/** A desktop page that plays matches of one minute a half. */
async function desk() {
  const page = await watch(await browser.newPage({ viewport: { width: 960, height: 540 } }));
  await page.addInitScript(() => {
    if (!localStorage.getItem("floodlight.settings"))
      localStorage.setItem("floodlight.settings", JSON.stringify({ last: { minutes: 1 } }));
  });
  return page;
}

const hold = async (page, key, held = 150) => {
  await page.keyboard.down(key);
  await page.waitForTimeout(held);
  await page.keyboard.up(key);
};

/** Waits for the result screen. `meanwhile` is asked twice a second; breaks are gone through. */
async function toResult(page, ui, minutes, meanwhile) {
  const end = Date.now() + minutes * 60_000;
  const screen = (name) => page.locator(`#menu[data-screen="${name}"]:not([hidden])`);
  for (let i = 0; Date.now() < end; i++) {
    if (await screen("result").isVisible()) return true;
    if (await screen("halftime").isVisible()) await ui.press("continue");
    else await meanwhile?.();
    if (i % 60 === 59) console.log(`     ${await page.locator(".fl-bug").textContent()}`);
    await page.waitForTimeout(500);
  }
  return false;
}

const saved = (page, key) =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), key);

/** A cup match of my club to its result, and into the next round. */
async function cup() {
  const page = await desk();
  const ui = on(page);
  await ui.open("");
  await ui.screen("main");
  await ui.press("cup");
  await ui.press("club:lanterns");
  await ui.press("play");
  await page.waitForURL(/contest=cup/);
  await ui.loaded();
  await page.locator(".fl-bug").waitFor();
  check(await toResult(page, ui, 30), "cup: full time comes");
  await ui.picture("cup-result");
  await ui.fits("cup result");
  await ui.press("continue");
  await ui.screen("cup");
  let { cup: table } = await saved(page, "floodlight.cup");
  check(table.round === 1, `cup: the round is recorded (${table.round})`);
  await ui.picture("cup-after");
  if (await ui.go("play").count()) {
    await ui.press("play");
    await page.waitForURL(/round=1/);
    await ui.loaded();
    await page.locator(".fl-bug").waitFor();
    check(true, "cup: the quarter-final kicks off");
  } else {
    await ui.press("simulate");
    ({ cup: table } = await saved(page, "floodlight.cup"));
    check(table.round === 2, "cup: out, the next round is played without me");
    await ui.picture("cup-out");
  }
  await page.context().close();
}

/** From the menu into a penalty shootout and to its end. */
async function shootout() {
  const page = await desk();
  const ui = on(page);
  await ui.open("");
  await ui.screen("main");
  await ui.press("shootout");
  await ui.screen("shootout");
  await ui.press("play");
  await page.waitForURL(/ends=3/);
  await ui.loaded();
  await page.locator(".fl-bug").waitFor();
  let shots = 0;
  let pictured = false;
  const shoot = async () => {
    if (!pictured && (await page.locator(".fl-kicks i.in, .fl-kicks i.miss").count()) > 2) {
      pictured = true;
      await ui.picture("shootout");
      await ui.clear("shootout");
    }
    const hint = page.locator(".fl-bottom .fl-plate", { hasText: "Penalty:" });
    if (!(await hint.isVisible())) return;
    const aim = shots++ % 2 ? "ArrowLeft" : "ArrowRight";
    await page.keyboard.down(aim);
    await hold(page, "KeyD", 500);
    await page.keyboard.up(aim);
  };
  check(await toResult(page, ui, 20, shoot), "shootout: ends");
  check(pictured, "shootout: the kicks are shown");
  check(shots > 0, `shootout: my kicks are asked for (${shots})`);
  const text = await ui.menu.innerText();
  const [, a, b] = text.match(/(\d+) : (\d+)/) ?? [];
  check(a !== undefined && a !== b, `shootout: there is a winner (${a} : ${b})`);
  check((await ui.menu.locator(".stats").count()) === 0, "shootout: no statistics of a match");
  await ui.picture("shootout-result");
  await ui.fits("shootout result");
  await ui.press("menu");
  await ui.screen("main");
  await page.context().close();
}

/**
 * Every drill started from the menu. `FINISH` names those played to their end, ten tries each (some
 * minutes); the others are left by the pause menu.
 */
async function training() {
  const finish = (process.env.FINISH ?? "1,6").split(",").map(Number);
  const page = await desk();
  const ui = on(page);
  await ui.open("");
  const start = async (drill) => {
    await ui.screen("main");
    await ui.press("training");
    await ui.press(`drill:${drill}`);
    await page.waitForURL(new RegExp(`drill=${drill}`));
    await ui.loaded();
    await page.locator(".fl-bug").waitFor();
  };
  for (let drill = 1; drill <= 6; drill++) {
    await start(drill);
    await page.waitForTimeout(1500);
    for (const key of ["ArrowUp", "KeyS", "KeyD"]) await hold(page, key, 300);
    await ui.picture(`drill-${drill}`);
    await ui.clear(`drill ${drill}`);
    if (!finish.includes(drill)) {
      await page.keyboard.press("Escape");
      await ui.screen("pause");
      await ui.picture(`drill-${drill}-pause`);
      check((await ui.go("lineup").count()) === 0, `drill ${drill}: no line-up in the pause`);
      await ui.press("quit");
      await ui.screen("main");
      await ui.loaded();
      check(true, `drill ${drill}: left`);
      continue;
    }
    check(await toResult(page, ui, 20), `drill ${drill}: done`);
    const title = await ui.menu.locator("h1").innerText();
    const tally = await ui.menu.locator("h2").first().innerText();
    check(/drill done/i.test(title) && /of 10/i.test(tally), `drill ${drill}: ${tally}`);
    await ui.picture(`drill-${drill}-result`);
    await ui.fits(`drill ${drill} result`);
    if (drill === finish.at(-1)) {
      await ui.press("rematch");
      await ui.loaded();
      await page.locator(".fl-bug").waitFor();
      check(true, "drill: again");
    } else {
      await ui.press("menu");
      await ui.screen("main");
      await ui.loaded();
    }
  }
  await page.context().close();
}

/** Runs in the page: the middle of something, and its words. */
function onScreen() {
  window.middle = (q) => {
    const r = document.querySelector(q)?.getBoundingClientRect();
    return r?.width ? [r.x + r.width / 2, r.y + r.height / 2] : null;
  };
  window.words = (q) => document.querySelector(q)?.textContent ?? "";
}

/**
 * The school from the menu to its last lesson, by keys, with what stands on the screen: the ring, the name under
 * the player, the card. `FROM=5 TO=8` plays
 * four of them; `PICTURES=0` saves most of the time.
 */
async function school() {
  const page = await desk();
  await page.addInitScript(onScreen);
  const ui = on(page);
  await ui.open("");
  await ui.screen("main");
  await ui.press("lessons");
  await ui.screen("lessons");
  await ui.picture("school-list");
  await ui.fits("lessons");
  await ui.press("controls");
  await ui.screen("controls");
  await ui.picture("school-controls");
  await ui.fits("controls");
  await ui.press("back");
  const from = Number(process.env.FROM ?? 1);
  if (from > 1) await ui.press(`lesson:${from - 1}`);
  else await ui.press("learn");
  await page.waitForURL(/drill=7/);
  await ui.loaded();
  const card = page.locator(".sl-card");
  await card.waitFor();
  const state = () =>
    page.evaluate(() => {
      return {
        at: Number.parseInt(window.words(".sl-head small")),
        title: window.words(".sl-head b"),
        done: document.querySelectorAll(".sl-dots .done").length,
        all: document.querySelectorAll(".sl-dots i").length,
        say: window.words(".sl-say"),
        verdict: window.words(".sl-verdict"),
        ring: window.middle(".sl-ground path"),
        me: window.middle(".fl-tag"),
        over: document.querySelector("#menu").dataset.screen === "graduated",
      };
    });
  const down = (...names) => Promise.all(names.map((k) => page.keyboard.down(k)));
  const up = (...names) => Promise.all(names.map((k) => page.keyboard.up(k)));
  const chord = async (names, ms) => {
    await down(...names);
    await page.waitForTimeout(ms);
    await up(...names);
  };
  const [U, D, L, R] = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
  /** Arrow keys towards the ring as one sees it. */
  const toward = ({ ring, me }) => {
    if (!ring || !me) return [];
    // The camera looks down at a slant: up on the screen is further than it looks.
    const [dx, dy] = [ring[0] - me[0], (ring[1] - me[1]) * 1.6];
    const far = Math.hypot(dx, dy) || 1;
    return [
      ...(Math.abs(dx) / far > 0.38 ? [dx > 0 ? R : L] : []),
      ...(Math.abs(dy) / far > 0.38 ? [dy > 0 ? D : U] : []),
    ];
  };
  const run = (more) => async (s) => {
    await chord([...toward(s), ...more], 250);
  };
  const shoot = (more) => async (s) => {
    await chord([R, s.done % 2 ? U : D].slice(0), 60);
    await chord([R, s.done % 2 ? D : U, "KeyD", ...more], 380);
  };
  const plays = [
    run([]),
    run(["ShiftLeft"]),
    (s) => chord([R, ...[[], [U], [D]][s.done], "KeyS"], 130),
    () => chord([R, "KeyS"], 800),
    (s) => chord([R, s.done ? D : U, "KeyW"], 150),
    () => chord([R, "KeyA"], 400),
    shoot([]),
    shoot(["KeyQ"]),
    (s) => chord([...[[], [U], [L]][s.done], "KeyE"], 90),
    async () => {
      await chord(["KeyR"], 100);
      await page.waitForTimeout(500);
      await chord([U, R, "KeyW"], 150);
    },
    (s) => chord([...[[], [U], [D]][s.done], "Space"], 90),
    async () => {
      // Close to him, then in his way.
      await chord(["KeyS"], 1500);
      await chord(["KeyQ"], 7000);
    },
    async () => {
      await down("KeyS");
      for (let i = 0; i < 6; i++) {
        await page.waitForTimeout(450);
        await chord(["KeyD"], 80);
      }
      await up("KeyS");
    },
    async () => {
      await down("KeyS", "ShiftLeft");
      for (let i = 0; i < 6; i++) {
        await page.waitForTimeout(450);
        await chord(["KeyA"], 80);
      }
      await up("KeyS", "ShiftLeft");
    },
    (s) => chord([s.done ? "KeyC" : "KeyR"], 3000),
    async (s) => {
      await page.waitForTimeout(1500);
      const side = s.done ? D : U;
      await chord([side], 500);
      if (s.done) {
        await down("ShiftLeft");
        await chord([side], 420);
        await up("ShiftLeft");
      }
      await chord(["KeyD"], 430);
    },
    async () => {
      await page.waitForTimeout(1500);
      await chord([U], 550);
      await chord(["KeyD"], 370);
    },
  ];
  check((await state()).at === from, `school: begins with lesson ${from}`);
  const to = Number(process.env.TO ?? plays.length);
  for (let n = from; n <= to; n++) {
    let s = await state();
    const first = s.title;
    await ui.picture(`school-${n}`);
    await ui.clear(`lesson ${n}`);
    const words = [];
    let tries = 0;
    const end = Date.now() + 180_000;
    while (s.at === n && !s.over && Date.now() < end) {
      if (s.done < s.all) {
        tries++;
        await plays[n - 1](s);
      }
      // Until it has been judged and the next scene stands.
      const quick = n <= 2;
      await page.waitForTimeout(quick ? 30 : 2600);
      const next = await state();
      if (next.verdict !== s.verdict) words.push(next.verdict);
      s = next;
    }
    check(
      s.at !== n || s.over,
      `lesson ${n}, ${first}: passed after ${tries} (${words.join(" | ")})`,
    );
    if (s.at === n && !s.over) await page.keyboard.press("Enter");
    await page.waitForTimeout(500);
  }
  if (to < plays.length) return page.context().close();
  await ui.screen("graduated");
  await ui.picture("school-end");
  const passed = await saved(page, "floodlight.school");
  check(passed?.length === plays.length - from + 1, `school: ${passed?.length} lessons are kept`);
  await ui.press("lessons");
  await ui.press("lesson:12");
  await ui.menu.waitFor({ state: "hidden" });
  await page.waitForTimeout(1500);
  check((await state()).at === 13, "school: back to a lesson, without a new page");
  await page.keyboard.press("Escape");
  await ui.screen("pause");
  await ui.picture("school-pause");
  await page.context().close();
}

/** Runs in the page: two standard gamepads of which the script holds the buttons. */
function fakePads() {
  window.fakePads = [];
  window.rumbles = 0;
  window.plug = (index) => {
    window.fakePads[index] = {
      index,
      connected: true,
      mapping: "standard",
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
      vibrationActuator: {
        playEffect() {
          window.rumbles++;
          return Promise.resolve();
        },
      },
    };
  };
  navigator.getGamepads = () => window.fakePads;
}

/** One gamepad through the menus, then two in one match, then changed buttons and keys. */
async function pads() {
  const page = await desk();
  await page.addInitScript(fakePads);
  const ui = on(page);
  const set = (pad, button, pressed) =>
    page.evaluate(
      ([p, b, v]) => (window.fakePads[p].buttons[b] = { pressed: v, value: Number(v) }),
      [pad, button, pressed],
    );
  // Software frames can take seconds: a button stays as it is until the page has seen it.
  const frames = () =>
    page
      .evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
      // A button may have begun to load the page again.
      .catch(() => {});
  const press = async (pad, button) => {
    await set(pad, button, true);
    await frames();
    await set(pad, button, false).catch(() => {});
    await frames();
  };
  const [A, B, LB, START, UP, DOWN, LEFT, RIGHT] = [0, 1, 4, 9, 12, 13, 14, 15];
  const focused = () => page.evaluate(() => document.activeElement?.dataset.go ?? "");
  const WAYS = { ArrowUp: UP, ArrowDown: DOWN, ArrowLeft: LEFT, ArrowRight: RIGHT };
  /** The shortest way to `name`, found with the arrow keys; then walked with the pad. */
  const reach = async (name) => {
    const path = await page.evaluate(
      ([goal, codes]) => {
        const start = document.activeElement;
        const paths = new Map([[start, []]]);
        for (const at of paths.keys())
          for (const code of codes) {
            // Left and right move a slider itself.
            if (at.type === "range" && /Left|Right/.test(code)) continue;
            at.focus();
            at.dispatchEvent(new KeyboardEvent("keydown", { code, bubbles: true }));
            const to = document.activeElement;
            if (!paths.has(to)) paths.set(to, [...paths.get(at), code]);
          }
        start.focus();
        return [...paths].find(([el]) => el.dataset.go === goal)?.[1] ?? null;
      },
      [name, Object.keys(WAYS)],
    );
    for (const code of path ?? []) await press(0, WAYS[code]);
    const found = path !== null && (await focused()) === name;
    if (!found) check(false, `gamepad: ${name} is reached (focus stays on ${await focused()})`);
    return found;
  };
  const choose = async (name) => (await reach(name)) && (await press(0, A));
  /** Whether the lead player of tag `i` loads power while `down` holds something. */
  const loads = async (i, down, up) => {
    await down();
    const bar = page.locator(".fl-tag .fl-bar.power").nth(i);
    const seen = await bar.waitFor({ timeout: 15_000 }).then(
      () => true,
      () => false,
    );
    await up();
    await page.waitForTimeout(500);
    return seen;
  };
  const kickedOff = async () => {
    await ui.loaded();
    await page.locator(".fl-bug").waitFor();
    // Walk-out, line-up and toss: a button skips each.
    for (let i = 0; i < 40; i++) {
      if (await page.locator(".fl-tag .fl-plate").first().isVisible()) break;
      await press(0, A);
      await page.waitForTimeout(1000);
    }
  };

  await ui.open("");
  await page.evaluate(() => window.plug(0));
  await ui.screen("main");
  await choose("setup");
  await ui.screen("setup");
  await press(0, B);
  await ui.screen("main");
  check(true, "gamepad: into a screen and back");
  await choose("settings");
  await ui.screen("settings");
  check(await reach("defaults"), "gamepad: the last setting is reached");
  await choose("map:pad:shoot");
  await press(0, LB);
  check((await ui.go("map:pad:shoot").innerText()) === "LB", "gamepad: shoot moves to LB");
  await choose("map:pad:pass");
  await press(0, START);
  check((await ui.go("map:pad:pass").innerText()) === "A", "gamepad: Start cannot be assigned");

  // Keys, by keyboard.
  const assign = async (action, key) => {
    await ui.press(`map:key:${action}`);
    await page.keyboard.press(key);
    await page.waitForTimeout(300);
    return ui.go(`map:key:${action}`).innerText();
  };
  check((await assign("pass", "KeyJ")) === "J", "keys: pass moves to J");
  check((await assign("shoot", "KeyK")) === "K", "keys: shoot moves to K");
  check((await assign("sprint", "KeyP")) !== "P", "keys: P stays the pause key");
  await ui.picture("remapped");
  await ui.open("");
  await page.evaluate(() => window.plug(0));
  await ui.screen("main");
  await ui.press("settings");
  check(
    (await ui.go("map:key:pass").innerText()) === "J" &&
      (await ui.go("map:pad:shoot").innerText()) === "LB",
    "changed keys are still there after a new load",
  );
  await ui.press("back");
  await ui.press("training");
  check((await ui.menu.innerText()).includes("press J"), "training names the changed key");
  // In the shooting drill the lead has the ball: only then is power loaded.
  const shooting = async () => {
    await ui.press("drill:2");
    await page.waitForURL(/drill=2/);
    await ui.loaded();
    await page.evaluate(() => window.plug(0));
    await page.locator(".fl-tag .fl-plate").first().waitFor();
  };
  await shooting();
  check(
    await loads(
      0,
      () => page.keyboard.down("KeyK"),
      () => page.keyboard.up("KeyK"),
    ),
    "the changed key shoots",
  );
  await ui.open("");
  await page.evaluate(() => window.plug(0));
  await ui.press("training");
  await shooting();
  check(
    await loads(
      0,
      () => set(0, LB, true),
      () => set(0, LB, false),
    ),
    "the changed pad button shoots",
  );
  await ui.open("");
  await page.evaluate(() => window.plug(0));

  // Two people, one against the other.
  await choose("setup");
  await ui.screen("setup");
  await choose("pads:home,away");
  await choose("play");
  await page.waitForURL(/go=1/);
  await ui.loaded();
  await page.evaluate(() => (window.plug(0), window.plug(1)));
  await kickedOff();
  await page.waitForTimeout(1000);
  check((await page.locator(".fl-tag .fl-plate:visible").count()) === 2, "two pads: two leads");
  // The second pad switches its player without the ball (B since shoot moved to LB), or loads a kick.
  const second = page.locator(".fl-tag:not(:has(.fl-mark)) .fl-plate").nth(1);
  let moved = false;
  for (let i = 0; i < 8 && !moved; i++) {
    const was = await second.textContent();
    await press(1, B);
    await page.waitForTimeout(1000);
    moved = (await second.textContent()) !== was;
  }
  check(moved, "second pad: changes its own player");
  await ui.picture("two-pads");
  await ui.clear("two pads");
  await press(1, START);
  await ui.screen("pause");
  check(true, "second pad: Start pauses");
  await choose("lineup");
  await ui.screen("lineup");
  check((await ui.go("team:1").count()) === 1, "two against: each team has its line-up");
  await press(0, B);
  await ui.screen("pause");
  await press(0, B);
  await ui.menu.waitFor({ state: "hidden" });
  check(true, "gamepad: B resumes");
  await page.waitForTimeout(20_000);
  console.log(`     rumbles ${await page.evaluate(() => window.rumbles)}`);
  await page.context().close();
}

/** Two lessons of the school by thumbs, on an emulated phone. */
async function schoolByTouch() {
  const page = await watch(await phonePage(browser));
  const ui = on(page);
  await ui.open("&drill=7&go=1&intro=0&minutes=1&lesson=2");
  const card = page.locator(".sl-card");
  await card.waitFor();
  const { width, height } = page.viewportSize();
  const hand = await fingers(page);
  const press = async (name, ms) => {
    const box = await page.locator(`.pad-hold.${name}`).boundingBox();
    await hand.down(2, box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(ms);
    await hand.up(2);
  };
  await hand.down(1, width * 0.2, height * 0.6);
  await hand.up(1);
  await page.locator(".pad-hold.b").waitFor();
  check((await card.innerText()).includes("tap Pass"), "school by touch: names the button");
  await ui.picture("school-touch");
  await ui.clear("school by touch");
  for (let tries = 0; tries < 8; tries++) {
    const done = await page.locator(".sl-dots .done").count();
    const title = await card.locator("b").textContent();
    if (title !== "Short pass") break;
    await hand.down(1, width * 0.2, height * 0.6);
    await hand.move(1, width * 0.2 + 45, height * 0.6 + [0, -45, 45, 0][done]);
    await press("b", 150);
    await hand.up(1);
    await page.waitForTimeout(3000);
  }
  check(
    (await card.locator("b").textContent()) === "Long pass",
    "school by touch: a lesson passed",
  );
  await page.locator(".sl-foot button", { hasText: "Skip" }).tap();
  await page.waitForTimeout(1000);
  check((await card.locator("b").textContent()) === "Through ball", "school by touch: skip");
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
  if (!only || only === "cup") await cup();
  if (!only || only === "shootout") await shootout();
  if (!only || only === "training") await training();
  if (!only || only === "school") await school();
  if (!only || only === "school-touch") await schoolByTouch();
  if (!only || only === "pads") await pads();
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
