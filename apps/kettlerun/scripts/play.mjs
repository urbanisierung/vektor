// The whole game in a headless browser by real keys: all levels with every sugar cube, a break, results, on to the next level.
//   pnpm --filter @vektor/kettlerun build && pnpm --filter @vektor/kettlerun play [out/]
//   PART=4-6 plays only these, counted from 1; parts can run side by side.
// Drawn are only its pictures, and those only with a folder to put them in: software rendering is slow.
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { preview } from "vite-plus";
import { launch, mute } from "./browser.mjs";
import { findWays, holdWorld, playWay, same } from "./whole.mjs";

const out = process.argv[2] && resolve(process.env.INIT_CWD ?? ".", process.argv[2]);
if (out) mkdirSync(out, { recursive: true });
const [width, height] = (process.env.SIZE ?? "960x540").split("x").map(Number);
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failures.push(what);
};
const [first = 1, last = 99] = (process.env.PART ?? "").split("-").filter(Boolean).map(Number);
const ways = (await findWays(true)).slice(first - 1, last);
const server = await preview({ root: process.cwd(), preview: { port: 0 } });
const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(60_000);
  page.on("pageerror", (e) => failures.push(String(e)));
  page.on("console", (m) => m.type() === "error" && failures.push(m.text()));
  await page.addInitScript(mute);
  const ready = async () => {
    await page.waitForFunction(() => window.tour, null, { polling: 100 });
    await page.locator(".loading").waitFor({ state: "detached" });
  };
  let shots = 0;
  const picture = async (name) => {
    if (!out) return;
    await page.evaluate(async () => {
      window.drawing = true;
      for (let k = 0; k < 4; k++) await new Promise(requestAnimationFrame);
    });
    await page.screenshot({ path: `${out}/${String(++shots).padStart(2, "0")}-${name}.png` });
    await page.evaluate(() => (window.drawing = false));
  };
  const KEYS = {
    1: ["KeyD", "Space"],
    0: ["KeyD"],
    2: [],
    3: ["Space"],
    4: ["KeyA"],
    5: ["KeyA", "Space"],
    6: ["KeyD", "ShiftLeft"],
    7: ["KeyA", "ShiftLeft"],
    8: ["KeyS"],
  };
  let held = [];
  const press = async (move) => {
    const next = KEYS[move];
    for (const key of held) if (!next.includes(key)) await page.keyboard.up(key);
    for (const key of next) if (!held.includes(key)) await page.keyboard.down(key);
    held = next;
  };

  await page.goto(
    `${server.resolvedUrls.local[0]}?tour${out ? "" : "&tier=low"}&texels=256&level=${ways[0].id}`,
  );
  await ready();
  await picture("menu");
  await page.getByRole("button", { name: "How to play" }).click();
  await picture("how-to-play");
  await page.getByRole("button", { name: "Back" }).click();
  for (const [i, way] of ways.entries()) {
    // The later levels begin by themselves, so they are held and set back to their start.
    await holdWorld(page);
    if (i === 0) await page.getByRole("button", { name: `Play ${way.name}` }).click();
    else await page.evaluate(() => window.tour.restart());
    const half = Math.floor(way.moves.length / 2);
    const state = await playWay(page, way, press, {
      [half]: async () => {
        await picture(way.id);
        if (i > 0) return;
        await page.keyboard.press("Escape");
        check(await page.locator(".menu").isVisible(), "Escape makes a break");
        await picture("break");
        await page.keyboard.press("Escape");
        check(!(await page.locator(".menu").isVisible()), "and ends it");
      },
    });
    await press(2);
    check(same(state, way.state), `${way.name}: ${way.moves.length / 5} s, as in the rules alone`);
    await page.evaluate(() => (window.steps = Infinity));
    await page.locator(".menu dl").waitFor();
    await picture(`${way.id}-results`);
    check((await page.locator(".menu .sugar i.on").count()) === 3, "all sugar in the results");
    const next = ways[i + 1];
    if (!next) break;
    await page.evaluate(() => delete window.tour);
    await page.getByRole("button", { name: `On to ${next.name}` }).click();
    await ready();
  }
  if (last < 8) await page.goto(`${server.resolvedUrls.local[0]}?tour&tier=low&texels=256`);
  else {
    await page.evaluate(() => delete window.tour);
    await page.getByRole("button", { name: "Levels" }).click();
  }
  await ready();
  check(
    (await page.locator(".menu .level .sugar i.on").count()) === 3 * ways.length,
    "the menu remembers every cube",
  );
  await picture("menu-after");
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
