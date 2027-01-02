// By fingers only on an emulated phone, and really drawn: the menu, a farm begun, the stick, the button, two fingers' worth of looking. `desktop` instead: with the mouse on a wide screen.
//   pnpm --filter @vektor/slowacre build && pnpm --filter @vektor/slowacre touch [out/] [desktop|landscape]
// Some minutes: software rendering is slow.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { preview } from "vite-plus";
import { launch } from "./browser.mjs";

const { devices } = createRequire(import.meta.url)("playwright");
const KINDS = ["desktop", "landscape"];
const kind = process.argv.find((a) => KINDS.includes(a)) ?? "phone";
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
try {
  const context = await browser.newContext(
    wide
      ? { viewport: { width: 800, height: 450 } }
      : { ...devices[`iPhone 13${kind === "landscape" ? " landscape" : ""}`], deviceScaleFactor: 1 }, // prettier-ignore
  );
  const page = await context.newPage();
  page.setDefaultTimeout(240_000);
  page.on("pageerror", (e) => failures.push(String(e)));
  page.on("console", (m) => m.type() === "error" && failures.push(m.text()));
  await page.goto(`${server.resolvedUrls.local[0]}?tour&texels=64${wide ? "&tier=low" : ""}`); // prettier-ignore
  await page.waitForFunction(() => window.tour, null, { polling: 200 });
  await page.locator(".loading").waitFor({ state: "detached" });
  if (kind === "phone") await page.getByRole("button", { name: "Play upright anyway" }).tap();
  const world = (read) =>
    page.evaluate((code) => new Function("w", `return ${code}`)(window.tour.sim.world), read);
  const press = (what) => (wide ? what.click() : what.tap());
  let shots = 0;
  const picture = async (name) => {
    if (!out) return;
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/${kind}-${++shots}-${name}.png` });
  };
  const button = (name) => page.getByRole("button", { name }).first();
  await picture("menu");
  await press(button("Set off"));
  await page.locator(".menu.letter").waitFor();
  await picture("letter");
  await press(button("Get up"));
  await page.waitForFunction(() => window.tour.sim.world.phase !== "morning");
  await picture("day");
  if (!wide) {
    const client = await context.newCDPSession(page);
    const { width, height } = page.viewportSize();
    const touch = (type, x, y) =>
      client.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x, y }],
      });
    const drag = async (x, y, dx, dy, ms) => {
      await touch("touchStart", x, y);
      for (let i = 1; i <= 4; i++) await touch("touchMove", x + (dx * i) / 4, y + (dy * i) / 4);
      await page.waitForTimeout(ms);
      await touch("touchEnd");
    };
    const at = await world("[w.me.x, w.me.z]");
    await drag(width * 0.2, height * 0.8, 0, -45, 2500);
    const to = await world("[w.me.x, w.me.z]");
    check(Math.hypot(to[0] - at[0], to[1] - at[1]) > 0.5, `the left thumb walks, to ${to}`);
    const [zoom, turn] = await page.evaluate(() => [window.tour.eye.zoom, window.tour.eye.turn]);
    await drag(width * 0.72, height * 0.45, 90, 0, 1500);
    await drag(width * 0.72, height * 0.45, 0, 90, 1500);
    const [zoom2, turn2] = await page.evaluate(() => [window.tour.eye.zoom, window.tour.eye.turn]);
    check(Math.abs(turn2 - turn) > 0.1, "the right one turns the picture");
    check(Math.abs(zoom2 - zoom) > 0.03, "and goes further away");
    await picture("further");
    // Beside a bed, the button works.
    await page.evaluate(() => {
      const { world: w } = window.tour.sim;
      const t = w.things.find((o) => o.kind === "bed" && !w.bed(o.n).crop);
      Object.assign(w.me, { x: t.x, z: t.z, px: t.x, pz: t.z });
    });
    await page.waitForFunction(() => window.tour.sim.world.aim?.kind === "bed");
    // Held for a few of these slow pictures.
    const thumb = await page.locator(".pad-hold").boundingBox();
    await drag(thumb.x + thumb.width / 2, thumb.y + thumb.height / 2, 0, 0, 4000);
    check((await world("w.s.plates.flatMap((p) => p.beds).filter((b) => b.crop).length")) > 0, "the button sows"); // prettier-ignore
    await press(page.locator(".tools .book"));
    await page.locator(".menu .tabs").waitFor();
    await picture("book");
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
