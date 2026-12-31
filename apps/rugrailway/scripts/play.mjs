// A whole game in a headless browser with a real mouse: draws, gets in, brings the bear, the frog and the others, plays with
// day and night, tidies up, opens the corner for grown-ups, comes back to the same railway, and goes to sleep.
//   pnpm --filter @vektor/rugrailway build && pnpm --filter @vektor/rugrailway play [out/]
// Drawn are only its pictures, and those only with a folder to put them in: software rendering is slow.
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { preview } from "vite-plus";
import { launch, mute } from "./browser.mjs";

const out = process.argv[2] && resolve(process.env.INIT_CWD ?? ".", process.argv[2]);
if (out) mkdirSync(out, { recursive: true });
const [width, height] = (process.env.SIZE ?? "960x540").split("x").map(Number);
const server = await preview({ root: process.cwd(), preview: { port: 0 } });
const browser = await launch();
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failures.push(what);
};
try {
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(60_000);
  page.on("pageerror", (e) => failures.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") failures.push(m.text());
  });
  await page.addInitScript(mute);
  const address = `${server.resolvedUrls.local[0]}?tour${out ? "" : "&tier=low"}${process.env.TEXELS ? `&texels=${process.env.TEXELS}` : ""}`;
  const start = async () => {
    await page.goto(address);
    await page.waitForFunction(() => window.tour, null, { polling: 100 });
    await page.locator(".loading").waitFor({ state: "detached" });
  };
  await start();
  const frames = (n) =>
    page.evaluate(
      (left) =>
        new Promise((done) => {
          const next = () => (left-- > 0 ? requestAnimationFrame(next) : done());
          next();
        }),
      n,
    );
  let shots = 0;
  const picture = async (name) => {
    if (!out) return;
    await page.evaluate(() => (window.drawing = true));
    // At first the light has to find its way around the room.
    await frames(shots === 0 ? 14 : 4);
    await page.screenshot({ path: `${out}/${String(++shots).padStart(2, "0")}-${name}.png` });
    await page.evaluate(() => (window.drawing = false));
  };
  /** The camera comes to rest. */
  const rest = () =>
    page.waitForFunction(
      () => {
        const at = window.tour.engine.camera.position;
        const was = window.was ?? [0, 0, 0];
        window.was = Array.from(at);
        return Math.hypot(...was.map((v, k) => v - at[k])) < 0.01;
      },
      null,
      { polling: 150 },
    );
  const spot = (p) =>
    page.evaluate((at) => {
      const to = [0, 0];
      window.tour.eye.project(...at, to);
      return [to[0] * innerWidth, to[1] * innerHeight];
    }, p);
  /** With the mouse from place to place of the room. `hold`: leaves the button down. */
  const draw = async (points, hold = false) => {
    await rest();
    await page.mouse.move(...(await spot(points[0])));
    await page.mouse.down();
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]];
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.6);
      for (let k = 1; k <= n; k++)
        await page.mouse.move(...(await spot(a.map((v, j) => v + ((b[j] - v) * k) / n))));
    }
    if (!hold) await page.mouse.up();
    await frames(3);
  };
  /** The nearest place on the track. */
  const track = (x, z) =>
    page.evaluate(
      ([px, pz]) => {
        let best = [Infinity];
        for (const { points: p } of window.tour.world.net.edges)
          for (let k = 0; k < p.length; k += 3) {
            const d = Math.hypot(p[k] - px, p[k + 2] - pz);
            if (d < best[0]) best = [d, p[k], p[k + 1] + 0.05, p[k + 2]];
          }
        return best.slice(1);
      },
      [x, z],
    );
  const railway = () =>
    page.evaluate(() => ({
      edges: window.tour.world.net.edges.length,
      length: window.tour.world.length,
      trains: window.tour.world.trains.length,
      moods: Object.fromEntries(window.tour.world.riders.map((r) => [r.who, r.mood])),
      trips: Object.fromEntries(window.tour.world.riders.map((r) => [r.who, r.trips])),
      wishes: document.querySelectorAll(".wish").length,
    }));
  /** Lets the world run on until `who` is in this mood; false when not within `seconds` of its time. */
  const until = (who, mood, seconds = 120) =>
    page.evaluate(
      ([w, m, s]) => {
        const { world } = window.tour;
        const p = world.riders.find((r) => r.who === w);
        for (let i = 0; i < s * 60 && p.mood !== m; i++) world.step();
        return p.mood === m;
      },
      [who, mood, seconds],
    );

  await picture("first");
  check((await railway()).edges === 1, "a short track lies there, and a train on it");

  // The hand shows how, one thing after the other, until each has been done.
  const step = () => page.evaluate(() => window.tour.show.step);
  await page.waitForFunction(() => document.querySelector(".finger").style.opacity === "1");
  check((await step()) === "draw", "a hand draws a line over the rug");
  await page.keyboard.press("?");
  check(await page.locator(".coach-keys").isVisible(), "? opens the page for grown-ups");
  await page.keyboard.press("Escape");
  check(!(await page.locator(".coach-keys").isVisible()), "Escape closes it");

  // A block from behind the rug: the finger lifts it, and it comes to stand where one lets go.
  await rest();
  const cube = await page.evaluate(() => {
    const { blocks } = window.tour.world;
    return blocks.save()[blocks.all.findLastIndex((b) => b.form === "cube")];
  });
  // Two seconds of the room's time, however slow the pictures are.
  const settle = () =>
    page.evaluate(() => {
      for (let i = 0; i < 120; i++) window.tour.world.step();
    });
  await draw([cube.slice(0, 3), [8, 0.2, -1.5]]);
  await settle();
  const stands = await page.evaluate(() =>
    window.tour.world.blocks.save().some((p) => Math.hypot(p[0] - 8, p[2] + 1.5) < 0.3),
  );
  check(stands, "a block is carried to another place");
  check((await railway()).edges === 1, "and no track comes of it");
  await picture("block");
  await draw([[8, 0.6, -1.5], cube.slice(0, 3)]);
  await settle();

  await draw(
    [
      [2.05, 0.2, -0.3],
      [5.4, 0.2, -1.2],
      [7.6, 0.2, -3.4],
      [6.4, 0.2, -5.8],
      [3, 0.2, -5],
      [-1, 0.2, -6],
      [-5, 0.2, -5.8],
      [-8, 0.2, -3.4],
      [-7.6, 0.2, -1.2],
    ],
    true,
  );
  await picture("drawing");
  await page.mouse.move(...(await spot([-5.2, 0.2, -0.4])));
  await page.mouse.up();
  await frames(80);
  const ring = await railway();
  check(ring.edges >= 2 && ring.length > 28, `one line closes a ring of ${ring.length.toFixed(0)}`);
  await picture("ring");

  check((await step()) === "tap", "then the hand taps on the train");
  await page.waitForFunction(() => window.tour.show.on, null, { polling: 50 });
  await picture("hand");
  await rest();
  for (let i = 0; i < 6 && (await step()) === "tap"; i++) {
    const [x, y, z] = await page.evaluate(() => [...window.tour.world.trains[0].bodies[0].pos]);
    await page.mouse.click(...(await spot([x, y + 0.6, z])));
    await frames(3);
  }
  check((await step()) === "ride", "it whistles, and the hand points at the button to get in");

  check(await until("bear", "wishing"), "the bear wishes for something");
  await frames(5);
  check((await railway()).wishes > 0, "and one sees it over its head");
  await picture("wish");
  // A tap on the wish shows where it leads.
  const wish = await page.locator(".wish").first().boundingBox();
  await page.mouse.click(wish.x + wish.width / 2, wish.y + wish.height / 2);
  await frames(150);
  check(
    (await page.evaluate(() => window.tour.engine.camera.position[1])) < 8,
    "a tap on it shows where it leads",
  );
  await picture("where");
  await frames(250);

  await page.locator(".side > button").nth(1).click();
  await frames(150);
  check((await page.evaluate(() => window.tour.eye.aboard)) === 1, "gets in");
  check(
    (await step()) === null && (await page.evaluate(() => localStorage["vektor.learned"])),
    "and the hand is done for good",
  );
  await picture("ride");
  await page.mouse.move(400, 300);
  await page.mouse.down();
  await page.mouse.move(600, 300, { steps: 5 });
  await picture("look");
  await page.mouse.up();
  await page.locator(".side > button").nth(1).click();
  await frames(150);

  // Past the bear, then to the honey under the bed.
  await draw([
    [-5.2, 0.2, -0.5],
    [-3.6, 0.2, 1.2],
    [-1, 0.2, 2.6],
    [2, 0.2, 1.6],
    [2.6, 0.2, -0.4],
  ]);
  check(await until("bear", "riding", 200), "the bear gets on");
  await picture("bear-on");
  await draw([await track(-7.9, -2.4), [-9.2, 0.2, -1.4], [-10.6, 0, -1]]);
  await draw([
    await track(-10.6, -1),
    [-13.6, 0, -1.2],
    [-14.4, 0, -3.4],
    [-13.6, 0, -7.4],
    [-10.6, 0, -7.6],
  ]);
  await picture("under-the-bed");
  await draw([await track(-10.6, -7.6), [-8, 0.2, -7], await track(-5.6, -5.6)]);
  check(await until("bear", "happy", 300), "the bear is with the honey");
  await page.evaluate(() => {
    const p = window.tour.world.riders[0];
    window.tour.eye.watch(p.pos[0], 0, p.pos[2]);
  });
  await frames(160);
  await picture("stars");
  check((await railway()).trips.bear === 1, "it has arrived once");

  // Up to the desk.
  await page.evaluate(() => window.tour.eye.watch(3, 0, 0));
  await frames(120);
  await draw([
    await track(7.4, -3),
    [9.6, 0, -1.4],
    [10.4, 0, 2],
    [13.4, 0, 3.4],
    [14.6, 2.4, 1.2],
    [14.4, 5.5, -2.2],
  ]);
  const high = await page.evaluate(() =>
    Math.max(...window.tour.world.net.edges.flatMap((e) => [e.points[1], e.points.at(-2)])),
  );
  check(high > 5, `track climbs to the desk: ${high.toFixed(1)}`);
  await frames(60);
  await picture("ramp");
  await draw([await track(14.4, -2.2), [14.2, 5.5, -5], [14.2, 5.5, -9.4], [16.4, 5.5, -11]]);
  await picture("desk");

  await page.locator(".side > button").nth(2).click();
  await frames(140);
  check(await page.evaluate(() => window.tour.world.night), "night falls");
  await page.evaluate(() => window.tour.eye.watch(0, 0, 0));
  await frames(140);
  await picture("night");
  await page.locator(".side > button").nth(1).click();
  await frames(140);
  await picture("night-ride");
  await page.locator(".side > button").nth(1).click();
  await page.locator(".side > button").nth(2).click();
  await frames(160);

  await page.locator(".side > button").nth(0).click();
  await page.locator(".tray button").nth(1).click();
  await frames(20);
  check((await railway()).trains === 2, "a second train from the toy box");
  await picture("toy-box");
  const before = await railway();
  await page.locator(".tray button").nth(0).click();
  await rest();
  const [x, y] = await page.evaluate(() => {
    const { world, eye } = window.tour;
    const free = world.net.edges.find(
      (e) => e.length > 2 && !world.trains.some((t) => t.on(e)) && Math.abs(e.points[0]) < 8,
    );
    const k = Math.floor(free.along.length / 2) * 3;
    const to = [0, 0];
    eye.project(free.points[k], free.points[k + 1] + 0.1, free.points[k + 2], to);
    return [to[0] * innerWidth, to[1] * innerHeight];
  });
  await page.mouse.click(x, y);
  await frames(5);
  check((await railway()).edges < before.edges, "the hand takes track away");
  await page.locator(".tray button").nth(0).click();

  // The corner for grown-ups: a tap does nothing, three seconds open it.
  await page.locator(".adults").click();
  check((await page.locator(".corner").count()) === 0, "a tap does not open the corner");
  const corner = await page.locator(".adults").boundingBox();
  await page.mouse.move(corner.x + 28, corner.y + 28);
  await page.mouse.down();
  await page.waitForSelector(".corner");
  await page.mouse.up();
  await picture("grown-ups");
  await page.getByRole("button", { name: "30" }).click();
  await page.getByRole("button", { name: "Back to the railway" }).click();

  const last = await railway();
  await page.evaluate(() => dispatchEvent(new Event("pagehide")));
  await start();
  const again = await railway();
  check(
    again.edges === last.edges && again.trains === 2 && Math.abs(again.length - last.length) < 1,
    `the railway is still there: ${again.edges} stretches`,
  );
  check((await page.evaluate(() => window.tour.kept.settings.minutes)) === 30, "so is the time");

  await page.evaluate(() => (window.tour.kept.today.seconds = 1800));
  await frames(720);
  const end = await page.evaluate(() => ({
    asleep: window.tour.world.asleep,
    speed: window.tour.world.trains[0].speed,
    hidden: getComputedStyle(document.querySelector(".side")).visibility,
  }));
  check(end.asleep && end.speed === 0 && end.hidden === "hidden", "evening: everything sleeps");
  await picture("asleep");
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
