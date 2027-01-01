// By fingers only on an emulated phone, and really drawn: the title, a tap on a sleeper, the dreams, two fingers, winding back, the moon's track.
// The phone lies on its side. `phone`: held upright. `desktop`: with the mouse on a wide screen.
//   pnpm --filter @vektor/nightcap build && pnpm --filter @vektor/nightcap touch [out/] [desktop|phone]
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
  await page.waitForFunction(() => window.tour && !document.querySelector(":is(#start, #loading):not([hidden])"), null, { polling: 200, timeout: 300_000 }); // prettier-ignore
  const upright = page.getByRole("button", { name: "Play upright anyway" });
  if (kind === "phone" && (await upright.isVisible())) await upright.tap();
  const read = (code) => page.evaluate((c) => new Function("t", "w", `return ${c}`)(window.tour, window.tour.sim.night.world), code); // prettier-ignore
  const until = (code) => page.waitForFunction((c) => new Function("t", "w", `return ${c}`)(window.tour, window.tour.sim.night.world), code, { polling: 50 }); // prettier-ignore
  /** The night goes on until this is so: drawn in software it would take minutes. */
  const pass = (code) =>
    page.evaluate((c) => {
      const { sim } = window.tour;
      const so = new Function("t", "w", `return ${c}`);
      for (let i = 0; i < 6000 && !so(window.tour, sim.night.world); i++) sim.step();
      if (!so(window.tour, sim.night.world)) throw new Error(`never: ${c}`);
    }, code);
  const press = (what) => (wide ? what.click() : what.tap());
  const button = (name) => page.getByRole("button", { name, exact: true });
  let shots = 0;
  const picture = async (name) => {
    if (!out) return;
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/${kind}-${++shots}-${name}.png` });
  };
  /** Where a sleeper is on the page. */
  const place = (who) =>
    page.evaluate((i) => {
      const { scene, eye } = window.tour;
      const at = { x: 0, y: 0 };
      if (!scene.where(i, at)) return null;
      eye.picture(at.x, at.y, at);
      const box = document.getElementById("view").getBoundingClientRect();
      return { x: box.left + at.x * box.width, y: box.top + at.y * box.height };
    }, who);
  /** Until the picture has stopped gliding, or a finger comes down where the sleeper was. Counted in pictures: seconds can go by without one here. */
  const still = () =>
    page.evaluate(async () => {
      const { eye } = window.tour;
      for (let calm = 0, was = NaN; calm < 4;) {
        await new Promise(requestAnimationFrame);
        const now = eye.x + eye.y * 7 + eye.right - eye.left;
        calm = Math.abs(now - was) < 0.01 ? calm + 1 : 0;
        was = now;
      }
    });
  await picture("title");
  await press(page.getByRole("button", { name: /^Begin: / }));
  await pass("w.active(0) && w.s[0] > 28");
  if (kind === "phone") {
    // Upright one begins near enough for a finger, goes along with the first of them, and has the whole stage as a strip.
    await page.waitForTimeout(3000);
    const first = await place(0);
    const { width } = page.viewportSize();
    check(first.x > 0 && first.x < width, "the picture goes along with the first sleeper");
    // The picture comes nearer by and by, and few are drawn in a second here.
    await until(`(1.25 / (t.eye.right - t.eye.left)) * ${width} > 34`);
    check(true, "a sleeper is tall enough for a finger");
    const strip = await page.locator(".strip").boundingBox();
    const here = await read("t.eye.x");
    await page.touchscreen.tap(strip.x + strip.width * 0.8, strip.y + strip.height / 2);
    await until(`t.eye.x > ${here} + 5`);
    await page.waitForTimeout(1200);
    check((await read("t.eye.x")) > here + 5, "a tap on the strip looks at another part of the stage, and stays there"); // prettier-ignore
    await picture("strip");
    await press(button("The whole town"));
    await until("t.eye.zoom === 1");
    await press(button("The whole town"));
    await until("t.eye.zoom > 1.5");
    check(true, "one button shows the whole town and goes back to the sleepers");
  }
  await press(button("Plan: time stands still"));
  await until("t.desk.plan");
  await still();
  const at = await place(0);
  if (wide) await page.mouse.click(at.x, at.y);
  else await page.touchscreen.tap(at.x, at.y);
  await until("w.used === 1");
  check((await read("w.s[4]")) === 4, "one tap on a sleeper gives the dream in hand");
  await picture("given");
  await press(button("Call the dream back"));
  await until("w.s[4] === 0");
  check(true, "the cross calls it back");
  if (!wide) {
    // Two fingers.
    const client = await context.newCDPSession(page);
    const { width, height } = page.viewportSize();
    const touch = (type, ...points) => client.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) }); // prettier-ignore
    const [mx, my] = [width * 0.5, height * 0.45];
    await touch("touchStart", [mx - 30, my], [mx + 30, my]);
    for (let i = 1; i <= 6; i++) await touch("touchMove", [mx - 30 - i * 12, my], [mx + 30 + i * 12, my]); // prettier-ignore
    await touch("touchEnd");
    await until("t.eye.zoom > 1.5");
    check((await read("w.used")) === 1, "two fingers bring the town nearer, and give nothing");
    await picture("near");
    await press(button("The whole town"));
    await until("t.eye.zoom === 1");
  }
  await press(button("Plan: time stands still"));
  await until("!t.desk.plan");
  await pass("w.tick > 700");
  const box = await page.locator(".track").boundingBox();
  const [x, y] = [box.x + box.width * 0.045, box.y + box.height / 2];
  if (wide) await page.mouse.click(x, y);
  else await page.touchscreen.tap(x, y);
  await until("w.tick < 420 && !t.desk.held");
  check((await read("w.used")) === 0 || (await read("w.tick")) < 420, "a tap on the moon's track goes back in the night"); // prettier-ignore
  const wind = await page.locator(".round.wind").boundingBox();
  const before = await read("w.tick");
  if (wide) {
    await page.mouse.move(wind.x + 20, wind.y + 20);
    await page.mouse.down();
  } else {
    const client = await context.newCDPSession(page);
    await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: wind.x + 20, y: wind.y + 20 }] }); // prettier-ignore
    page.lift = () =>
      client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }
  await until(`t.desk.winding < 0 || w.tick < ${before - 60}`);
  await page.waitForTimeout(300);
  await (wide ? page.mouse.up() : page.lift());
  await until("!t.desk.held");
  check(true, "the round arrow winds back while it is held");
  // The night to its end: the mole for whoever walks in front.
  await pass("w.active(0) && w.s[0] > 28 && w.s[2] > 0");
  await press(page.locator(".dreams button").first());
  await press(button("Plan: time stands still"));
  await until("t.desk.plan");
  await still();
  const again = await place(0);
  if (wide) await page.mouse.click(again.x, again.y);
  else await page.touchscreen.tap(again.x, again.y);
  await until("w.used >= 1");
  check((await read("w.s[4]")) === 4, "the one in front has the mole");
  await press(button("Plan: time stands still"));
  await press(button("Fast"));
  check((await read("t.desk.speed")) === 3, "the double arrow lets it run");
  await pass("w.home >= 2");
  await picture("home");
  await press(page.locator(".menu-button"));
  await button("Go on").waitFor();
  await picture("pause");
  await press(button("Go on"));
  await page.evaluate(() => (window.tour.desk.speed = 60));
  await page.locator(".menu.results").waitFor();
  check(
    (await read("(t.kept.marks.drift & 1) === 1")) === true,
    "the first night is won by fingers",
  );
  await picture("results");
  await press(button("The town"));
  await picture("town");
} catch (e) {
  failures.push(String(e));
  // How far the night is, for whoever has to find out why it did not end.
  console.log(await read("JSON.stringify({ used: w.used, home: w.home, count: w.count, tick: t.sim.night.tick, speed: t.desk.speed, plan: t.desk.plan, held: t.desk.held, x: [...w.s].filter((_, i) => i % 19 === 0) })").catch(String)); // prettier-ignore
  if (out) await page?.screenshot({ path: `${out}/${kind}-failed.png` }).catch(() => {});
} finally {
  await browser.close();
  await server.close();
}
if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}
