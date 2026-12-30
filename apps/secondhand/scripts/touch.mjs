// By fingers only on an emulated phone, and really drawn: the menu, a card, the stick, the dash. `desktop` instead: with the mouse on a wide screen.
//   pnpm --filter @vektor/secondhand build && pnpm --filter @vektor/secondhand touch out/ [desktop|landscape]
// About a minute and a half: software rendering is slow.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { preview } from "vite-plus";
import { launch } from "./browser.mjs";

const { devices } = createRequire(import.meta.url)("playwright");
const [, , folder = "out", kind = "phone"] = process.argv;
const out = resolve(process.env.INIT_CWD ?? ".", folder);
mkdirSync(out, { recursive: true });
const wide = kind === "desktop";
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failures.push(what);
};
const server = await preview({ root: process.cwd(), preview: { port: 0 } });
const browser = await launch();
try {
  const context = await browser.newContext(
    wide
      ? { viewport: { width: 800, height: 450 } }
      : { ...devices[`iPhone 13${kind === "landscape" ? " landscape" : ""}`], deviceScaleFactor: 1 }, // prettier-ignore
  );
  const page = await context.newPage();
  page.setDefaultTimeout(90_000);
  page.on("pageerror", (e) => failures.push(String(e)));
  page.on("console", (m) => m.type() === "error" && failures.push(m.text()));
  await page.goto(`${server.resolvedUrls.local[0]}?tour&fixed&texels=64${wide ? "&tier=low" : ""}`); // prettier-ignore
  await page.waitForFunction(() => window.tour, null, { polling: 200 });
  await page.locator(".loading").waitFor({ state: "detached" });
  if (kind === "phone") await page.getByRole("button", { name: "Play upright anyway" }).tap();
  const world = (read) =>
    page.evaluate((code) => new Function("w", `return ${code}`)(window.tour.sim.world), read);
  const press = (what) => (wide ? what.click() : what.tap());
  let shots = 0;
  const picture = async (name) => {
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/${kind}-${++shots}-${name}.png` });
  };
  await picture("menu");
  await press(page.getByRole("button", { name: "Tonight" }));
  await page.locator(".card:not(:disabled)").first().waitFor();
  await picture("cards");
  await press(page.locator(".card").nth(1));
  await page.waitForFunction(() => window.tour.sim.world.phase === "loop");
  if (!wide) {
    const [x, y] = await world("[w.living.x, w.living.y]");
    const client = await context.newCDPSession(page);
    const { width, height } = page.viewportSize();
    const touch = (type, dx, dy) =>
      client.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x: width * 0.22 + dx, y: height * 0.8 + dy }],
      });
    await touch("touchStart", 0, 0);
    await touch("touchMove", 45, 0);
    await page.waitForTimeout(2500);
    await touch("touchEnd");
    check((await world("w.living.x")) > x + 0.5, `the thumb walks, from ${x}, ${y}`);
    await page.locator(".pad-hold").tap();
    await page.waitForTimeout(100);
  }
  await page.evaluate(() => (window.tour.sim.timeScale = 4));
  await page.waitForFunction(() => window.tour.sim.world.tick > 500);
  await page.evaluate(() => (window.tour.sim.timeScale = 1));
  await picture("loop");
  check((await world("w.phase")) !== "arm", "the night goes on");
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
