// Plays in a headless browser by real keys: menu, first night, winding back, planning, results, the town, a night of the day, a night of one's
// own that is built, won and sent as a link. Then a program that knows a way plays all forty-five nights in the page, through the menu.
//   pnpm --filter @vektor/nightcap build && pnpm --filter @vektor/nightcap play [out/]
// Drawn are only its pictures, and those only with a folder to put them in. `ONLY=title,town` takes some of them, `SHORT=1` plays six nights
// instead of all.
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
  const context = await browser.newContext({ viewport: { width, height }, permissions: ["clipboard-read", "clipboard-write"] }); // prettier-ignore
  const base = server.resolvedUrls.local[0];
  const query = `?tour&tier=${process.env.TIER ?? "low"}&texels=${process.env.TEXELS ?? 64}`;
  const load = async (hash = "") => {
    const page = await context.newPage();
    page.setDefaultTimeout(60_000);
    page.on("pageerror", (e) => failures.push(String(e)));
    page.on("console", (m) => m.type() === "error" && failures.push(m.text()));
    await page.addInitScript(mute);
    await page.goto(base + query + hash);
    await page.waitForFunction(() => window.tour && !document.querySelector(":is(#start, #loading):not([hidden])"), null, { polling: 100, timeout: 240_000 }); // prettier-ignore
    return page;
  };
  let page = await load();
  let shots = 0;
  const picture = async (name) => {
    if (!out || (process.env.ONLY && !process.env.ONLY.split(",").includes(name))) return;
    await page.evaluate(async () => {
      window.drawing = true;
      for (let k = 0; k < 4; k++) await new Promise(requestAnimationFrame);
    });
    await page.screenshot({ path: `${out}/${String(++shots).padStart(2, "0")}-${name}.png` });
    await page.evaluate(() => (window.drawing = false));
  };
  const read = (code) => page.evaluate((c) => new Function("t", "w", `return ${c}`)(window.tour, window.tour.sim.night.world), code); // prettier-ignore
  const until = (code, timeout = 60_000) => page.waitForFunction((c) => new Function("t", "w", `return ${c}`)(window.tour, window.tour.sim.night.world), code, { polling: 40, timeout }); // prettier-ignore
  const button = (name) => page.getByRole("button", { name, exact: true });
  /** By keys alone: goes to this sleeper, takes this dream in hand and gives it. */
  const give = async (who, dream) => {
    await page.keyboard.press("KeyT");
    await until("t.desk.plan");
    for (let i = 0; i < 90 && (await read("t.desk.chosen")) !== who; i++) {
      const [at, to] = await read(`[t.desk.chosen, ${who}].map((i) => w.s[i * 19])`);
      await page.keyboard.press(to < at || (to === at && who < (await read("t.desk.chosen"))) ? "ArrowLeft" : "ArrowRight"); // prettier-ignore
      await page.waitForTimeout(20);
    }
    await page.keyboard.press(`Digit${(await read("t.desk.bar")).indexOf(dream) + 1}`);
    await page.keyboard.press("Space");
    await page.keyboard.press("KeyT");
    await until("!t.desk.plan");
  };

  await picture("title");
  await button("Settings").click();
  await picture("settings");
  await page.keyboard.press("Escape");
  await button("Begin: Snowed In").or(page.getByRole("button", { name: /^Begin: / })).first().click(); // prettier-ignore
  await until("w.tick > 150");
  check((await read("w.level.id")) === "drift", "the first night begins");
  await page.keyboard.press("KeyT");
  await until("t.desk.plan && t.session.hold");
  const still = await read("w.tick");
  await page.waitForTimeout(400);
  check((await read("w.tick")) === still, "T: time stands still");
  await picture("plan");
  await page.keyboard.press("KeyT");
  await page.keyboard.press("KeyF");
  await until("w.tick > 420");
  check((await read("t.desk.speed")) === 3, "F: it runs");
  await page.keyboard.press("KeyF");
  await page.keyboard.press("KeyF");
  await page.keyboard.down("KeyZ");
  await until("w.tick < 240");
  await page.keyboard.up("KeyZ");
  await until("!t.desk.held");
  check((await read("t.sim.night.end - w.tick")) < 90, "Z: held, the night runs backwards, and what lay ahead is forgotten"); // prettier-ignore
  await until("w.active(0) && w.s[0] > 30");
  await give(0, 4);
  check((await read("w.used")) === 1, "arrows, a number and Space give a dream");
  await picture("play");
  await page.keyboard.press("KeyF");
  await page.keyboard.press("KeyF");
  await until("w.home >= 3");
  await picture("home");
  await page.locator(".menu.results").waitFor();
  check((await read("t.kept.marks.drift")) === 15, "the first night, won by keys, with all three marks"); // prettier-ignore
  await picture("results");
  await page.close();
  page = await load();
  check((await read("t.kept.marks.drift")) === 15, "after a reload it is still there");
  await button("The town").click();
  check((await page.locator(".street button").count()) === 9, "nine houses stand in the street");
  await picture("town");
  await button("Back").click();
  await page.getByRole("button", { name: /^Tonight/ }).click();
  await until("w.level.id === 'day' || w.level.id.startsWith('day')").catch(() => {});
  check((await read("t.sim.number")) === -1, "there is a night for today");
  await picture("day");
  await page.keyboard.press("Escape");
  await button("Leave").click();

  // A night of one's own, by keys at the table: a bed nearer to the door, tried, won and sent.
  await button("Build a night").click();
  await picture("build");
  await button("Snow").click();
  await page.locator(".build canvas").focus();
  for (let i = 0; i < 8; i++) await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Shift+ArrowUp");
  await page.keyboard.press("Shift+ArrowUp");
  await page.getByLabel("Name of the night").fill("Two flakes");
  await page.getByLabel("Name of the night").press("Tab");
  check(await button("Copy the link").isDisabled(), "a night that nobody has won cannot be sent");
  await button("Try it").click();
  await until("w.tick > 60 && w.active(0)");
  await give(0, 4);
  await page.evaluate(() => (window.tour.desk.speed = 40));
  await page.locator(".menu.results").waitFor();
  await picture("built");
  await button("Leave").click();
  await button("Copy the link").click();
  await button("Copied").waitFor();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  await page.close();
  page = await load(new URL(link).hash);
  await page.getByRole("button", { name: 'Play "Two flakes"' }).click();
  await until("w.tick > 5");
  check(
    (await read("w.level.name")) === "Two flakes",
    "the link brings the night to somebody else",
  );
  await page.keyboard.press("Escape");
  await button("Leave").click();

  // Every night, through the menu, by one who knows a way.
  const most = process.env.SHORT ? 6 : 45;
  let won = 0;
  for (let i = 0; i < most; i++) {
    await page.evaluate((n) => {
      const { menu, LEVELS } = window.tour;
      menu.town(LEVELS[n].part);
    }, i);
    const house = page.locator(".street button").nth(i % 9);
    await house.click();
    if (await page.locator(".street").isVisible()) await page.getByRole("button", { name: /^Play/ }).click(); // prettier-ignore
    await until(`t.sim.number === ${i} && !t.session.paused`);
    await page.evaluate(() => {
      const { sim, desk, Guide } = window.tour;
      const guide = new Guide(sim.night.world.level.plan);
      sim.before = () => {
        for (let d; (d = guide.think(sim.night.world));) {
          desk.chosen = d.who;
          if (d.dream) desk.hold(d.dream);
          if (d.dream) desk.give(d.who);
          else desk.take();
        }
      };
      desk.speed = 90;
    });
    await page.locator(".menu.results").waitFor({ timeout: 120_000 });
    const { id, marks } = await page.evaluate((n) => ({ id: window.tour.LEVELS[n].id, marks: window.tour.kept.marks[window.tour.LEVELS[n].id] }), i); // prettier-ignore
    if (marks === 15) won++;
    else failures.push(`${id}: marks ${marks}`);
    if ([8, 17, 26, 35, 44].includes(i)) await picture(`part-${(i + 1) / 9}`);
    await page.evaluate(() => (window.tour.sim.before = null));
  }
  check(won === most, `${won} of ${most} nights won in the page with all marks`);
  if (most === 45) {
    check((await read("t.kept.home.length")) === 60, "all sixty people are in their own beds");
    check(await page.getByText("Every bed in the town is warm").isVisible(), "and the game says good night"); // prettier-ignore
  }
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
