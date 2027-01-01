// By fingers only on an emulated phone, and really drawn: the title, a card, the stick, the button for the blades, a break, the map.
// The phone lies on its side. `phone`: held upright. `desktop`: with the mouse on a wide screen.
//   pnpm --filter @vektor/shortcut build && pnpm --filter @vektor/shortcut touch [out/] [desktop|phone]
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
  page.setDefaultTimeout(180_000);
  page.on("pageerror", (e) => failures.push(String(e)));
  page.on("console", (m) => m.type() === "error" && failures.push(m.text()));
  await page.goto(`${server.resolvedUrls.local[0]}?tour&fixed&texels=64${wide ? "&tier=low" : ""}`); // prettier-ignore
  await page.waitForFunction(() => window.tour, null, { polling: 200, timeout: 400_000 });
  await page.waitForFunction(() => !document.querySelector(":is(#start, #loading):not([hidden])"), null, { polling: 200, timeout: 400_000 }); // prettier-ignore
  if (kind === "phone") await page.getByRole("button", { name: "Play upright anyway" }).tap();
  const press = (what) => (wide ? what.click() : what.tap());
  const button = (name) => page.getByRole("button", { name, exact: true });
  let shots = 0;
  const picture = async (name) => {
    if (!out) return;
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/${kind}-${++shots}-${name}.png` });
  };
  await picture("title");
  const hidden = await page.evaluate(() =>
    [...document.querySelectorAll(".menu.home :is(h1, p, button)")].flatMap((e) => {
      const r = e.getBoundingClientRect();
      const at = (x) => document.elementFromPoint(x, r.top + r.height / 2);
      const free = r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight && e.scrollWidth <= e.clientWidth + 1; // prettier-ignore
      const seen = e.tagName !== "BUTTON" || [r.left + 6, r.right - 6].every((x) => e.contains(at(x))); // prettier-ignore
      return free && seen ? [] : [e.textContent];
    }),
  );
  check(hidden.length === 0, `nothing on the title is cut off or covered ${hidden.join(", ")}`);
  await press(button("First night"));
  await button("Start the engine").waitFor();
  await picture("card");
  await press(button("Start the engine"));
  await page.waitForFunction(() => !window.tour.session.paused);
  if (!wide) {
    // The stick appears with the first frame of the ride, which takes long here.
    await page.locator(".sticks:not([hidden])").waitFor();
    const client = await context.newCDPSession(page);
    const { width, height } = page.viewportSize();
    const touch = (type, x, y) => client.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] }); // prettier-ignore
    const x = await page.evaluate(() => window.tour.sim.world.mowers[0].x);
    const low = height * (kind === "phone" ? 0.84 : 0.7);
    await touch("touchStart", width * 0.2, low);
    await touch("touchMove", width * 0.2 + 45, low);
    await page.waitForFunction((from) => Math.abs(window.tour.sim.world.mowers[0].x - from) > 0.9, x); // prettier-ignore
    await touch("touchEnd");
    check(true, "the left thumb rides");
    const lift = await page.locator(".pad-hold", { hasText: "Blades up" }).boundingBox();
    await touch("touchStart", lift.x + lift.width / 2, lift.y + lift.height / 2);
    await page.waitForFunction(() => window.tour.sim.world.mowers[0].up);
    await touch("touchEnd");
    await page.waitForFunction(() => !window.tour.sim.world.mowers[0].up);
    check(true, "the button lifts the blades while it is held");
  }
  await picture("ride");
  await press(page.locator(".round.pause"));
  await button("Ride on").waitFor();
  await picture("pause");
  await press(button("Leave"));
  await press(button("Gardens"));
  await page.locator(".packet").first().waitFor();
  check((await page.locator(".packet").count()) === 8, "the map shows eight nights");
  await picture("map");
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
