// By fingers only on an emulated phone, drawn wherever it takes a picture: title, the stick, the leap, a break, the blade's two buttons in the lesson.
// The phone lies on its side. `phone`: held upright. `desktop`: with the mouse on a wide screen.
//   pnpm --filter @vektor/thaw build && pnpm --filter @vektor/thaw touch [out/] [desktop|phone]
// Some minutes: software rendering is slow, so nothing is drawn in between.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { preview } from "vite-plus";
import { launch, mute } from "./browser.mjs";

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
  page.setDefaultTimeout(150_000);
  page.on("pageerror", (e) => failures.push(String(e)));
  page.on("console", (m) => m.type() === "error" && failures.push(m.text()));
  await page.addInitScript(mute);
  await page.goto(`${server.resolvedUrls.local[0]}?tour&texels=64${wide ? "&tier=low" : ""}`);
  await page.waitForFunction(() => window.tour, null, { polling: 200, timeout: 300_000 });
  await page.waitForFunction(() => !document.querySelector(":is(#start, #loading):not([hidden])"), null, { polling: 200, timeout: 300_000 }); // prettier-ignore
  if (kind === "phone") await page.getByRole("button", { name: "Play upright anyway" }).tap();
  const world = (read) => page.evaluate((code) => new Function("w", `return ${code}`)(window.tour.sim.world), read); // prettier-ignore
  const until = (code) => page.waitForFunction((c) => new Function("w", `return ${c}`)(window.tour.sim.world), code, { polling: 100 }); // prettier-ignore
  const playing = (hall) => page.waitForFunction((id) => !window.tour.session.paused && window.tour.sim.world.hall.id === id, hall, { polling: 200 }); // prettier-ignore
  const press = (what) => (wide ? what.click() : what.tap());
  const button = (name) => page.getByRole("button", { name, exact: true });
  let shots = 0;
  const picture = async (name) => {
    // Drawn are some frames for each picture, also when nobody keeps it: what cannot be drawn shall be found.
    await page.evaluate(async () => {
      window.drawing = true;
      for (let k = 0; k < 4; k++) await new Promise(requestAnimationFrame);
      // The canvas keeps its last picture, and the browser has time to take it.
      window.drawing = false;
    });
    if (out) await page.screenshot({ path: `${out}/${kind}-${++shots}-${name}.png` });
  };
  await picture("title");
  await press(button("Set out"));
  await page.locator(".frost:not([hidden])").waitFor();
  await page.waitForFunction(() => {
    const pane = document.querySelector(".frost:not([hidden])");
    pane?.querySelector("button").click();
    return !pane;
  }, null, { polling: 300 }); // prettier-ignore
  await playing("gate");
  check(true, "a tap leads through the panes to the gate house");
  const client = await context.newCDPSession(page);
  const { width, height } = page.viewportSize();
  const points = new Map();
  /** Fingers by name; `null` lifts one. */
  const finger = async (name, at) => {
    const down = !points.has(name);
    if (at) points.set(name, { x: at[0], y: at[1], id: name === "stick" ? 1 : 2 });
    else points.delete(name);
    await client.send("Input.dispatchTouchEvent", { type: at ? (down ? "touchStart" : "touchMove") : "touchEnd", touchPoints: [...points.values()] }); // prettier-ignore
  };
  const middle = async (label) => {
    const b = await page.locator(".pad-hold", { hasText: label }).boundingBox();
    return [b.x + b.width / 2, b.y + b.height / 2];
  };
  const low = height * (kind === "phone" ? 0.8 : 0.66);
  if (!wide) {
    const x = await world("w.hero.x");
    await finger("stick", [width * 0.18, low]);
    await finger("stick", [width * 0.18 + 48, low]);
    await until(`w.hero.x > ${x + 1}`);
    check(true, "the left thumb runs");
    await finger("leap", await middle("Leap"));
    await until('["wind", "rise", "leap", "fall"].includes(w.hero.state)');
    check(true, "the button leaps, with the other thumb on the stick");
    await finger("leap", null);
    await finger("stick", null);
    check((await page.locator(".pad-hold:visible", { hasText: "Parry" }).count()) === 0, "without a guard there are no buttons for the blade"); // prettier-ignore
  } else {
    const x = await world("w.hero.x");
    await page.keyboard.down("KeyD");
    await until(`w.hero.x > ${x + 1}`);
    await page.keyboard.up("KeyD");
    check(true, "D runs");
  }
  await picture("play");
  await press(page.locator(".round.pause"));
  await button("Go on").waitFor();
  await picture("pause");
  await press(button("Learn to play"));
  await playing("lesson");
  await page.locator(".coach").waitFor();
  await picture("lesson");
  // To the guard at once.
  await page.evaluate(() => {
    const { hero } = window.tour.sim.world;
    Object.assign(hero, { x: 59, y: 3, vx: 0, vy: 0, state: "stand", dir: 1, top: 3 });
  });
  await until("w.against >= 0");
  // A thrust is over sooner than one can look: every step says what she does.
  await page.evaluate(() => {
    const { sim } = window.tour;
    const step = sim.step.bind(sim);
    window.seen = new Set();
    sim.step = () => {
      step();
      window.seen.add(sim.world.hero.state);
    };
  });
  /** Presses until she has thrust; a blow may have come in between. */
  const thrust = async (down, up) => {
    for (let i = 0; i < 20 && !(await page.evaluate(() => window.seen.has("thrust"))); i++) {
      await down();
      await page.waitForTimeout(300);
      await up();
      await page.waitForTimeout(200);
    }
    check(await page.evaluate(() => window.seen.has("thrust")), "she thrusts");
  };
  if (!wide) {
    await page.locator(".pad-hold", { hasText: "Parry" }).waitFor();
    check(true, "before a guard the buttons for the blade are there");
    const at = await middle("Thrust");
    await thrust(() => finger("hit", at), () => finger("hit", null)); // prettier-ignore
  } else {
    await page.mouse.move(width / 2, height / 2);
    await thrust(() => page.mouse.down(), () => page.mouse.up()); // prettier-ignore
  }
  // The lesson has gone on to its next step by now: no duel is to be seen here.
  await picture("next-step");
} catch (e) {
  failures.push(String(e?.stack ?? e));
  if (out) await page?.screenshot({ path: `${out}/${kind}-failed.png` }).catch(() => {});
} finally {
  await browser.close();
  await server.close();
}
if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}
