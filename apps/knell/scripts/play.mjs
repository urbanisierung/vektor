// Plays in a headless browser by real keys: the title, settings, the way down, every fight and door to the last bell, a cradle, a break,
// the choice, an end; then the toll of the day. A computer player says what it wants, and the page gets it as keys and a turned mouse.
//   pnpm --filter @vektor/knell build && pnpm --filter @vektor/knell play [out/]
// Drawn are only its pictures, and those only with a folder to put them in. FAR=osmund: only as far as that bell.
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { preview } from "vite-plus";
import { launch, mute } from "./browser.mjs";

const out = process.argv[2] && resolve(process.env.INIT_CWD ?? ".", process.argv[2]);
if (out) mkdirSync(out, { recursive: true });
const [width, height] = (process.env.SIZE ?? "960x540").split("x").map(Number);
const { FAR = "ashlar" } = process.env;
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failures.push(what);
};
const server = await preview({ root: process.cwd(), preview: { port: 0 } });
const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(30_000);
  page.on("pageerror", (e) => failures.push(String(e)));
  page.on("console", (m) => m.type() === "error" && failures.push(m.text()));
  await page.addInitScript(mute);
  await page.goto(`${server.resolvedUrls.local[0]}?tour&tier=${out ? "medium" : "low"}&texels=${process.env.TEXELS ?? 64}`); // prettier-ignore
  await page.waitForFunction(() => window.tour, null, { polling: 100, timeout: 180_000 });
  await page.waitForFunction(() => !document.querySelector(":is(#start, #loading):not([hidden])"), null, { polling: 200, timeout: 180_000 }); // prettier-ignore
  let shots = 0;
  const picture = async (name) => {
    if (!out) return;
    await page.evaluate(async () => {
      const { session } = window.tour;
      const { hold } = session;
      session.hold = true;
      window.drawing = true;
      for (let k = 0; k < 4; k++) await new Promise(requestAnimationFrame);
      // The canvas keeps the last one; more of them would starve the screenshot.
      window.drawing = false;
      await window.device.queue.onSubmittedWorkDone();
      await new Promise((done) => setTimeout(done, 1500)); // until it is on the page, too
      session.hold = hold;
    });
    await page.screenshot({
      path: `${out}/${String(++shots).padStart(2, "0")}-${name}.png`,
      timeout: 120_000,
    });
  };
  const world = (read) =>
    page.evaluate((code) => new Function("w", `return ${code}`)(window.tour.sim.world), read);
  const button = (name) => page.getByRole("button", { name, exact: true });

  await picture("title");
  await button("Settings").click();
  await page.getByText("Up looks down").click();
  await picture("settings");
  await page.getByText("Up looks down").click();
  await page.keyboard.press("Escape");
  await button("Keys").click();
  await picture("keys");
  await button("Close").click();
  await button("Go down").click();
  await picture("voices");
  await page.getByRole("button", { name: "True bells" }).click();
  check(await page.locator(".menu").isHidden(), "the way down begins");
  const z = await world("w.z");
  await page.keyboard.down("KeyW");
  // The first frames may take their time.
  await page.waitForFunction((from) => Math.abs(window.tour.sim.world.z - from) > 0.8, z, { timeout: 15_000 }); // prettier-ignore
  check(true, "W walks");
  await page.keyboard.down("Space");
  await page.waitForFunction(() => window.tour.sim.world.act === "dodge", null, { timeout: 5000 });
  check(true, "Space dodges");
  await page.keyboard.up("Space");
  await page.keyboard.up("KeyW");
  await page.waitForTimeout(700);
  await page.keyboard.press("KeyJ", { delay: 90 });
  check((await world("w.act")) === "swing", "J strikes");
  await page.waitForTimeout(900);
  await picture("stair");
  await page.keyboard.press("Escape");
  const tick = await world("w.p.time");
  await page.waitForTimeout(300);
  check((await world("w.p.time")) === tick, "in a break the time stands still");
  check(
    await page.getByText("Everything is kept").isVisible(),
    "and it says that everything is kept",
  );
  await picture("break");
  await page.keyboard.press("Escape");
  check(await page.locator(".menu").isHidden(), "Esc goes on");

  // From here the page's own loop waits, and its ticks are counted here.
  await page.evaluate(() => {
    const { tour } = window;
    const { sim, eye, SKILLS, Pilot, Traveller } = tour;
    tour.session.hold = true;
    const held = new Set();
    const KEYS = [["KeyJ", 1], ["KeyK", 2], ["KeyE", 4], ["Space", 8], ["ShiftLeft", 16], ["KeyF", 32], ["KeyR", 64], ["KeyQ", 128], ["KeyC", 256], ["Tab", 512], ["KeyX", 1024]]; // prettier-ignore
    const key = (code, down) => {
      if (held.has(code) === down) return;
      if (down) held.add(code);
      else held.delete(code);
      window.dispatchEvent(new KeyboardEvent(down ? "keydown" : "keyup", { code, bubbles: true }));
    };
    tour.release = () => {
      for (const code of held) key(code, false);
    };
    tour.bot = null;
    /** What the player wants becomes keys, and they count from the next tick on. */
    sim.before = () => {
      const { world: now } = sim;
      const { bot } = tour;
      if (!bot || now.resting || now.over || now.choosing) return;
      const { input } = now;
      const keys = { ...input };
      if (bot.legs) bot.think();
      else bot.think(null);
      const far = Math.hypot(input.x, input.z);
      key("KeyW", far > 0.25);
      if (far > 0.25) eye.yaw = Math.atan2(-input.x, -input.z);
      const slow = far > 0.25 && far < 0.7;
      for (const [code, bit] of KEYS)
        key(code, (input.buttons & bit) !== 0 && !(bit === 16 && slow));
      Object.assign(input, keys);
    };
    tour.travel = (seed) => {
      const t = new Traveller(sim.world, SKILLS.good, seed);
      t.legs ??= true;
      tour.bot = t;
    };
    tour.fight = (seed) => (tour.bot = new Pilot(sim.world, SKILLS.good, seed));
    /** Goes on until the page wants something, or for so many ticks. */
    tour.go = (ticks, until) => {
      const stop = until ? new Function("w", `return ${until}`) : () => false;
      for (let i = 0; i < ticks; i++) {
        if (tour.session.paused) return "menu";
        if (stop(sim.world)) return "there";
        tour.tick();
      }
      return "on";
    };
  });
  await page.evaluate(() => window.tour.travel(3));
  const seen = new Set();
  let cradles = 0;
  const began = Date.now();
  while (!(await world(`w.choosing || w.p.stilled.includes("${FAR}")`))) {
    const why = await page.evaluate(() =>
      window.tour.go(900, "w.boss && !window.seen?.has(w.boss)"),
    );
    const state = await page.evaluate(() => {
      const { world: w } = window.tour.sim;
      window.seen ??= new Set();
      if (w.boss) window.seen.add(w.boss);
      return { boss: w.boss, falls: w.p.falls, min: w.p.time / 3600, leg: window.tour.bot.leg, still: w.p.stilled.length }; // prettier-ignore
    });
    if (state.boss && !seen.has(state.boss)) {
      seen.add(state.boss);
      await page.evaluate(() => window.tour.go(260));
      await picture(state.boss);
      console.log(`     ${state.boss} after ${state.min.toFixed(1)} min, ${state.falls} falls`);
    }
    if (why === "menu") {
      await page.evaluate(() => window.tour.release());
      if (!(await page.locator(".menu.cradle").isVisible())) break;
      cradles++;
      if (cradles === 2) await picture("cradle");
      const cast = page.getByRole("button", { name: /^Cast/ });
      if (cradles <= 3 && (await cast.first().isEnabled())) {
        const steps = "Object.values(w.p.stats).reduce((a, b) => a + b, 0)";
        const before = await world(steps);
        await cast.first().click();
        if (before === 0) check((await world(steps)) === 1, "bronze is cast at a cradle");
      }
      // What it would buy, and where it goes next.
      await page.evaluate(() => window.tour.bot.think());
      await button("Get up").click();
    }
    if (state.min > 150 || Date.now() - began > 520_000) break;
  }
  const end = await world("({ time: w.p.time, falls: w.p.falls, stills: w.p.stills, stilled: w.p.stilled })"); // prettier-ignore
  check(end.stilled.includes(FAR), `${FAR} is still, by keys, after ${Math.round(end.time / 3600)} min and ${end.falls} falls, ${end.stills} tolls stilled`); // prettier-ignore
  check(cradles > 0, `${cradles} rests at cradles`);
  if (FAR === "ashlar" && failures.length === 0) {
    for (let i = 0; i < 20 && !(await page.getByRole("heading", { name: "The First Bell hangs still" }).isVisible()); i++) await page.evaluate(() => window.tour.go(300)); // prettier-ignore
    await page.evaluate(() => window.tour.release());
    await picture("choice");
    await page.getByRole("button", { name: "Ring it" }).click();
    await page.evaluate(() => (window.tour.bot = null));
    for (let i = 0; i < 4; i++) {
      await page.evaluate(() => window.tour.go(40));
      if (i === 0) await picture("end");
      await page.keyboard.press("KeyF");
    }
    await button("To the title").waitFor();
    await picture("ended");
    await button("To the title").click();
    check(await button("Go down again, deeper").isVisible(), "there is a deeper way");
    check(await button("Full peal").isVisible(), "the full peal is open");
  } else {
    await page.evaluate(() => (window.tour.session.hold = false));
    await page.keyboard.press("Escape");
    await button("Leave it for today").click();
    check(await button("Go on").isVisible(), "it can be gone on with");
  }
  await button("Toll of the day").click();
  await picture("day");
  await button("Ring in").click();
  await page.evaluate(() => {
    window.tour.session.hold = true;
    window.tour.fight(5);
    window.tour.go(400);
  });
  await picture("day-fight");
  for (let i = 0; i < 60 && !(await world("w.over")); i++) await page.evaluate(() => window.tour.go(900)); // prettier-ignore
  await page.evaluate(() => {
    window.tour.release();
    window.tour.go(400);
  });
  await button("Once more").waitFor();
  await picture("day-results");
  const kept = await page.evaluate(() => Object.entries(localStorage).find(([k]) => k.startsWith("knell"))?.[1]); // prettier-ignore
  check(
    Object.keys(JSON.parse(kept ?? "{}").days ?? {}).length === 1,
    "the toll of the day is written down",
  );
} catch (e) {
  failures.push(String(e));
} finally {
  await browser.close();
  await server.close();
}
if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}
