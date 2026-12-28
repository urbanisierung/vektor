// A visit by fingers only on the emulated phone, nothing drawn: walk, look, hunt, a closer look, pinch, menu.
//   pnpm --filter @vektor/gallery build && pnpm --filter @vektor/gallery touch [out/]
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
  const page = await phonePage(browser, { dry: true });
  page.setDefaultTimeout(60_000);
  page.on("pageerror", (e) => failures.push(String(e)));
  // A picture left out hangs there as an even colour.
  page.on(
    "console",
    (m) => (m.type() === "error" || /left out/.test(m.text())) && failures.push(m.text()),
  );
  await page.goto(`${server.resolvedUrls.local[0]}?tour`);
  const picture = async (name) => {
    if (!out) return;
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${out}/${name}.png` });
  };
  const button = (name) => page.locator(".touch button", { hasText: name });
  await page.locator(".menu .enter:enabled").waitFor();
  await picture("menu");
  await page.locator(".enter").tap();

  const hand = await fingers(page);
  const at = () => page.evaluate(() => [tour.floats[0], tour.floats[2], tour.look.yaw]);
  const before = await at();
  await hand.down(1, 150, 250);
  await hand.move(1, 150, 190);
  // The first frames compile what the menu did not need.
  await page
    .waitForFunction((z) => z - tour.floats[2] > 1.5, before[1], { timeout: 20_000, polling: 50 })
    .catch(() => {});
  await hand.up(1);
  const walked = await at();
  check(before[1] - walked[1] > 1, "the left thumb walks");
  await hand.down(2, 600, 150);
  await hand.move(2, 700, 150);
  await hand.up(2);
  await page.waitForTimeout(300);
  check((await at())[2] < walked[2] - 0.3, "the right thumb looks around");

  await button("Hunt").tap();
  check((await page.locator(".hunt:not(.away)").count()) === 1, "the hunt opens");
  await picture("hunt");
  await button("Back").tap();

  // Moran's canyon in the Long Room; the script turns, the thumb walks.
  for (const to of [
    [0, 2],
    [0, -5],
    [-6, -6],
    [-12, -6],
    [-20.5, -12.5],
  ]) {
    await hand.down(1, 150, 250);
    await hand.move(1, 150, 190);
    await page.evaluate(
      ([x, z]) =>
        new Promise((done) => {
          const end = performance.now() + 12_000;
          const step = () => {
            const [px, , pz] = tour.floats;
            tour.look.yaw = Math.atan2(px - x, pz - z);
            tour.look.pitch = 0;
            if (Math.hypot(px - x, pz - z) < 0.5 || performance.now() > end) done();
            else setTimeout(step, 16);
          };
          step();
        }),
      to,
    );
    await hand.up(1);
  }
  await page.evaluate(() => {
    const { floats, look } = tour;
    look.yaw = Math.atan2(floats[0] + 24.5, floats[2] + 12.9);
  });
  await button("Look closer").waitFor();
  await picture("work");
  await button("Look closer").tap();
  await page.locator(".label:not(.away)").waitFor();
  await page.waitForTimeout(1500);
  await page
    .waitForFunction(() => tour.world.stream.sharp.includes(tour.closer.stop.work.id))
    .then(() => check(true, "the work gets sharp"))
    .catch(() => check(false, "the work gets sharp"));
  const distance = () => page.evaluate(() => tour.closer.distance);
  const far = await distance();
  await hand.down(1, 420, 180);
  await hand.down(2, 480, 180);
  await hand.move(2, 580, 180);
  await hand.move(2, 680, 180);
  await page.waitForTimeout(900);
  await hand.up(2);
  await hand.up(1);
  check((await distance()) < far * 0.8, "two fingers go nearer");
  // The museum's own file lies over the painting, a pixel of it for each of the screen, and moves with it.
  await page
    .waitForFunction(() => tour.plate.shown && tour.closer.near === 1, null, { timeout: 20_000 })
    .then(() => check(true, "the scan lies over the painting"))
    .catch(() => check(false, "the scan lies over the painting"));
  await page.waitForTimeout(300);
  const off = await page.evaluate(() => {
    const { left, top, right, bottom } = document
      .querySelector(".plate canvas")
      .getBoundingClientRect();
    const { x, y, width, height } = tour.closer.place(1.1, innerWidth, innerHeight);
    const [u0, v0, u1, v1] = tour.plate.shown.window;
    const wanted = [x + u0 * width, y + v0 * height, x + u1 * width, y + v1 * height];
    return Math.max(...[left, top, right, bottom].map((is, i) => Math.abs(is - wanted[i])));
  });
  check(off < 1, `it sits on it, ${off.toFixed(2)} pixels off`);
  await picture("closer");
  await button("Step back").tap();
  await page.waitForTimeout(300);
  check((await page.locator(".plate canvas").count()) === 0, "and goes with the step back");
  await button("Menu").tap();
  check((await page.locator(".menu:not(.away)").count()) === 1, "the menu opens");
  // oxlint-disable-next-line eslint/no-underscore-dangle
  const peak = await page.evaluate(() => window.__phone.peak / 1e6);
  check(peak < 300, `graphics memory at the peak: ${Math.round(peak)} MB`);
} finally {
  await browser.close();
  await server.close();
}
console.log(failures.length > 0 ? failures.join("\n") : "a whole visit by fingers");
if (failures.length > 0) process.exitCode = 1;
