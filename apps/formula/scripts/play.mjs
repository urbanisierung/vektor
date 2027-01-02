// Plays the built game by keys only, as a person would: every menu, whole weekends, a season, the ghost.
//   pnpm --filter @vektor/formula-wasm build && pnpm --filter @vektor/formula build
//   pnpm --filter @vektor/formula play out/ [opening|weekend|season|trial|garage ...]     all parts without a name
//   THUMBS=1 pnpm ...          the same by fingers only on an emulated iPhone; pictures without the race behind
// Nothing is drawn but the pictures (`PICTURES=0`: none), and the clock runs as fast as the computer can; between
// two orders it stands. Exits 1 on a failed check or a console error. Needs Playwright, like shot.mjs.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { preview } from "vite-plus";
import { phonePage } from "../../../packages/shell/phone.mjs";
import { ordersFor, pilot, prepare, undrawn } from "./pilot.mjs";

const out = resolve(process.env.INIT_CWD ?? ".", process.argv[2] ?? "play");
mkdirSync(out, { recursive: true });
const { chromium } = createRequire(import.meta.url)("playwright");
const server = await preview({
  root: fileURLToPath(new URL("..", import.meta.url)),
  preview: { port: 0 },
});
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
const thumbs = process.env.THUMBS === "1";
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) errors.push(what);
};

