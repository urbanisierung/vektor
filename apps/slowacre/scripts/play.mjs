// Plays in a headless browser by real keys: the menu, a farm begun, two days on it by walking and one button, the pages, a postcard, a night,
// the page loaded again, and the end of the road.
//   pnpm --filter @vektor/slowacre build && pnpm --filter @vektor/slowacre play [out/]
// Drawn are only its pictures, and those only with a folder to put them in: software rendering is slow. A few minutes.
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
  const base = server.resolvedUrls.local[0];
  const query = `?tour${out ? "&tier=medium" : "&tier=low"}&texels=${process.env.TEXELS ?? 64}`;
  const load = async () => {
    page = await context.newPage();
    page.setDefaultTimeout(60_000);
    page.on("pageerror", (e) => failures.push(String(e)));
    page.on("console", (m) => m.type() === "error" && failures.push(m.text()));
    await page.addInitScript(mute);
    await page.goto(base + query);
    await page.waitForFunction(() => window.tour, null, { polling: 200, timeout: 400_000 });
    await page.locator(".loading").waitFor({ state: "detached", timeout: 400_000 });
  };
  await load();
  let shots = 0;
  const picture = async (name) => {
    if (!out) return;
    await page.evaluate(async () => {
      const { session } = window.tour;
      session.hold = true;
      window.drawing = true;
      // The sky was painted while nothing was drawn: once more.
      window.tour.sim.world.s.hour += 0.03;
      for (let k = 0; k < 6; k++) await new Promise(requestAnimationFrame);
      session.hold = false;
    });
    // On a busy computer a picture may take too long: it is no part of the test.
    await page
      .screenshot({
        path: `${out}/${String(++shots).padStart(2, "0")}-${name}.png`,
        timeout: 120_000,
      })
      .catch(() => console.log(`     no picture of ${name}`));
    await page.evaluate(() => (window.drawing = false));
  };
  const world = (read) =>
    page.evaluate((code) => new Function("w", `return ${code}`)(window.tour.sim.world), read);
  const speed = (times) => page.evaluate((n) => (window.tour.sim.timeScale = n), times);
  const button = (name) => page.getByRole("button", { name }).first();
  /** Holds the keys that lead to a thing, until the hand is over it. */
  const walk = async (kind, wants = "true") => {
    const held = new Set();
    let there = false;
    let was = "";
    let still = 0;
    for (let i = 0; i < 900 && !there; i++) {
      // Eight directions get stuck at a corner now and then: a step aside, as anybody would.
      const at = await world("`${w.me.x.toFixed(1)} ${w.me.z.toFixed(1)}`");
      still = at === was ? still + 1 : 0;
      was = at;
      if (still > 14) {
        for (const k of held) await page.keyboard.up(k);
        held.clear();
        await page.keyboard.press(["KeyA", "KeyS", "KeyD", "KeyW"][i % 4], { delay: 350 });
        still = 0;
      }
      const wanted = await page.evaluate(
        ([k, code]) => {
          const { sim, eye } = window.tour;
          const w = sim.world;
          const right = new Function("w", "t", `return ${code}`);
          const id = Object.keys(w.walkers).find((p) => w.s.friends[p].bond > 0);
          const t = k === "person" ? { ...w.walkers[id], n: Object.keys(w.walkers).indexOf(id) } : w.things.find((o) => o.kind === k && right(w, o)); // prettier-ignore
          if (!t) return null;
          if (w.aim?.kind === k && w.aim.n === t.n) return "there";
          const { x, z } = w.way(t);
          const [s, c] = [Math.sin(eye.yaw), Math.cos(eye.yaw)];
          const [ahead, side] = [x * s + z * c, z * s - x * c];
          return [ahead > 0.38 && "KeyW", ahead < -0.38 && "KeyS", side > 0.38 && "KeyD", side < -0.38 && "KeyA"].filter(Boolean); // prettier-ignore
        },
        [kind, wants],
      );
      if (wanted === null) break;
      there = wanted === "there";
      for (const k of held)
        if (there || !wanted.includes(k)) {
          await page.keyboard.up(k);
          held.delete(k);
        }
      if (there) break;
      for (const k of wanted) {
        if (!held.has(k)) await page.keyboard.down(k);
        held.add(k);
      }
      await page.waitForTimeout(25);
    }
    for (const k of held) await page.keyboard.up(k);
    return there;
  };
  /** As somebody presses who sees that the hand is busy: not again at once. */
  const press = async () => {
    await page.waitForTimeout(450);
    await page.keyboard.press("Space", { delay: 90 });
  };

  await picture("menu");
  await button("Keys").click();
  await picture("keys");
  await button("Close").click();
  await button("Settings").click();
  await picture("settings");
  await button("Back").click();
  await button("Set off").click();
  await page.locator(".menu.letter").waitFor();
  check((await world("w.phase")) === "morning", "a farm begins with a letter in the morning");
  await picture("letter");
  await page.keyboard.press("Space");
  await page.waitForFunction(() => window.tour.sim.world.phase !== "morning");
  check(await page.locator(".menu").isHidden(), "Space gets up");
  await picture("first-day");

  const from = await world("[w.me.x, w.me.z]");
  await page.keyboard.down("KeyS");
  await page
    .waitForFunction(([x, z]) => {
      const { me } = window.tour.sim.world;
      return Math.hypot(me.x - x, me.z - z) > 1;
    }, from)
    .catch(() => {});
  await page.keyboard.up("KeyS");
  const to = await world("[w.me.x, w.me.z]");
  check(Math.hypot(to[0] - from[0], to[1] - from[1]) > 1, "S walks");
  await page.keyboard.press("Escape");
  const hour = await world("w.s.hour");
  await page.waitForTimeout(400);
  check((await world("w.s.hour")) === hour, "in a break the day stands still");
  await page.keyboard.press("Escape");

  check(await walk("bed", "!w.bed(t.n).crop"), "the keys lead to an empty bed");
  await press();
  check((await world("w.s.plates.flatMap((p) => p.beds).filter((b) => b.crop).length")) > 0, "Space sows"); // prettier-ignore
  if ((await world("w.s.can")) === 0) {
    await walk("barrel");
    await press();
  }
  await walk("bed", "w.bed(t.n).crop && !w.bed(t.n).wet");
  await press();
  check((await world("w.s.plates.flatMap((p) => p.beds).filter((b) => b.wet).length")) > 0, "Space waters"); // prettier-ignore
  check(await walk("hearth"), "the keys lead to the hearth");
  await press();
  await page.locator(".menu").waitFor();
  await picture("hearth");
  await page.keyboard.press("Escape");
  check(await walk("plans"), "and to the plans");
  await press();
  await page.locator(".menu .shell").first().waitFor();
  await picture("plans");
  await page.keyboard.press("Escape");
  check(await walk("map"), "and to the map");
  await press();
  await page.locator(".menu .way").waitFor();
  await picture("map");
  await page.keyboard.press("Escape");
  await page.keyboard.press("KeyB");
  await page.locator(".menu .tabs").waitFor();
  await picture("book");
  await page.keyboard.press("Escape");
  check(await page.locator(".menu").isHidden(), "Esc closes a page");
  if (out) {
    await page.evaluate(() => (window.drawing = true));
    await page.keyboard.press("KeyT");
    await page.locator(".postcard").waitFor();
    await page.evaluate(() => (window.drawing = false));
    await page.screenshot({ path: `${out}/${String(++shots).padStart(2, "0")}-postcard.png` });
    await button("Keep it in the book").click();
    await button("Back").click();
    check(await page.locator(".menu").isHidden(), "a postcard is kept, and the work goes on");
  }
  await speed(6);
  const night = async () => {
    await walk("door");
    await press();
    await button("Sleep until morning").click();
    await page.locator(".menu.letter").waitFor();
  };
  await night();
  check((await world("w.s.day")) === 2, "after a night it is the second day");
  await picture("second-letter");
  await page.close();

  await load();
  check(await button("Go on").isVisible(), "the farm is still there after the page was closed"); // prettier-ignore
  await button("Go on").click();
  check((await world("w.s.day")) === 2, "and it is the same morning");
  await page.keyboard.press("Space");
  // A village and its basket: she is put before it, the rest is by keys.
  await speed(1);
  await page.evaluate(() => {
    const { world: w } = window.tour.sim;
    w.s.hour = 9.2;
    w.s.miles = w.onRoad.miles * 0.33;
    w.s.tired = w.s.thirst = 10;
    w.s.bag.marshbeet = 6;
    w.settle();
  });
  await speed(5);
  await page.waitForFunction(() => window.tour.sim.world.s.market, null, { polling: 100 }).catch(() => {}); // prettier-ignore
  await speed(1);
  check(Boolean(await world("w.s.market")), "she comes past a village and stops");
  await walk("basket");
  await press();
  await page.locator(".menu .order").waitFor();
  await picture("basket");
  const had = await world("w.s.buttons");
  await button("Sell 1").click();
  check((await world("w.s.buttons")) > had, "a marshbeet is sold for buttons");
  await page.keyboard.press("Escape");
  if (await walk("person")) {
    await press();
    await page.locator(".menu.talk").waitFor();
    await page.waitForTimeout(500);
    await picture("talk");
    check(
      (await page.locator(".talk .line").textContent()).length > 10,
      "somebody has something to say",
    );
    await page.keyboard.press("Escape");
  } else check(false, "somebody came aboard");

  // The last road, at its end.
  await page.evaluate(() => {
    const { world: w } = window.tour.sim;
    w.s.market = null;
    while (w.s.roads.length < 7) w.s.roads.push({ ...w.s.roads[0], place: "coast" });
    w.s.forks.length = 0;
    w.s.next = 2;
    w.s.hour = 10;
    w.s.miles = w.onRoad.miles - 0.1;
    w.settle();
    // What the night does in the game: the country of the new road.
    return window.tour.scene.travel();
  });
  check(await page.evaluate(() => window.tour.scene.land.hob !== null), "Hob lies at the end of the last road"); // prettier-ignore
  await speed(5);
  await page.locator(".menu.tale").waitFor();
  await speed(1);
  await picture("arrive");
  for (let i = 0; i < 40 && (await page.locator(".menu.results").count()) === 0; i++) {
    if (i === 4) await picture("eye");
    await page.keyboard.press("Space");
    await page.waitForTimeout(120);
  }
  check(await page.locator(".menu.results").isVisible(), "the story comes to its end");
  await picture("results");
  await button("Go round again").click();
  await page.locator(".menu.letter").waitFor();
  check((await world("w.s.round")) === 1 && (await world("w.s.roads.length")) === 1, "and the next round begins"); // prettier-ignore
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
