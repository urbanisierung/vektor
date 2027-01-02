// By fingers only on an emulated phone: the menu, the look, taking, giving, the stick, the jump, and out of the first room.
//   pnpm --filter @vektor/fairshare build && pnpm --filter @vektor/fairshare touch [out/] [portrait]
// Drawn are only its pictures, and those only with a folder: software rendering is slow.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { preview } from "vite-plus";
import { fingers } from "../../../packages/shell/phone.mjs";
import { launch, mute } from "./browser.mjs";

const { devices } = createRequire(import.meta.url)("playwright");
const args = process.argv.slice(2);
const upright = args.includes("portrait");
const folder = args.find((a) => a !== "portrait");
const out = folder && resolve(process.env.INIT_CWD ?? ".", folder);
if (out) mkdirSync(out, { recursive: true });
/** Pixels for an angle, at most what a thumb drags in one go. */
const far = (v, per) => Math.max(-60, Math.min(60, v / per));
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failures.push(what);
};
const server = await preview({ root: process.cwd(), preview: { port: 0 } });
const browser = await launch();
try {
  const context = await browser.newContext({ ...devices[`iPhone 13${upright ? "" : " landscape"}`], deviceScaleFactor: 1 }); // prettier-ignore
  const page = await context.newPage();
  page.setDefaultTimeout(90_000);
  page.on("pageerror", (e) => failures.push(String(e)));
  page.on("console", (m) => m.type() === "error" && failures.push(m.text()));
  await page.addInitScript(mute);
  await page.goto(`${server.resolvedUrls.local[0]}?tour&fixed&texels=64`);
  await page.waitForFunction(() => window.tour, null, { polling: 200 });
  await page.locator(".loading").waitFor({ state: "detached" });
  if (upright) await page.getByRole("button", { name: "Play upright anyway" }).tap();
  const world = (read) =>
    page.evaluate((code) => new Function("w", `return ${code}`)(window.tour.sim.world), read);
  const until = (code) =>
    page.waitForFunction((c) => new Function("w", `return ${c}`)(window.tour.sim.world), code, { polling: 40, timeout: 30_000 }); // prettier-ignore
  let shots = 0;
  const picture = async (name) => {
    if (!out) return;
    await page.evaluate(async () => {
      window.tour.session.hold = true;
      window.drawing = true;
      for (let k = 0; k < 3; k++) await new Promise(requestAnimationFrame);
    });
    await page.screenshot({ path: `${out}/phone-${++shots}-${name}.png` });
    await page.evaluate(() => {
      window.drawing = false;
      window.tour.session.hold = false;
    });
  };
  const { width, height } = page.viewportSize();
  const touch = await fingers(page);
  /** Drags on the right half until one looks there. */
  const look = async (x, y, z) => {
    for (let i = 0; i < 60; i++) {
      const [yaw, pitch] = await page.evaluate(
        ([px, py, pz]) => {
          const { world: w } = window.tour.sim;
          const [dx, dy, dz] = [px - w.me.x, py - w.eyeY(), pz - w.me.z];
          const turn = Math.atan2(-dx, -dz) - w.me.yaw;
          return [Math.atan2(Math.sin(turn), Math.cos(turn)), Math.atan2(dy, Math.hypot(dx, dz)) - w.me.pitch]; // prettier-ignore
        },
        [x, y, z],
      );
      if (Math.abs(yaw) < 0.05 && Math.abs(pitch) < 0.05) return;
      const [ax, ay] = [width * 0.6, height * 0.36];
      await touch.down(2, ax, ay);
      for (let k = 1; k <= 4; k++) {
        await touch.move(2, ax - (far(yaw, 0.0052) * k) / 4, ay - (far(pitch, 0.0046) * k) / 4); // prettier-ignore
        await page.waitForTimeout(20);
      }
      await touch.up(2);
      await page.waitForTimeout(60);
    }
    throw new Error(`cannot look at ${x} ${y} ${z}`);
  };
  const press = (name) =>
    page.locator(".sticks button", { hasText: new RegExp(`^${name}$`) }).tap();

  await picture("menu");
  await page.getByRole("button", { name: "First room" }).tap();
  await page.waitForFunction(() => !window.tour.session.paused, null, { polling: 50 });
  await picture("room");
  check(!(await page.locator(".sticks button", { hasText: "From me" }).isVisible()), "what concerns oneself is not there yet"); // prettier-ignore
  await look(11, 1.5, 11);
  await press("Take");
  await until("w.hook === 1");
  check(true, "a finger looks, and Take takes hold");
  await look(7, 0.5, 6);
  await press("Give");
  await until("w.count === 1");
  check((await world("w.things[0].s")) === 2, "Give gives");
  await press("Undo");
  await until("w.count === 0");
  check(true, "Undo takes it back");
  await press("Give");
  await until("w.count === 1");
  await look(7, 3.6, 0);
  const [sx, sy] = [width * 0.2, height * 0.72];
  await touch.down(1, sx, sy);
  await touch.move(1, sx, sy - 52);
  await until("w.me.z < 8.8");
  const jump = async () => {
    const box = await page.locator(".sticks button", { hasText: /^Jump$/ }).boundingBox();
    await touch.down(3, box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(80);
    await touch.up(3);
  };
  // Again whenever one stands: a person does not count either.
  for (let i = 0; i < 24 && !(await world("w.done")); i++) {
    if (await world("w.me.ground")) await jump();
    await page.waitForTimeout(250);
  }
  await until("w.done");
  await touch.up(1);
  await page.getByRole("button", { name: "Next, please" }).waitFor();
  check(true, "the thumbs walk and jump out of the first room");
  await picture("results");
} catch (e) {
  failures.push(String(e));
  const page = browser.contexts()[0]?.pages()[0];
  console.log(await page?.evaluate(() => JSON.stringify({ ...window.tour?.sim.world.me, input: window.tour?.sim.world.input, count: window.tour?.sim.world.count }))); // prettier-ignore
} finally {
  await browser.close();
  await server.close();
}
if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}