/** A page with the game on the grid, and what one can do with it. */
async function sit(context, query = "") {
  const page = await context.newPage();
  page.setDefaultTimeout(300_000);
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  const dry = thumbs || process.env.PICTURES === "0";
  if (dry) await page.addInitScript(undrawn);
  await page.addInitScript(prepare, dry);
  const frames = (n) => page.evaluate((k) => window.frames(k), n);
  const seated = async () => {
    await page.waitForFunction(() => document.querySelector("#hud > *"), null, { polling: 200 });
    // With pictures the pipelines are made first, and the car waits for them.
    if (!dry)
      await page.waitForFunction(() => document.querySelector("#start")?.hidden ?? true, null, {
        polling: 200,
      });
    await frames(5);
  };
  await page.goto(`${server.resolvedUrls.local[0]}?tier=low&texels=64&scale=0.6&${query}`);
  await seated();
  /** A finger on the middle of what `find` gives, once it is in sight and nothing lies over it. */
  const tap = async (selector, label = "", arrow = -1) => {
    const at = await page.evaluate(
      ([s, words, k]) => {
        const all = [...document.querySelectorAll(s)];
        const row = words
          ? all.find((e) => (e.querySelector(".ps-label")?.firstChild ?? e).textContent === words)
          : all[0];
        const target = k < 0 ? row : row?.querySelectorAll(".ps-arrow")[k];
        if (!target) return null;
        target.scrollIntoView({ block: "nearest" });
        const { left, top, width, height } = target.getBoundingClientRect();
        const [x, y] = [left + width / 2, top + height / 2];
        const hit = document.elementFromPoint(x, y);
        return { x, y, width, height, free: target.contains(hit), by: hit?.className };
      },
      [selector, label, arrow],
    );
    const what = `${selector} ${label}`;
    if (!at) throw new Error(`Nothing to tap: ${what} on "${await screen()}"`);
    if (!at.free) check(false, `${what} lies under ${at.by}`);
    if (at.width < 40 || at.height < 40)
      check(false, `${what} is too small: ${Math.round(at.width)}x${Math.round(at.height)}`);
    await page.touchscreen.tap(at.x, at.y);
    await frames(3);
  };
  const byThumb = {
    Escape: async () => {
      if (!(await screen())) return tap("#hud .pause");
      return tap(".ps-row", (await screen()) === "pause" ? "Resume" : "Back");
    },
    Enter: () => tap(".coach-skip"),
    KeyC: () => tap(".touchpad .camera"),
    KeyF: () => tap("#hud .box"),
    KeyT: () => tap(".tv .dash .main"),
    Digit1: () => tap('.tv [data-brakes="-1"]'),
    Digit2: () => tap('.tv [data-brakes="1"]'),
  };
  const press = async (code) => {
    if (thumbs) return byThumb[code]();
    await page.keyboard.press(code);
    await frames(3);
  };
  const text = (selector) =>
    page.evaluate((s) => document.querySelector(s)?.textContent ?? "", selector);
  /** The menu's screen, "" on the road. */
  const screen = () =>
    page.evaluate(() => {
      const menu = document.querySelector(".ps-menu");
      return menu.hidden ? "" : menu.dataset.screen;
    });
  const focused = () =>
    page.evaluate(() => {
      const row = document.querySelector(".ps-focus");
      const label = row?.querySelector(".ps-label")?.firstChild?.textContent ?? row?.textContent;
      return { label, value: row?.querySelector(".ps-value")?.textContent };
    });
  /** Down, or up, to the row of that name. */
  const to = async (label) => {
    for (const way of ["ArrowDown", "ArrowUp"])
      for (let i = 0; i < 40; i++) {
        if ((await focused()).label === label) return;
        await page.keyboard.press(way);
      }
    throw new Error(`No row "${label}" on ${await screen()}`);
  };
  /** Past the flight along the grid, or the finish and the podium: show.mjs watches them. */
  const skip = async () => {
    for (let i = 0; i < 40; i++) {
      const hint = await page.evaluate(() => {
        const says = document.querySelector("#hud > .show-hint");
        return !!says && !says.hidden && document.querySelector(".ps-menu").hidden;
      });
      if (hint) {
        if (thumbs) await page.touchscreen.tap(300, 150);
        else await page.keyboard.press("Enter");
        return frames(5);
      }
      if (i > 0 && !(await page.evaluate(() => window.flagged))) return;
      await frames(6);
    }
  };
  const g = {
    page,
    skip,
    /** Of a choice on the menu, by its name. */
    value: (label) =>
      page.evaluate(
        (words) =>
          [...document.querySelectorAll(".ps-pick")]
            .find((e) => e.querySelector(".ps-label").firstChild.textContent === words)
            ?.querySelector(".ps-value").textContent,
        label,
      ),
    frames,
    press,
    text,
    screen,
    focused,
    /** `go` leads to another circuit, which is another page. */
    async travel(track, go) {
      const there = page.waitForURL((url) => url.searchParams.get("track") === String(track));
      // The page may be gone before the press has ended.
      await go().catch(() => {});
      await there;
      await seated();
    },
    async on(id, what = id) {
      const now = await screen();
      check(now === id, `${what}${now === id ? "" : `: the screen is "${now}"`}`);
    },
    async ok(label) {
      if (thumbs) return tap(".ps-row", label);
      await to(label);
      await press("Enter");
    },
    /** Steps a choice until it says `value`. */
    async set(label, value) {
      if (thumbs) {
        for (const arrow of [1, 0])
          for (let i = 0; i < 12; i++) {
            if ((await g.value(label)) === String(value)) return;
            await tap(".ps-pick", label, arrow);
          }
        check(false, `${label} can be ${value}`);
        return;
      }
      await to(label);
      for (const way of ["ArrowRight", "ArrowLeft"])
        for (let i = 0; i < 12; i++) {
          if ((await focused()).value === String(value)) return;
          await page.keyboard.press(way);
        }
      check(false, `${label} can be ${value}`);
    },
    /** Drives by keys; the clock stands afterwards. */
    async drive(who, more = {}) {
      // Painting the display takes longer than the race.
      const unseen = await page.addStyleTag({ content: "#view, #hud { visibility: hidden }" });
      const report = await page.evaluate(
        pilot,
        ordersFor(who, {
          seconds: 900,
          laps: 99,
          ...more,
          thumbs,
          key: more.key && thumbs ? "#hud .pause" : more.key,
        }),
      );
      await unseen.evaluate((style) => style.remove());
      await frames(5);
      await page.evaluate((over) => (window.flagged = over), report.flagged);
      await skip();
      await page.evaluate(() => (window.flagged = false));
      const laps = report.laps.map((lap) => lap.time.toFixed(1)).join(" ");
      const wrong = report.wrongs.slice(0, 6).join("; ");
      console.log(
        `     ${who}, ${Math.round(report.time)} s, laps ${laps}${wrong && `; ${wrong}`}`,
      );
      console.log(`     ${JSON.stringify(report.seen)}`);
      return report;
    },
    async rows() {
      return page.evaluate(() =>
        [...document.querySelectorAll(".ps-menu tbody tr")].map((row) => ({
          own: row.className === "ps-own",
          cells: [...row.children].map((cell) => cell.textContent),
        })),
      );
    },
    async picture(name) {
      if (process.env.PICTURES === "0") return;
      if (thumbs) {
        // A plain blue stands for the sky, so that the controls' contrast shows.
        await page.addStyleTag({ content: "#view{opacity:0} body{background:#4a78a8!important}" });
        await page.screenshot({ path: join(out, `phone-${name}.png`) });
        return;
      }
      await page.evaluate(() => (window.drawing = true));
      await frames(4);
      await page.screenshot({ path: join(out, `${name}.png`), timeout: 300_000 });
      await page.evaluate(() => (window.drawing = false));
    },
  };
  await skip();
  return g;
}

