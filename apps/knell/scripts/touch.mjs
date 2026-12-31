// By thumbs only on an emulated phone: the title, the way down, walking, looking, a dodge, a fight with the first verger, a break.
//   pnpm --filter @vektor/knell build && pnpm --filter @vektor/knell touch [out/] [phone]
// `phone`: held upright. Drawn are only its pictures, and those only with a folder. About a minute.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { preview } from "vite-plus";
import { launch, mute } from "./browser.mjs";

const { devices } = createRequire(import.meta.url)("playwright");
const args = process.argv.slice(2);
const upright = args.includes("phone");
const folder = args.find((a) => a !== "phone");
const out = folder && resolve(process.env.INIT_CWD ?? ".", folder);
if (out) mkdirSync(out, { recursive: true });
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failures.push(what);
};
const server = await preview({ root: process.cwd(), preview: { port: 0 } });
const browser = await launch();
try {
  const context = await browser.newContext({
    ...devices[`iPhone 13${upright ? "" : " landscape"}`],
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(60_000);
  page.on("pageerror", (e) => failures.push(String(e)));
  page.on("console", (m) => m.type() === "error" && failures.push(m.text()));
  await page.addInitScript(mute);
  await page.goto(`${server.resolvedUrls.local[0]}?tour&tier=phone&texels=64`);
  await page.waitForFunction(() => window.tour, null, { polling: 200, timeout: 180_000 });
  await page.waitForFunction(() => !document.querySelector(":is(#start, #loading):not([hidden])"), null, { polling: 200, timeout: 180_000 }); // prettier-ignore
  if (upright) await page.getByRole("button", { name: "Play upright anyway" }).tap();
  const world = (read) =>
    page.evaluate((code) => new Function("w", `return ${code}`)(window.tour.sim.world), read);
  const button = (name) => page.getByRole("button", { name, exact: true });
  let shots = 0;
  const picture = async (name) => {
    if (!out) return;
    await page.evaluate(async () => {
      const { session } = window.tour;
      const { hold } = session;
      session.hold = true;
      window.drawing = true;
      for (let k = 0; k < 4; k++) await new Promise(requestAnimationFrame);
      // The canvas keeps the last one; more of them would starve the screenshot.
      window.drawing = false;
      await window.device.queue.onSubmittedWorkDone();
      await new Promise((done) => setTimeout(done, 1500)); // until it is on the page, too
      session.hold = hold;
    });
    await page.screenshot({
      path: `${out}/${upright ? "phone" : "wide"}-${++shots}-${name}.png`,
      timeout: 120_000,
    });
  };
  await picture("title");
  await button("Settings").tap();
  await page.getByRole("button", { name: "Large" }).tap();
  await picture("settings");
  await page.getByRole("button", { name: "Medium" }).tap();
  await button("Back").tap();
  await button("Go down").tap();
  await picture("voices");
  await page.getByRole("button", { name: "True bells" }).tap();
  await page.locator(".pad-hold.light").waitFor();
  check(true, "the buttons for the thumbs are there");
  const { width, height } = page.viewportSize();
  const client = await context.newCDPSession(page);
  const touch = (type, x, y) =>
    client.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x, y }],
    });
  const [lx, ly] = [width * 0.2, height * (upright ? 0.8 : 0.7)];
  /** The left thumb holds a direction for a while. */
  const walk = async (dx, dy, ms) => {
    await touch("touchStart", lx, ly);
    await touch("touchMove", lx + dx, ly + dy);
    await page.waitForTimeout(ms);
    await touch("touchEnd");
  };
  await page.waitForTimeout(1500); // the first frames may take their time
  const from = await world("[w.x, w.z]");
  await walk(0, -30, 900);
  const to = await world("[w.x, w.z]");
  check(Math.hypot(to[0] - from[0], to[1] - from[1]) > 0.8, "the left thumb walks");
  const yaw = await page.evaluate(() => window.tour.eye.yaw);
  await touch("touchStart", width * 0.66, height * 0.3);
  for (let i = 1; i <= 5; i++) await touch("touchMove", width * 0.66 - i * 16, height * 0.3);
  await touch("touchEnd");
  await page.waitForTimeout(100);
  check((await page.evaluate(() => window.tour.eye.yaw)) > yaw + 0.2, "the right thumb looks around"); // prettier-ignore
  const press = (name) => page.locator(`.pad-hold.${name}`).tap();
  await press("dodge");
  await page.waitForFunction(() => window.tour.sim.world.act === "dodge", null, { polling: 5, timeout: 5000 }); // prettier-ignore
  check(true, "Dodge dodges");
  await page.waitForTimeout(800);
  await picture("stair");
  // To the first of them: looking is done for the thumb here, walking and striking is not.
  const foe = "w.foes.filter((f) => f.up).toSorted((a, b) => Math.hypot(a.x - w.x, a.z - w.z) - Math.hypot(b.x - w.x, b.z - w.z))[0]"; // prettier-ignore
  const aim = () =>
    page.evaluate((code) => {
      const { sim, eye } = window.tour;
      const w = sim.world;
      const f = new Function("w", `return ${code}`)(w);
      eye.yaw = Math.atan2(-(f.x - w.x), -(f.z - w.z));
      return Math.hypot(f.x - w.x, f.z - w.z);
    }, foe);
  const bronze = await world("w.p.bronze");
  let fought = false;
  for (let i = 0; i < 160 && (await world("w.p.bronze")) === bronze; i++) {
    const far = await aim();
    if (far > 2.1) await walk(0, -48, Math.min(700, far * 160));
    else {
      await press("light");
      await page.waitForTimeout(240);
      if (!fought && (fought = true)) await picture("fight");
    }
    if ((await world("w.life")) < 45 && (await world("w.draughts")) > 0) {
      await page.locator(".pad-tap.drink").tap();
      await page.waitForTimeout(900);
    }
  }
  check((await world("w.p.bronze")) > bronze, "a foe is brought down by thumbs only");
  await button("Pause").tap();
  check(await page.getByText("A rest between strokes").isVisible(), "the pause button pauses");
  check(await page.getByText("Everything is kept").isVisible(), "and says that everything is kept");
  await picture("break");
  await button("Leave it for today").tap();
  check(await button("Go on").isVisible(), "it can be gone on with");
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
