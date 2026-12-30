// By fingers only on the emulated phone, nothing drawn: two children lay track at once, get in, look around, make it night, open the corner.
//   pnpm --filter @vektor/rugrailway build && pnpm --filter @vektor/rugrailway touch [out/]
// With a folder it takes pictures of the buttons over a black room.
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { preview } from "vite-plus";
import { fingers, phonePage } from "../../../packages/shell/phone.mjs";
import { launch } from "./browser.mjs";

const out = process.argv[2] && resolve(process.env.INIT_CWD ?? ".", process.argv[2]);
if (out) mkdirSync(out, { recursive: true });
const server = await preview({ root: process.cwd(), preview: { port: 0 } });
const browser = await launch();
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failures.push(what);
};
try {
  const page = await phonePage(browser, { dry: true, dpr: 2 });
  page.setDefaultTimeout(60_000);
  page.on("pageerror", (e) => failures.push(String(e)));
  page.on("console", (m) => m.type() === "error" && failures.push(m.text()));
  await page.goto(`${server.resolvedUrls.local[0]}?tour`);
  await page.waitForFunction(() => window.tour, null, { polling: 100 });
  await page.locator(".loading").waitFor({ state: "detached" });
  const picture = async (name) => out && (await page.screenshot({ path: `${out}/${name}.png` }));
  const hand = await fingers(page);
  const spot = (at) =>
    page.evaluate((p) => {
      const to = [0, 0];
      window.tour.eye.project(...p, to);
      return [to[0] * innerWidth, to[1] * innerHeight];
    }, at);
  const railway = () =>
    page.evaluate(() => ({
      edges: window.tour.world.net.edges.length,
      length: window.tour.world.length,
    }));

  await page.waitForTimeout(1500);
  const first = await railway();
  const ways = [
    [
      [-8, 0.2, 2.4],
      [-3, 0.2, 2.8],
    ],
    [
      [1, 0.2, 2.8],
      [6, 0.2, 2.4],
    ],
  ];
  for (const [id, [from]] of ways.entries()) await hand.down(id + 1, ...(await spot(from)));
  for (let k = 1; k <= 12; k++)
    for (const [id, [from, to]] of ways.entries())
      await hand.move(id + 1, ...(await spot(from.map((v, i) => v + ((to[i] - v) * k) / 12))));
  await picture("drawing");
  await hand.up(1);
  await hand.up(2);
  await page.waitForTimeout(400);
  const drawn = await railway();
  check(
    drawn.edges === first.edges + 2 && drawn.length > first.length + 7,
    "two fingers lay two tracks at once",
  );

  const cube = () =>
    page.evaluate(() => {
      const { blocks } = window.tour.world;
      const i = blocks.all.findLastIndex((b, k) => b.form === "cube" && k < 12);
      return blocks.save()[i].slice(0, 3);
    });
  // Off the top of the castle comes its roof, by a thumb that is not quite on it.
  const roof = await page.evaluate(() => {
    const { blocks } = window.tour.world;
    return blocks.save().reduce((a, b) => (b[1] > a[1] ? b : a));
  });
  await hand.down(1, ...(await spot([roof[0] + 0.1, roof[1] - 0.05, roof[2]])));
  for (let k = 1; k <= 10; k++)
    await hand.move(1, ...(await spot([roof[0] + (4 * k) / 10, roof[1] * (1 - k / 10), -8.6])));
  await hand.up(1);
  await page.waitForTimeout(2500);
  const [top, still] = [
    await page.evaluate(() => Math.max(...window.tour.world.blocks.save().map((p) => p[1]))),
    await cube(),
  ];
  check(top < roof[1] - 0.3 && still[1] > 2.2, "a finger takes the roof off, the tower stands");

  const side = page.locator(".side > button");
  const sizes = await side.evaluateAll((all) => all.map((b) => b.getBoundingClientRect().height));
  check(Math.min(...sizes) >= 72, `buttons are ${Math.round(Math.min(...sizes))} px high`);
  await side.nth(1).tap();
  await page.waitForTimeout(2500);
  check((await page.evaluate(() => window.tour.eye.aboard)) === 1, "a tap gets in");
  const facing = () =>
    page.evaluate(() =>
      Array.from(window.tour.engine.camera.forward ?? window.tour.engine.camera.target),
    );
  const ahead = await facing();
  await hand.down(1, 300, 180);
  await hand.move(1, 380, 180);
  await hand.move(1, 460, 180);
  await page.waitForTimeout(500);
  const aside = await facing();
  check(Math.hypot(...ahead.map((v, i) => v - aside[i])) > 0.2, "a finger looks around");
  await hand.up(1);
  await side.nth(1).tap();
  await side.nth(2).tap();
  check(await page.evaluate(() => window.tour.world.night), "night falls");
  await side.nth(0).tap();
  await page.locator(".tray button").nth(1).tap();
  check((await page.evaluate(() => window.tour.world.trains.length)) === 2, "a second train");
  await picture("toy-box");
  await side.nth(0).tap();

  const lock = await page.locator(".adults").boundingBox();
  await hand.down(1, lock.x + lock.width / 2, lock.y + lock.height / 2);
  await page.locator(".corner").waitFor();
  await hand.up(1);
  await page.waitForTimeout(300);
  await picture("grown-ups");
  const over = await page.evaluate(() => {
    const box = document.querySelector(".corner").getBoundingClientRect();
    return box.bottom > innerHeight + 1 || box.top < -1;
  });
  check(!over, "the corner fits on the screen");
  await page.getByRole("button", { name: "Back to the railway" }).tap();
  check((await page.locator(".corner").count()) === 0, "and closes again");
  const [now, peak] = await page.evaluate(() => [
    window["__phone"].bytes / 1e6,
    window["__phone"].peak / 1e6,
  ]);
  check(
    now < 250 && peak < 300,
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