const PARTS = {
  /** Straight onto the grid, three laps, the flag, the menu. */
  async opening(context) {
    const g = await sit(context);
    await g.on("", "starts on the grid without a menu");
    await g.picture("opening-grid");
    await g.drive("casual", { seconds: 40 });
    await g.picture("opening-race");
    const race = await g.drive("casual");
    check(race.flagged, "opening race reaches the flag");
    await g.on("result", "result after the flag");
    const rows = await g.rows();
    check(
      rows.length === 20 && rows.filter((r) => r.own).length === 1,
      "result: 20 cars, one is mine",
    );
    await g.picture("opening-result");
    await g.ok("Continue");
    await g.on("main", "menu after the result");
    await g.picture("menu");
    for (const [label, id] of [
      ["Quick race", "quick"],
      ["Race weekend", "weekend"],
      ["Championship", "championship"],
      ["Time trial", "trial"],
      ["Garage", "garage"],
      ["Credits", "credits"],
    ]) {
      await g.ok(label);
      await g.on(id, `menu: ${label}`);
      await g.picture(`menu-${id}`);
      await g.press("Escape");
      await g.on("main", `menu: back from ${label}`);
    }
    await g.ok("Learn to play");
    await g.on("", "learn to play: on the road");
    const card = (n) => g.page.getByText(`${n} of 9`).isVisible();
    for (let n = 1; n <= 9; n++) {
      check(await card(n), `learn to play: step ${n}`);
      if (n === 1) await g.picture("lesson");
      await g.press("Enter");
    }
    // The button after the last step begins a race.
    await g.press("Enter");
    check(!(await g.page.locator(".coach").count()), "learn to play: ends in a race");
    // A race that is stopped and begun anew, and left.
    await g.press("Escape");
    await g.on("pause", "pause");
    await g.ok("Quit");
    await g.ok("Quick race");
    await g.set("Laps", 3);
    await g.set("Weather", "Rain");
    await g.ok("Start");
    await g.drive("beginner", { seconds: 45, key: "Escape" });
    await g.on("pause", "pause in a quick race");
    await g.picture("pause");
    await g.ok("Restart from your grid place");
    // The display is written once in a few frames.
    await g.frames(5);
    check((await g.text("[data-place]")) === "P10", "restart: tenth on the grid again");
    const wet = await g.drive("beginner");
    check(
      wet.flagged && wet.seen.compounds.some((c) => c > 2),
      "rain race: on wet tyres to the flag",
    );
    await g.on("result", "rain race: result");
  },

  /** Qualifying, then a race in a shower with a stop for other tyres. */
  async weekend(context) {
    const g = await sit(context);
    await g.press("Escape");
    await g.ok("Quit");
    await g.ok("Race weekend");
    await g.set("Laps", 5);
    await g.set("Opponents", "Amateur");
    await g.set("Weather", "Shower");
    await g.set("Start tyre", "Soft");
    await g.ok("Car setup");
    await g.on("setup", "weekend: the setup");
    await g.set("Ready-made", "Corners");
    await g.picture("setup");
    await g.set("Rear wing", "High");
    check((await g.value("Ready-made")) === "Your own", "setup: changed, it is one's own");
    await g.press("Escape");
    await g.on("weekend", "setup: back to the weekend");
    await g.ok("Start qualifying");
    await g.on("", "qualifying: on the road");
    const lap = await g.drive("casual");
    check(
      lap.flagged && lap.seen.compounds[0] === 0,
      "qualifying: over after a lap, on soft tyres",
    );
    await g.on("grid", "qualifying: the grid");
    let mine = (await g.rows()).findIndex((r) => r.own) + 1;
    if (mine === 20) {
      await g.ok("Qualify again");
      await g.drive("beginner");
      await g.on("grid", "qualifying: the grid again");
      mine = (await g.rows()).findIndex((r) => r.own) + 1;
    }
    const row = (await g.rows())[mine - 1];
    check(row.cells[3] !== "No time", `qualifying: P${mine}, ${row.cells[3]}`);
    await g.picture("weekend-grid");
    await g.ok("Start race");
    await g.skip();
    await g.frames(8);
    const from = await g.text("[data-place]");
    check(from === `P${mine}`, `race: starts from the place earned, ${from}`);
    const early = await g.drive("casual", { laps: 2, key: "Escape" });
    await g.on("pause", "race: pause");
    await g.set("Stop tyres", "Inter");
    await g.picture("weekend-pause");
    await g.ok("Box this lap");
    await g.on("", "race: goes on after the call");
    check((await g.text(".ps-toast")).includes("inter"), "race: the call is said");
    const race = await g.drive("casual");
    check(
      [1, 2, 3, 4].every((p) => race.seen.pits.includes(p)),
      "race: called, lane, box, out",
    );
    check(race.seen.compounds.includes(3), "race: on inter tyres after the stop");
    check(Math.max(early.seen.wet, race.seen.wet) > 0.1, "race: the road was wet");
    await g.on("result", "race: result");
    await g.picture("weekend-result");
    await g.ok("Continue");
    await g.on("main", "race: menu");
  },

  /** A championship over its rounds, kept over a reload. */
  async season(context) {
    const POINTS = [30, 24, 20, 17, 14, 12, 10, 8, 6, 4, 2, 1];
    const g = await sit(context);
    await g.press("Escape");
    await g.ok("Quit");
    await g.ok("Championship");
    await g.set("Opponents", "Rookie");
    let points = 0;
    // As many as `CIRCUITS`; `ROUNDS=1` for the first alone.
    const rounds = Number(process.env.ROUNDS ?? 15);
    for (let round = 0; round < rounds; round++) {
      const says = (what) => `championship, round ${round + 1}: ${what}`;
      await g.ok("Start round");
      await g.on("round", says("round"));
      if (round) await g.travel(round, () => g.ok("Start qualifying"));
      else await g.ok("Start qualifying");
      await g.on("", says("qualifying"));
      await g.drive("quick");
      await g.on("grid", says("the grid"));
      await g.ok("Start race");
      await g.skip();
      const race = await g.drive("quick", { seconds: 1500 });
      check(race.flagged, says("race to the flag"));
      await g.on("result", says("result"));
      const own = (await g.rows()).findIndex((r) => r.own) + 1;
      await g.ok("Continue");
      await g.on("standings", says("standings"));
      points += POINTS[own - 1] ?? 0;
      const got = Number((await g.rows()).find((r) => r.own).cells[3]);
      check(got === points, says(`P${own}, ${got} points in all`));
      if (round + 1 < rounds) await g.ok("Continue");
    }
    await g.picture("season-trophy");
    await g.page.close();
    const again = await sit(context);
    await again.press("Escape");
    await again.ok("Quit");
    await again.ok("Championship");
    const kicker = await again.text(".ps-kicker");
    const kept = rounds < 15 ? `Round ${rounds + 1} of 15` : "Season complete";
    check(kicker.startsWith(kept), `championship: kept over a reload, "${kicker}"`);
  },

  /** Laps against the own ghost, and the ghost again after a reload. */
  async trial(context) {
    const g = await sit(context);
    await g.press("Escape");
    await g.ok("Quit");
    await g.ok("Time trial");
    await g.ok("Start");
    const first = await g.drive("casual", { laps: 2 });
    check((await g.text("[data-best]")) !== "--.---", "trial: a best lap");
    check(!first.seen.says.some((s) => s.startsWith("Chequered")), "trial: no flag");
    const faster = await g.drive("quick", { laps: 1, seconds: 100 });
    check(faster.seen.delta, "trial: the difference to the ghost");
    await g.drive("casual", { laps: 9, seconds: 20 });
    await g.picture("trial-ghost");
    await g.press("KeyT");
    await g.frames(12);
    const four = g.page.locator(".tv .four > div");
    check((await four.first().isVisible()) && (await four.count()) === 4, "trial: page of the car");
    const before = await g.text("[data-balance]");
    await g.press("Digit2");
    await g.frames(12);
    const after = await g.text("[data-balance]");
    check(parseFloat(after) > parseFloat(before), `trial: brakes ${before}, then ${after}`);
    await g.picture("trial-car");
    await g.press("Digit1");
    await g.press("KeyT");
    await g.frames(12);
    check(!(await four.first().isVisible()), "trial: page of the car put away");
    await g.press("Escape");
    await g.on("pause", "trial: pause");
    await g.ok("Your last lap");
    await g.on("lap", "trial: the last lap as lines");
    const place = await g.text(".ps-pick .ps-value");
    // The quick lap after the casual one: won somewhere for sure, and maybe lost nowhere.
    await g.ok("Where you won most");
    const there = await g.text(".ps-pick .ps-value");
    check(place !== there, `trial: most won at ${there}`);
    await g.picture("lap");
    await g.press("Escape");
    await g.on("pause", "trial: back from the lap");
    await g.ok("Quit");
    await g.ok("Time trial");
    const says = await g.text(".ps-line");
    check(/Best lap 1:\d\d/.test(says), `trial: ${says}`);
    await g.picture("trial-medal");
    await g.page.close();
    const again = await sit(context);
    await again.press("Escape");
    await again.ok("Quit");
    await again.ok("Time trial");
    check((await again.text(".ps-line")) === says, "trial: best lap kept over a reload");
    await again.ok("Start");
    const lap = await again.drive("casual", { laps: 9, seconds: 30 });
    check(lap.seen.delta, "trial: the ghost is there after a reload, from the first lap");
    await again.picture("trial-ghost-again");
  },

  /** Another team, number and helmet while the page runs, and every help off. */
  async garage(context) {
    const g = await sit(context);
    await g.drive("casual", { seconds: 6 });
    await g.picture("garage-before");
    await g.press("Escape");
    await g.ok("Quit");
    await g.ok("Garage");
    const team = "Verdigris";
    await g.set("Team", team);
    await g.set("Car number", 12);
    await g.set("Helmet", "4 of 8");
    await g.picture("garage");
    await g.set("Kind of driving", "Simulation");
    check((await g.value("Anti-lock")) === "Off", "garage: simulation takes every help away");
    check((await g.value("Damage and fuel")) === "Real", "garage: and damage is real");
    await g.picture("garage-simulation");
    await g.set("Kind of driving", "Usual help");
    await g.ok("Show it your wheel");
    await g.frames(3);
    check((await g.text(".ps-toast")).includes("No wheel"), "garage: no wheel, and it says so");
    // One with its steering on axis 3 and its pedals on 0 and 1.
    await g.page.evaluate(() => {
      const wheel = { id: "MOZA R9 Base", mapping: "", axes: [1, 1, 0, 0.01], buttons: [] };
      globalThis.wheel = wheel;
      navigator.getGamepads = () => [wheel];
    });
    await g.frames(3);
    await g.ok("Show it your wheel");
    await g.on("wheel", "garage: the wheel is asked for");
    await g.picture("garage-wheel");
    for (const [axis, there, rest] of [
      [3, 0.5, 0.01],
      [0, -1, 1],
      [1, -1, 1],
    ])
      for (const to of [there, rest]) {
        await g.page.evaluate(([i, v]) => (globalThis.wheel.axes[i] = v), [axis, to]);
        await g.frames(3);
      }
    await g.on("garage", "garage: wheel and pedals shown, back again");
    const saved = await g.page.evaluate(() => JSON.parse(localStorage["purple.feel"]).wheel);
    check(
      [saved?.steer.axis, saved?.throttle.axis, saved?.brake.axis].join() === "3,0,1",
      "garage: and the axes are kept",
    );
    await g.page.evaluate(() => (navigator.getGamepads = () => []));
    await g.press("Escape");
    await g.ok("Quick race");
    await g.ok("Start");
    await g.drive("casual", { seconds: 6 });
    await g.picture("garage-after");
    for (const name of ["cockpit", "pod", "nose"]) {
      await g.press("KeyC");
      await g.picture(`camera-${name}`);
    }
    await g.press("Escape");
    await g.ok("Quit");
    await g.ok("Garage");
    check((await g.value("Team")) === team, `garage: ${team} is kept`);
    if (thumbs) return;
    // Every row takes a step to the right and back again.
    const count = await g.page.locator(".ps-pick").count();
    let stuck = "";
    for (let i = 0; i < count; i++) {
      const before = await g.focused();
      await g.page.keyboard.press("ArrowRight");
      let after = await g.focused();
      if (after.value !== before.value) await g.page.keyboard.press("ArrowLeft");
      else {
        await g.page.keyboard.press("ArrowLeft");
        after = await g.focused();
        if (after.value === before.value) stuck += ` ${before.label}`;
        await g.page.keyboard.press("ArrowRight");
      }
      if ((await g.focused()).value !== before.value) stuck += ` ${before.label} (back)`;
      await g.page.keyboard.press("ArrowDown");
    }
    check(stuck === "", `garage: all ${count} choices move and come back${stuck}`);
  },
};

const wanted = process.argv.slice(3);
try {
  for (const name of wanted.length > 0 ? wanted : Object.keys(PARTS)) {
    const context = thumbs
      ? (await phonePage(browser, { dpr: 2, dry: true })).context()
      : await browser.newContext({ viewport: { width: 960, height: 540 } });
    const from = Date.now();
    console.log(`-- ${name}`);
    await PARTS[name](context).catch((e) => check(false, `${name}: ${e}`));
    console.log(`     ${Math.round((Date.now() - from) / 1000)} s`);
    await context.close();
  }
} finally {
  await browser.close();
  await server.close();
}
if (errors.length > 0) {
  console.error(["", ...new Set(errors)].slice(0, 20).join("\n"));
  process.exit(1);
}
