// Plays in a headless browser by real keys: the menu, the first rooms walked and solved by the keys that a person presses, undo, the results, what
// is written down; then the way of every room of the house by the program that knows them, in the real page.
//   pnpm --filter @vektor/fairshare build && pnpm --filter @vektor/fairshare play [out/]
// Drawn are only its pictures, and those only with a folder to put them in: software rendering is slow.
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { preview } from "vite-plus";
import { launch, mute } from "./browser.mjs";

const out = process.argv[2] && resolve(process.env.INIT_CWD ?? ".", process.argv[2]);
if (out) mkdirSync(out, { recursive: true });
const [width, height] = (process.env.SIZE ?? "960x540").split("x").map(Number);
// `SHORT=1`: only the first room, for a quick look at its pictures.
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failures.push(what);
};
const server = await preview({ root: process.cwd(), preview: { port: 0 } });
const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(60_000);
  page.on("pageerror", (e) => failures.push(String(e)));
  page.on("console", (m) => m.type() === "error" && failures.push(m.text()));
  await page.addInitScript(mute);
  // Surfaces are painted by the first frames: for pictures those have to be real.
  if (out) await page.addInitScript(() => void (window.drawing = true));
  await page.goto(`${server.resolvedUrls.local[0]}?tour${out ? "&tier=medium" : "&tier=low"}&texels=${process.env.TEXELS ?? 64}`); // prettier-ignore
  await page.waitForFunction(() => window.tour, null, { polling: 100, timeout: 120_000 });
  await page.locator(".loading").waitFor({ state: "detached" });
  if (out) {
    await page.evaluate(() => window.tour.engine.ready());
    await page.evaluate(() => void (window.drawing = false));
  }
  let shots = 0;
  const picture = async (name) => {
    if (!out) return;
    await page.evaluate(async () => {
      window.tour.session.hold = true;
      window.drawing = true;
      for (let k = 0; k < 6; k++) await new Promise(requestAnimationFrame);
    });
    await page.screenshot({ path: `${out}/${String(++shots).padStart(2, "0")}-${name}.png` });
    await page.evaluate(() => {
      window.drawing = false;
      window.tour.session.hold = false;
    });
  };
  const world = (read) =>
    page.evaluate((code) => new Function("w", `return ${code}`)(window.tour.sim.world), read);
  const until = (code) =>
    page.waitForFunction((c) => new Function("w", `return ${c}`)(window.tour.sim.world), code, { polling: 40, timeout: 30_000 }); // prettier-ignore
  const ready = () =>
    page.waitForFunction(() => !window.tour.session.paused, null, { polling: 50 });
  /** Turns by the arrow keys until one looks there. */
  const look = async (x, y, z) => {
    for (let i = 0; i < 200; i++) {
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
      const [key, off] = Math.abs(yaw) >= 0.05 ? [yaw > 0 ? "ArrowLeft" : "ArrowRight", yaw] : [pitch > 0 ? "ArrowUp" : "ArrowDown", pitch]; // prettier-ignore
      await page.keyboard.press(key, { delay: Math.min(600, 30 + Math.abs(off) * 330) });
      await page.waitForTimeout(40);
    }
    throw new Error(`cannot look at ${x} ${y} ${z}`);
  };

  await picture("menu");
  await page.keyboard.press("?");
  check(await page.locator(".coach-keys").isVisible(), "? shows the keys");
  await picture("keys");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Settings" }).click();
  await picture("settings");
  await page.getByRole("button", { name: "Back" }).click();
  await page.getByRole("button", { name: "Rooms", exact: true }).click();
  check(await page.locator(".room").nth(2).isDisabled(), "the third room is closed at first");
  await picture("rooms");
  await page.getByRole("button", { name: "Back" }).click();
  await page.getByRole("button", { name: "First room" }).click();
  await ready();
  check((await world("w.room.id")) === "morning", "the first room is there");
  const { sum } = await world("({ sum: w.sum })");
  await look(11, 1.5, 11);
  await page.keyboard.press("q", { delay: 60 });
  check((await world("w.hook")) === 1, "Q takes hold of the blue parcel");
  await look(7, 0.5, 6);
  await page.keyboard.press("e", { delay: 60 });
  await until("w.count === 1");
  check((await world("w.things[0].s")) === 2 && (await world("w.sum")) === sum, "E gives, and the sum stays"); // prettier-ignore
  await picture("given");
  await page.keyboard.press("z", { delay: 60 });
  await until("w.count === 0");
  check((await world("w.things[0].s")) === 1, "Z takes it back");
  await page.keyboard.press("e", { delay: 60 });
  await until("w.count === 1");
  await page.keyboard.press("Escape");
  const { x, tick } = await world("({ x: w.me.z, tick: w.tick })");
  await page.waitForTimeout(300);
  check((await world("w.tick")) === tick && (await world("w.me.z")) === x, "Escape halts the room");
  await picture("pause");
  await page.keyboard.press("Escape");
  await ready();
  await look(7, 3.6, 0);
  await page.keyboard.down("w");
  await until("w.me.z < 8.8");
  await page.keyboard.press("Space", { delay: 60 });
  await until("w.me.y > 1.9 && w.me.ground");
  await page.keyboard.press("Space", { delay: 60 });
  await until("w.done");
  await page.keyboard.up("w");
  await page.getByRole("button", { name: "Next, please" }).waitFor();
  check(await page.locator(".stamp.even").isVisible(), "and one walks out by W and Space, within the par"); // prettier-ignore
  await picture("results");
  check((await page.evaluate(() => JSON.parse(localStorage.fairshare).best.morning)) === 1, "it is written down"); // prettier-ignore

  // The rest by the program that knows the ways, in the page, at eight times the pace.
  const solve = async () => {
    await ready();
    const id = await world("w.room.id");
    await picture(id);
    await page.evaluate(() => window.tour.solve());
    await page.waitForFunction(() => window.tour.sim.world.done || window.tour.failed(), null, { polling: 60, timeout: 90_000 }); // prettier-ignore
    const failed = await page.evaluate(() => window.tour.failed());
    check(!failed, `${id} ${failed ?? "is solved in the page"}`);
    if (failed) throw new Error(`${id} is not solved`);
    await page.locator(".stamp").waitFor();
  };
  const leave = () => page.getByRole("button", { name: "To the entrance" }).click();
  let rooms = 1;
  const next = page.getByRole("button", { name: "Next, please" });
  while (await next.isVisible()) {
    if (process.env.SHORT) break;
    await next.click();
    await solve();
    rooms++;
  }
  if (!process.env.SHORT) {
    await picture("end");
    await leave();
    check(await page.getByRole("button", { name: "From the beginning" }).isVisible(), "the entrance knows that the house is done"); // prettier-ignore
    // Appeals stand in the list of rooms, below the room that they belong to.
    const appeals = page.locator(".room", { has: page.locator("b", { hasText: /^\+$/ }) });
    await page.getByRole("button", { name: "Rooms", exact: true }).click();
    await picture("list");
    const count = await appeals.count();
    for (let i = 0; i < count; i++) {
      if (i > 0) await page.getByRole("button", { name: "Rooms", exact: true }).click();
      await appeals.nth(i).click();
      await solve();
      rooms++;
      await leave();
    }
    check(rooms === (await page.evaluate(() => window.tour.rooms)), `everything is done, ${rooms} rooms`); // prettier-ignore
    await page.getByRole("button", { name: "Room of the day" }).click();
    await solve();
    await picture("day");
    await leave();
    check(await page.getByRole("button", { name: "Room of the day, done" }).isVisible(), "and the room of the day"); // prettier-ignore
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
