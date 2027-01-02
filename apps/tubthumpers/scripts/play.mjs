// Plays in a headless browser by real keys: menu, a match with a goal shown again, a break, the results, a drill, the boathouse, two
// players, and whether all of it is still there after a reload.
//   pnpm --filter @vektor/tubthumpers build && pnpm --filter @vektor/tubthumpers play [out/]
// Drawn are only its pictures, and those only with a folder to put them in: software rendering is slow. Two or three minutes.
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
try {
  const context = await browser.newContext({ viewport: { width, height } });
  const load = async () => {
    const page = await context.newPage();
    page.setDefaultTimeout(150_000);
    page.on("pageerror", (e) => failures.push(String(e)));
    page.on("console", (m) => m.type() === "error" && failures.push(m.text()));
    await page.addInitScript(mute);
    // The first frames work out the light of sky and lamps: for pictures those have to be real.
    if (out) await page.addInitScript(() => void (window.drawing = true));
    await page.goto(`${server.resolvedUrls.local[0]}?tour&tier=${out ? "medium" : "low"}&texels=${process.env.TEXELS ?? 64}`); // prettier-ignore
    await page.waitForFunction(() => window.tour, null, { polling: 100, timeout: 200_000 });
    await page.locator(".loading").waitFor({ state: "detached" });
    if (out) {
      await page.evaluate(() => window.tour.engine.ready());
      await page.evaluate(() => void (window.drawing = false));
    }
    return page;
  };
  let page = await load();
  let shots = 0;
  const picture = async (name) => {
    if (!out) return;
    await page.evaluate(async () => {
      const { session } = window.tour;
      session.hold = true;
      window.drawing = true;
      for (let k = 0; k < 4; k++) await new Promise(requestAnimationFrame);
      session.hold = false;
    });
    await page.screenshot({
      path: `${out}/${String(++shots).padStart(2, "0")}-${name}.png`,
      timeout: 150_000,
    });
    await page.evaluate(() => (window.drawing = false));
  };
  const world = (read) =>
    page.evaluate((code) => new Function("w", `return ${code}`)(window.tour.sim.world), read);
  const until = (code, timeout = 60_000) =>
    page.waitForFunction((c) => new Function("w", `return ${c}`)(window.tour.sim.world), code, { polling: 50, timeout }); // prettier-ignore
  const button = (name, exact = false) => page.getByRole("button", { name, exact });
  const speed = (times) => page.evaluate((n) => (window.tour.sim.timeScale = n), times);
  /** Somebody who knows how to play says which keys; they are pressed for real, until `code` is true. */
  const play = async (who, code, seconds) => {
    await page.evaluate((w) => {
      const { tour } = window;
      const { world: now } = tour.sim;
      tour.hand = w === "pilot" ? new tour.Pilot(tour.drill) : new tour.Mind(now.boats[0], 3, 5);
    }, who);
    const held = new Set();
    const end = Date.now() + seconds * 1000;
    let done = false;
    while (!done && Date.now() < end) {
      const [wanted, over] = await page.evaluate((c) => {
        const { sim, hand } = window.tour;
        const { world: w } = sim;
        const { input } = w.boats[0];
        const real = { ...input };
        hand.think(w);
        const { x, y, hop, thump, boost, skid } = input;
        Object.assign(input, real);
        const keys = [x > 0.3 && "KeyD", x < -0.3 && "KeyA", y > 0.1 && "KeyW", y < -0.1 && "KeyS", hop && "Space", thump && "KeyE", boost && "ShiftLeft", skid && "KeyQ"]; // prettier-ignore
        return [
          sim.halted ? [] : keys.filter(Boolean),
          Boolean(new Function("w", `return ${c}`)(w)),
        ];
      }, code);
      done = over;
      for (const k of held)
        if (!wanted.includes(k)) {
          await page.keyboard.up(k);
          held.delete(k);
        }
      for (const k of wanted) {
        if (!held.has(k)) await page.keyboard.down(k);
        held.add(k);
      }
      await page.waitForTimeout(12);
    }
    for (const k of held) await page.keyboard.up(k);
    return done;
  };

  await picture("menu");
  await button("Keys").click();
  await picture("keys");
  await button("Close").click();
  await button("Set sail").click();
  await until("w.setup.seconds === 120 && w.phase === 'count'");
  await until("w.phase === 'play'");
  const x = await world("w.boats[0].x");
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(900);
  check(
    (await world("w.boats[0].speed")) > 4 && (await world("w.boats[0].x")) > x,
    "W sails ahead",
  );
  await page.keyboard.up("KeyW");
  await page.keyboard.press("Space", { delay: 120 });
  await until("!w.boats[0].held");
  check(true, "Space hops");
  await until("w.boats[0].held");
  await page.keyboard.press("KeyE", { delay: 60 });
  check((await world("w.boats[0].rest")) > 0, "E thumps");
  await page.keyboard.press("Escape");
  await button("Go on").waitFor();
  const tick = await world("w.tick");
  await page.waitForTimeout(300);
  check((await world("w.tick")) === tick, "in a break the water stands still");
  await picture("break");
  await page.keyboard.press("Escape");
  await play("mind", "w.tick > 700", 30);
  await picture("match");
  // As long as it takes: how well keys steer at this few pictures a second is luck.
  await page.evaluate(() => (window.tour.sim.world.clock = 60 * 60 * 9));
  const goals = await play("mind", "w.score[0] + w.score[1] > 0", 300);
  check(goals, "by keys alone somebody scores");
  if (goals) {
    await page.waitForFunction(() => window.tour.sim.halted, null, { polling: 30 });
    check(await page.locator(".again").isVisible(), "the goal is shown again");
    await picture("replay");
    await page.keyboard.press("Space");
    await until("w.phase === 'count'");
    check(true, "Space ends the replay, and it goes on");
  }
  // The end of the match, a little sooner.
  await until("w.phase === 'play'");
  await page.evaluate(() => {
    const { world: w } = window.tour.sim;
    w.score[0] = w.score[1] + 1;
    w.clock = Math.min(w.clock, 240);
  });
  await until("w.phase === 'over'");
  await button("Menu").waitFor();
  await picture("results");
  check(await page.getByText("Won", { exact: true }).first().isVisible(), "the match is won");
  await button("Menu").click();
  await button("Drills").click();
  await picture("drills");
  await page.locator(".card").first().click();
  await until("w.boats[0].kind && w.setup.teams[1].length === 0");
  await page.waitForFunction(() => window.tour.drill?.tick > 10, null, { polling: 50 });
  await play("pilot", "window.tour.drill.done > 4", 60);
  await picture("drill");
  await play("pilot", "window.tour.drill.over", 80);
  await button("All drills").waitFor();
  await picture("medal");
  const best = await page.evaluate(() => JSON.parse(localStorage.tubthumpers).drills.buoys);
  check(best < 45, `a medal by keys, in ${best} s`);
  await button("All drills").click();
  await button("Back").click();
  await button("Boathouse").click();
  await button("Lagoon").click();
  await picture("boathouse");
  check(await button("Tar", true).isDisabled(), "what is not won is closed");
  await button("Done").click();
  await button("Season").click();
  await button("1 against 1").click();
  await page.locator(".league").waitFor();
  await picture("season");
  await button("Set sail").click();
  await until("w.setup.seconds === 180 && w.phase === 'count'", 120_000);
  check(true, "the season begins");
  await page.waitForTimeout(500);
  await page.keyboard.press("Escape");
  await button("Leave the match").click();
  await button("Two players").click();
  await picture("two-menu");
  await button("Against each other").click();
  await until(
    "w.boats.length === 2 && w.boats[0].crew.name === 'One' && w.phase === 'play'",
    90_000,
  );
  const [ax, bx] = await world("[w.boats[0].x, w.boats[1].x]");
  await page.keyboard.down("KeyD");
  await page.keyboard.down("ArrowLeft");
  await page.waitForTimeout(900);
  await picture("two");
  const [ay, by] = await world("[w.boats[0].x, w.boats[1].x]");
  check(ay > ax + 1 && by < bx - 1, "two sail where they point, each by their own keys");
  await page.keyboard.up("KeyD");
  await page.keyboard.up("ArrowLeft");
  await speed(1);
  await page.close();

  page = await load();
  const kept = await page.evaluate(() => window.tour.kept);
  check(kept.matches === 1 && kept.wins === 1 && kept.paint === "lagoon" && kept.season !== null, "after a reload everything is still there"); // prettier-ignore
  check(await button("Paddling Pool, round 1").isVisible(), "and the season waits");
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
