// By thumbs only on the emulated phone, nothing drawn: the menu, one whole level, the results; and the graphics memory it takes.
//   pnpm --filter @vektor/kettlerun build && pnpm --filter @vektor/kettlerun touch [out/]     LEVEL=cellar for another level
// With a folder it takes pictures of the buttons over a black world.
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { preview } from "vite-plus";
import { fingers, phonePage } from "../../../packages/shell/phone.mjs";
import { launch } from "./browser.mjs";
import { findWays, holdWorld, playWay, same } from "./whole.mjs";

const out = process.argv[2] && resolve(process.env.INIT_CWD ?? ".", process.argv[2]);
if (out) mkdirSync(out, { recursive: true });
const id = process.env.LEVEL ?? "garden";
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failures.push(what);
};
const way = (await findWays(false, id))[0];
const server = await preview({ root: process.cwd(), preview: { port: 0 } });
const browser = await launch();
try {
  const page = await phonePage(browser, { dry: true, dpr: 2, phone: process.env.PHONE });
  page.setDefaultTimeout(60_000);
  page.on("pageerror", (e) => failures.push(String(e)));
  page.on("console", (m) => m.type() === "error" && failures.push(m.text()));
  await page.goto(`${server.resolvedUrls.local[0]}?tour&level=${id}`);
  await page.waitForFunction(() => window.tour, null, { polling: 100 });
  await page.locator(".loading").waitFor({ state: "detached" });
  const picture = async (name) => out && (await page.screenshot({ path: `${out}/${name}.png` }));
  const fits = (selector) =>
    page
      .locator(selector)
      .first()
      .evaluate((el) => {
        const box = el.getBoundingClientRect();
        return (
          box.top > -1 &&
          box.left > -1 &&
          box.bottom < innerHeight + 1 &&
          box.right < innerWidth + 1
        );
      });
  await picture("menu");
  check(await fits(".sign"), "the menu fits on the screen");
  check(await fits(".menu .play"), "and its button to play");
  await page.getByRole("button", { name: "How to play" }).tap();
  await picture("how-to-play");
  await page.getByRole("button", { name: "Back" }).tap();
  await holdWorld(page);
  await page.getByRole("button", { name: `Play ${way.name}` }).tap();

  const hand = await fingers(page);
  const middle = async (name) => {
    const box = await page.getByRole("button", { name, exact: true }).boundingBox();
    return [box.x + box.width / 2, box.y + box.height / 2];
  };
  const spots = { 2: await middle("Jump"), 3: await middle("Steam") };
  const down = new Set();
  const finger = async (n, on, at) => {
    if (on && !down.has(n)) await hand.down(n, ...at);
    if (!on && down.has(n)) await hand.up(n);
    if (on) down.add(n);
    else down.delete(n);
  };
  const size = page.viewportSize();
  const rest = [size.width * 0.18, size.height * 0.68];
  // As the solver's moves: right, left, none or down, with jump or steam.
  const STICK = [[1, 0], [1, 0], null, null, [-1, 0], [-1, 0], [1, 0], [-1, 0], [0, 1]];
  const press = async (move) => {
    const stick = STICK[move];
    await finger(1, Boolean(stick), rest);
    if (stick) await hand.move(1, rest[0] + stick[0] * 90, rest[1] + stick[1] * 90);
    await finger(2, [1, 3, 5].includes(move), spots[2]);
    await finger(3, [6, 7].includes(move), spots[3]);
  };
  const state = await playWay(page, way, press, { 8: () => picture("thumbs") });
  await press(2);
  check(same(state, way.state), `${way.name}: ${way.moves.length / 5} s, as in the rules alone`);
  await page.evaluate(() => (window.steps = Infinity));
  await page.locator(".menu dl").waitFor();
  await picture("results");
  check(await fits(".sign"), "the results fit on the screen");
  const [now, peak] = await page.evaluate(() => [
    window["__phone"].bytes / 1e6,
    window["__phone"].peak / 1e6,
  ]);
  check(
    now < 200 && peak < 250,
    `graphics memory: ${Math.round(now)} MB, ${Math.round(peak)} at the peak`,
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
