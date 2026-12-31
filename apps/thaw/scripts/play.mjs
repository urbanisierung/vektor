// Plays in a headless browser by real keys: title, panes, a break, whole halls one after the other, a reload in between, the way back,
// the unhurried hour, a trial, the climb, and the way out of the heart. The keys for a hall are found in the rules alone, then pressed.
//   pnpm --filter @vektor/thaw build && pnpm --filter @vektor/thaw play [out/]
// Drawn are only its pictures, and those only with a folder to put them in. HALLS=12 plays the palace whole, else four halls of it.
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { createServer, preview } from "vite-plus";
import { launch, mute } from "./browser.mjs";

const out = process.argv[2] && resolve(process.env.INIT_CWD ?? ".", process.argv[2]);
if (out) mkdirSync(out, { recursive: true });
const HALLS = Number(process.env.HALLS ?? 4);
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failures.push(what);
};
const rules = await createServer({ server: { middlewareMode: true, ws: false, hmr: false }, appType: "custom", logLevel: "error", configFile: false }); // prettier-ignore
const { hallOf } = await rules.ssrLoadModule("/src/core/halls.ts");
const { World } = await rules.ssrLoadModule("/src/core/world.ts");
const { cross } = await rules.ssrLoadModule("/src/core/bot.ts");
const { towerOf } = await rules.ssrLoadModule("/src/core/climb.ts");
const { solve } = await rules.ssrLoadModule("/src/core/solve.ts");
const server = await preview({ root: process.cwd(), preview: { port: 0 } });
const browser = await launch();
const CODES = [[1, "KeyD"], [2, "KeyA"], [4, "KeyW"], [8, "KeyS"], [16, "Space"], [32, "ShiftLeft"], [64, "KeyE"], [128, "KeyJ"], [256, "KeyK"]]; // prettier-ignore
const goal = (hall) => hall.things.findIndex((t) => t.kind === "exit" || t.kind === "eskil");
try {
  const context = await browser.newContext({ viewport: { width: 960, height: 540 } });
  const load = async () => {
    const page = await context.newPage();
    page.setDefaultTimeout(60_000);
    page.on("pageerror", (e) => failures.push(String(e)));
    page.on("console", (m) => m.type() === "error" && failures.push(m.text()));
    await page.addInitScript(mute);
    await page.goto(
      `${server.resolvedUrls.local[0]}?tour&tier=${out ? "medium" : "low"}&texels=64`,
    );
    await page.waitForFunction(() => window.tour, null, { polling: 100, timeout: 180_000 });
    await page.waitForFunction(() => !document.querySelector(":is(#start, #loading):not([hidden])"), null, { polling: 100, timeout: 180_000 }); // prettier-ignore
    // From here on the rules make a step only when it is asked for.
    await page.evaluate(() => {
      const { sim } = window.tour;
      const step = sim.step.bind(sim);
      window.steps = 0;
      sim.step = () => {
        // One world may be let go on by itself, until she is out of it.
        if (window.steps <= 0 && window.loose !== sim.world) return;
        window.steps--;
        step();
      };
      sim.timeScale = 6;
    });
    return page;
  };
  let page = await load();
  let shots = 0;
  const picture = async (name) => {
    if (!out) return;
    await page.evaluate(async () => {
      window.drawing = true;
      for (let k = 0; k < 4; k++) await new Promise(requestAnimationFrame);
      // The canvas keeps its last picture, and the browser has time to take it.
      window.drawing = false;
    });
    await page.screenshot({ path: `${out}/${String(++shots).padStart(2, "0")}-${name}.png` });
  };
  const button = (name) => page.getByRole("button", { name });
  const world = (read) => page.evaluate((code) => new Function("w", `return ${code}`)(window.tour.sim.world), read); // prettier-ignore
  const playing = (hall) => page.waitForFunction((id) => !window.tour.session.paused && (!id || window.tour.sim.world.hall.id === id), hall, { polling: 50, timeout: 120_000 }); // prettier-ignore
  const held = new Set();
  const hold = async (bits) => {
    for (const [bit, code] of CODES) {
      if (bits & bit && !held.has(code)) {
        await page.keyboard.down(code);
        held.add(code);
      } else if (!(bits & bit) && held.has(code)) {
        await page.keyboard.up(code);
        held.delete(code);
      }
    }
  };
  /** Presses a way, `ticks` of the rules at a time; at `half` something else is done in between. */
  const press = async (keys, half) => {
    for (const [i, [bits, ticks]] of keys.entries()) {
      await hold(bits);
      await page.evaluate((n) => new Promise((done) => {
        // Two frames, so that the hands have been read.
        requestAnimationFrame(() => requestAnimationFrame(() => {
          window.steps = n;
          const wait = () => (window.steps > 0 ? requestAnimationFrame(wait) : done());
          wait();
        }));
      }), ticks); // prettier-ignore
      if (half && i === Math.floor(keys.length / 2)) await half();
    }
    await hold(0);
  };
  /** Lets her walk out. */
  const free = () => page.evaluate(() => (window.loose = window.tour.sim.world));
  const freeze = () => page.evaluate(() => (window.steps = 0));
  const run = () => page.evaluate(() => ({ ...window.tour.sim.world.run }));
  /** The way through the hall that is on screen, from its beginning. */
  const through = async (half) => {
    const id = await world("w.hall.id");
    const from = new World(hallOf(id), await run());
    const found = cross(from, goal(from.hall));
    if (!found) throw new Error(`no way through ${id}`);
    await press(found.keys, half);
    const there = await world("[w.left, w.hero.x]");
    check(there[0] === found.world.left && Math.abs(there[1] - found.world.hero.x) < 0.01, `${id}: ${(found.ticks / 60).toFixed(0)} s, out by the door that the rules said`); // prettier-ignore
  };

  /** Clicks panes away until one plays. */
  const past = () =>
    page.waitForFunction(() => {
      document.querySelector(".frost:not([hidden])")?.click();
      return !window.tour.session.paused;
    }, null, { polling: 100, timeout: 120_000 }); // prettier-ignore

  await picture("title");
  await button("Settings").click();
  await picture("settings");
  await button("Back").click();
  await button("Keys").click();
  await picture("keys");
  await button("Close").click();
  await button("Set out").click();
  await page.locator(".frost:not([hidden])").waitFor();
  await page.waitForTimeout(3000);
  await picture("pane");
  await past();
  await playing("gate");
  check(true, "the panes lead to the gate house");
  await picture("gate");
  await through(async () => {
    await page.keyboard.press("Escape");
    await button("Go on").waitFor();
    const before = await world("w.tick");
    await page.evaluate(() => (window.steps = 60));
    await page.waitForTimeout(400);
    check((await world("w.tick")) === before, "in a break the hour stands still");
    await freeze();
    await picture("pause");
    await page.keyboard.press("Escape");
    await playing("gate");
  });
  await free();
  let last = "gate";
  for (let i = 1; i < HALLS && last !== "heart"; i++) {
    await page.waitForFunction((id) => window.tour.sim.world.hall.id !== id, last, { polling: 50, timeout: 120_000 }); // prettier-ignore
    await freeze();
    await past();
    await freeze();
    last = await world("w.hall.id");
    check((await world("w.tick")) === 0, `into ${last} at minute ${(await world("w.minute")).toFixed(1)}`); // prettier-ignore
    await picture(last);
    if (i === 2) {
      const minute = await world("w.minute");
      await page.keyboard.press("Escape");
      await button("Save and leave").click();
      await page.close();
      page = await load();
      held.clear();
      await button("Go on").click();
      await playing(last);
      check(Math.abs((await world("w.minute")) - minute) < 0.01, "after a reload one goes on in the same hall at the same minute"); // prettier-ignore
    }
    await through();
    await free();
  }
  if (last === "heart") {
    await page.locator(".frost:not([hidden])").waitFor();
    await page.locator(".frost").click({ position: { x: 90, y: 60 } });
    await button("To the door").waitFor();
    check(true, "Eskil is free, and the end has a name");
    await picture("ending");
    await button("To the door").click();
  } else {
    await page.waitForFunction((id) => window.tour.sim.world.hall.id !== id, last, { polling: 50, timeout: 120_000 }); // prettier-ignore
    await playing();
    await freeze();
    await page.keyboard.press("Escape");
    await page.getByText("Back to an earlier hall").click();
    await page.locator(".hall", { hasText: "The Gate House" }).click();
    await playing("gate");
    check((await world("w.minute")) < 0.1, "one may go back to the gate, and its minute");
    await page.keyboard.press("Escape");
    await button("Save and leave").click();
  }
  await button("The unhurried hour").click();
  await page.getByLabel("Minute").fill("50");
  await picture("unhurried");
  await page.locator(".hall").first().click();
  await playing("gate");
  check((await world("w.minute")) === 50 && !(await run()).runs, "in the unhurried hour the clock stands at minute 50"); // prettier-ignore
  await picture("gate-late");
  await page.keyboard.press("Escape");
  await button("Leave").click();
  await button("Against the clock").click();
  await picture("trials");
  await page.locator(".hall").first().click();
  await playing("gate");
  await freeze();
  await through();
  await free();
  await button("Once more").waitFor();
  check((await page.locator(".total").innerText()).includes(":"), "a trial ends with its time");
  await picture("trial");
  await button("To the door").click();
  await freeze();
  await button("Climb of the day").click();
  await playing("tower");
  const day = await page.evaluate(() => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-"); }); // prettier-ignore
  const tower = towerOf(day);
  const first = solve(new World(tower.hall, await run()), tower.posts[0]);
  await press(first.keys);
  check(
    (await world("w.hero.y")) === tower.posts[0].y,
    "the first floor of today's tower is climbed",
  );
  await picture("tower");
} catch (e) {
  failures.push(String(e?.stack ?? e));
} finally {
  await browser.close();
  await server.close();
  await rules.close();
}
if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}
