// Plays in a headless browser by real keys: the title, a whole first night to its rosettes, a break, the shed, the book, the garden of
// the day, the endless night, two at one screen (together and against each other), and what is kept after a reload.
//   pnpm --filter @vektor/shortcut build && pnpm --filter @vektor/shortcut play [out/]
// The computer player says which way it would go, the keys are pressed for it. Drawn are only its pictures, and those only with a folder.
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { preview } from "vite-plus";
import { launch, mute } from "./browser.mjs";

const out = process.argv[2] && resolve(process.env.INIT_CWD ?? ".", process.argv[2]);
if (out) mkdirSync(out, { recursive: true });
const [width, height] = (process.env.SIZE ?? "960x540").split("x").map(Number);
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failures.push(what);
};
const server = await preview({ root: process.cwd(), preview: { port: 0 } });
const browser = await launch();
let page;
try {
  const context = await browser.newContext({ viewport: { width, height } });
  const load = async () => {
    const fresh = await context.newPage();
    fresh.setDefaultTimeout(60_000);
    fresh.on("pageerror", (e) => failures.push(String(e)));
    fresh.on("console", (m) => m.type() === "error" && failures.push(m.text()));
    await fresh.addInitScript(mute);
    await fresh.goto(`${server.resolvedUrls.local[0]}?tour&tier=${out ? "medium" : "low"}&texels=${process.env.TEXELS ?? 64}`); // prettier-ignore
    await fresh.waitForFunction(() => window.tour, null, { polling: 100, timeout: 300_000 });
    await fresh.waitForFunction(() => !document.querySelector(":is(#start, #loading):not([hidden])"), null, { polling: 200, timeout: 400_000 }); // prettier-ignore
    return fresh;
  };
  page = await load();
  let shots = 0;
  const picture = async (name) => {
    if (!out) return;
    await page.evaluate(async () => {
      const { session } = window.tour;
      session.hold = true;
      window.drawing = true;
      for (let k = 0; k < 4; k++) await new Promise(requestAnimationFrame);
      // What was drawn last stays on the canvas while the picture is taken.
      window.drawing = false;
    });
    await page.screenshot({ path: `${out}/${String(++shots).padStart(2, "0")}-${name}.png`, timeout: 240_000 }); // prettier-ignore
    await page.evaluate(() => (window.tour.session.hold = false));
  };
  const world = (read) =>
    page.evaluate((code) => new Function("w", `return ${code}`)(window.tour.sim.world), read);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const start = async () => {
    await button("Start the engine").click();
    await page.waitForFunction(() => !window.tour.session.paused, null, { polling: 50 });
  };
  /** Rides by keys until `until` holds or so many seconds are over. */
  const ride = async (until, seconds) => {
    const held = new Set();
    const keep = async (wanted) => {
      for (const k of held) if (!wanted.includes(k)) await page.keyboard.up(k).then(() => held.delete(k)); // prettier-ignore
      for (const k of wanted) if (!held.has(k)) await page.keyboard.down(k).then(() => held.add(k));
    };
    await page.evaluate(() => (window.guide = new window.tour.Bot(window.tour.sim.world)));
    const end = Date.now() + seconds * 1000;
    let done = false;
    while (!done && Date.now() < end) {
      const [over, wanted] = await page.evaluate((code) => {
        const { world: w } = window.tour.sim;
        const { input } = w.mowers[0];
        const real = { ...input };
        window.guide.think();
        const { x: across, y: down, button: lift } = input;
        Object.assign(input, real);
        return [
          new Function("w", `return ${code}`)(w),
          [across > 0 && "KeyD", across < 0 && "KeyA", down > 0 && "KeyS", down < 0 && "KeyW", lift && "Space"].filter(Boolean), // prettier-ignore
        ];
      }, until);
      done = over;
      await keep(done ? [] : wanted);
      await page.waitForTimeout(16);
    }
    await keep([]);
    return done;
  };

  await picture("title");
  await button("First night").click();
  await picture("card");
  await start();
  const x = await world("w.mowers[0].x");
  await page.keyboard.down("KeyD");
  await page.waitForFunction((from) => Math.abs(window.tour.sim.world.mowers[0].x - from) > 1, x, { polling: 30 }); // prettier-ignore
  await page.keyboard.up("KeyD");
  check((await world("w.mown")) > 0, "D rides to the right, and the grass falls");
  await page.keyboard.press("Escape");
  await button("Ride on").waitFor();
  const tick = await world("w.tick");
  await page.waitForTimeout(400);
  check((await world("w.tick")) === tick, "in a break the garden stands still");
  await picture("pause");
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !window.tour.session.paused, null, { polling: 50 });
  await page.keyboard.down("Space");
  await page.waitForFunction(() => window.tour.sim.world.mowers[0].up, null, { polling: 30 });
  await page.keyboard.up("Space");
  check(true, "Space lifts the blades");
  await ride("w.done > 0.5", 90);
  await picture("riding");
  check(await ride("w.phase === 'won'", 240), "the first night is mown by keys");
  await page.locator(".earned .won").first().waitFor();
  await picture("results");
  const next = page.getByRole("button", { name: "Next: Something Rustles" });
  check(await next.isVisible(), "and the next one opens");
  await next.click();
  await page.getByText("New: Fox").waitFor();
  await picture("fox");
  await start();
  check(await ride("w.tick > 600 || w.phase === 'caught'", 60), "the fox's night is ridden");
  await page.keyboard.press("Escape");
  await button("Leave").click();
  await button("Gardens").click();
  await picture("gardens");
  check((await page.locator(".packet:not(:disabled)").count()) >= 2, "two nights stand open");
  await page.evaluate(() => {
    const { kept } = window.tour;
    kept.levels["parterre-2"] = { rosettes: 7, time: 40, points: 10 };
  });
  await page.getByRole("button", { name: /^The shed/ }).click();
  await page.locator(".part").first().getByRole("button", { name: /^Fit/ }).click();
  check((await page.evaluate(() => window.tour.kept.fitted.engine)) === 1, "rosettes pay for a part"); // prettier-ignore
  await picture("shed");
  await button("Back").click();
  await button("Back").click();
  await button("Garden book").click();
  await picture("book");
  await button("Back").click();

  await button("Garden of the day").click();
  await button("Start the engine").waitFor();
  await picture("day");
  await start();
  check(await ride("w.mown > 6", 60), "the garden of the day can be ridden");
  await page.keyboard.press("Escape");
  await button("Leave").click();

  await button("Endless night").click();
  await start();
  check(await ride("w.mown > 6", 60), "and the endless night");
  // Nearly mown, to see the next garden come.
  await page.evaluate(() => {
    const { world: w } = window.tour.sim;
    w.beasts.length = 0;
    const { cell, next: ahead } = w.mowers[0];
    let left = 6;
    for (let c = 0; c < w.cells; c++)
      if (w.long[c] && c !== cell && c !== ahead && w.mown < w.all - left) [w.long[c], w.mown] = [0, w.mown + 1]; // prettier-ignore
  });
  check(await ride("w.phase === 'won'", 90), "one of its gardens is mown to the end");
  await button("On to the next").click();
  await page.getByRole("heading", { name: "Garden 2" }).waitFor();
  check((await world("w.points")) > 0, "the points come along into the second");
  await page.getByRole("button", { name: "Back" }).click();

  await button("Two players").click();
  await picture("two");
  await page.locator(".packet:not(:disabled)").first().click();
  await start();
  await page.keyboard.down("ArrowLeft");
  await page.waitForFunction(() => window.tour.sim.world.mowers[1].speed > 1, null, { polling: 30 }); // prettier-ignore
  await page.keyboard.up("ArrowLeft");
  check((await world("w.mowers[0].speed")) < 0.5, "the arrows move the second mower only");
  await picture("together");
  await page.keyboard.press("Escape");
  await button("Leave").click();

  // One of them is the fox: led by the arrows it goes to the mower until somebody has won.
  await button("Two players").click();
  await button("Against each other").click();
  await page.locator(".packet:not(:disabled)").first().click();
  await start();
  check(await world("w.beasts[0].led && w.mowers.length === 1"), "against each other the first animal is led"); // prettier-ignore
  // The night begins when the mower does.
  const off = async () => {
    await page.keyboard.down("KeyD");
    await page.waitForFunction(() => window.tour.sim.world.phase === "ride", null, { polling: 50 });
    await page.keyboard.up("KeyD");
  };
  await off();
  let last = "";
  for (let i = 0; i < 4000 && (await world("w.catches")) === 0; i++) {
    // The computer looks for the way, the keys are real.
    const key = await page.evaluate(() => {
      const { world: w } = window.tour.sim;
      const [b, m] = [w.beasts[0], w.mowers[0]];
      const at = b.dir < 0 ? b.cell : b.next;
      const ways = [1, w.maze.w, -1, -w.maze.w];
      let [best, least] = [0, 1e9];
      for (let d = 0; d < 4; d++) {
        const far = w.opens(b, at, d) ? w.from[0][at + ways[d]] : -1;
        if (far >= 0 && far < least) [best, least] = [d, far];
      }
      return m.at === at ? "" : ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"][best];
    });
    if (key !== last) {
      if (last) await page.keyboard.up(last);
      if (key) await page.keyboard.down(key);
      last = key;
    }
    await page.waitForTimeout(16);
  }
  if (last) await page.keyboard.up(last);
  check((await world("w.catches")) === 1, "the arrows lead the fox, and it catches the mower"); // prettier-ignore
  await picture("against");
  await page.evaluate(() => (window.tour.sim.world.catches = 2));
  await page.waitForFunction(() => window.tour.sim.world.phase === "ready", null, { polling: 50 });
  await off();
  await page.evaluate(() => {
    const { world: w } = window.tour.sim;
    w.mowers[0].spared = 0;
    w.beasts[0].mode = 0;
    w.beasts[0].stand(w.mowers[0].at);
  });
  await button("Once more").waitFor({ timeout: 60_000 });
  check(await page.getByRole("heading", { name: "The animal wins" }).isVisible(), "after the third catch the animal has won"); // prettier-ignore
  await picture("versus-results");
  await button("Menu").click();
  await page.close();

  page = await load();
  await page.getByRole("button", { name: /^Mow on/ }).waitFor();
  const kept = await page.evaluate(() => JSON.parse(localStorage.shortcut));
  check(kept.levels["parterre-1"].rosettes & 1 && kept.fitted.engine === 1 && kept.met.includes("fox"), "after a reload everything is still there"); // prettier-ignore
} catch (e) {
  failures.push(String(e));
  if (out) await page?.screenshot({ path: `${out}/failed.png` }).catch(() => {});
} finally {
  await browser.close();
  await server.close();
}
if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}
