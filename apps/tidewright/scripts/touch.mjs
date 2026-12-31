// By fingers only on an emulated phone, and really drawn: the title, the stick, the look, digging, the belt, the pack, the almanac.
// The phone lies on its side. `phone`: held upright. `desktop`: with the mouse on a wide screen.
//   pnpm --filter @vektor/tidewright build && pnpm --filter @vektor/tidewright touch [out/] [desktop|phone]
// Some minutes: software rendering is slow.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { preview } from "vite-plus";
import { launch } from "./browser.mjs";

const { devices } = createRequire(import.meta.url)("playwright");
const KINDS = ["desktop", "landscape", "phone"];
const kind = process.argv.find((a) => KINDS.includes(a)) ?? "landscape";
const folder = process.argv.slice(2).find((a) => !KINDS.includes(a));
const out = folder && resolve(process.env.INIT_CWD ?? ".", folder);
if (out) mkdirSync(out, { recursive: true });
const wide = kind === "desktop";
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failures.push(what);
};
const server = await preview({ root: process.cwd(), preview: { port: 0 } });
const browser = await launch();
let page;
try {
  const context = await browser.newContext(
    wide
      ? { viewport: { width: 800, height: 450 } }
      : { ...devices[`iPhone 13${kind === "landscape" ? " landscape" : ""}`], deviceScaleFactor: 1 }, // prettier-ignore
  );
  page = await context.newPage();
  page.setDefaultTimeout(120_000);
  page.on("pageerror", (e) => failures.push(String(e)));
  page.on("console", (m) => m.type() === "error" && failures.push(m.text()));
  await page.goto(`${server.resolvedUrls.local[0]}?tour&fixed&texels=64${wide ? "&tier=low" : ""}`); // prettier-ignore
  await page.waitForFunction(() => window.tour, null, { polling: 200, timeout: 300_000 });
  await page.waitForFunction(() => !document.querySelector(":is(#start, #loading):not([hidden])"), null, { polling: 200, timeout: 300_000 }); // prettier-ignore
  if (kind === "phone") await page.getByRole("button", { name: "Play upright anyway" }).tap();
  const world = (read) =>
    page.evaluate((code) => new Function("w", `return ${code}`)(window.tour.sim.world), read);
  const press = (what) => (wide ? what.click() : what.tap());
  const button = (name) => page.getByRole("button", { name, exact: true });
  let shots = 0;
  const picture = async (name) => {
    if (!out) return;
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/${kind}-${++shots}-${name}.png` });
  };
  await picture("title");
  await press(button("Play"));
  await page.waitForFunction(() => window.tour.sim.world.onGround);
  if (!wide) {
    const client = await context.newCDPSession(page);
    const { width, height } = page.viewportSize();
    const touch = (type, x, y) => client.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] }); // prettier-ignore
    const [x, z] = await world("[w.x, w.z]");
    const low = height * (kind === "phone" ? 0.86 : 0.7);
    await touch("touchStart", width * 0.2, low);
    await touch("touchMove", width * 0.2, low - 45);
    await page.waitForFunction(([a, b]) => Math.hypot(window.tour.sim.world.x - a, window.tour.sim.world.z - b) > 0.5, [x, z]); // prettier-ignore
    await touch("touchEnd");
    check(true, "the left thumb walks");
    const pitch = await world("w.input.pitch");
    await touch("touchStart", width * 0.62, height * 0.35);
    for (let i = 1; i <= 8; i++) await touch("touchMove", width * 0.62, height * 0.35 + i * 16);
    await page.waitForFunction((p) => window.tour.sim.world.input.pitch < p - 0.4, pitch);
    await touch("touchEnd");
    check(true, "a drag on the right looks down");
    const dig = await page.locator(".pad-hold", { hasText: "Dig" }).boundingBox();
    await touch("touchStart", dig.x + dig.width / 2, dig.y + dig.height / 2);
    await page.waitForFunction(() => [...window.tour.sim.world.bag.values()].reduce((a, b) => a + b, 0) >= 2); // prettier-ignore
    await touch("touchEnd");
    check(true, "the button digs while it is held");
  }
  await picture("play");
  await press(page.locator(".slot").nth(2));
  check((await page.evaluate(() => window.tour.belt.at)) === 2, "a tap takes a place of the belt");
  await press(page.locator(".gauge"));
  await page.getByText("Tomorrow").waitFor();
  await picture("almanac");
  await press(page.getByRole("navigation").getByRole("button", { name: "Pack", exact: true }));
  await picture("pack");
  await press(button("Close"));
  await page.waitForFunction(() => !window.tour.session.paused);
  if (!wide) {
    await page.locator(".pad-tap", { hasText: "Pack" }).tap();
    await page.getByText("What you carry").waitFor();
    check(true, "the round button opens the pack");
    await press(button("Close"));
  }
  // The first night, faster.
  await page.evaluate(() => {
    const { sim } = window.tour;
    sim.world.hour = Math.round(0.79 * 420 * 60);
    sim.world.water.settle(sim.world.seaLevel());
  });
  await picture("night");
  await press(page.locator(".round.pause"));
  await button("Go on").waitFor();
  await picture("pause");
} catch (e) {
  failures.push(String(e));
  if (out) await page?.screenshot({ path: `${out}/${kind}-failed.png` }).catch(() => {});
} finally {
  await browser.close();
  await server.close();
}
if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}
