// By fingers only on an emulated phone, and really drawn: the title, the stick on foot and at the wheel, a borrowed car, paint, the map.
// The phone lies on its side. `phone`: held upright. `desktop`: with the mouse on a wide screen.
//   pnpm --filter @vektor/hueandcry build && pnpm --filter @vektor/hueandcry touch [out/] [desktop|phone]
// Every card is held against the shell's buttons in the corner. Some minutes: software rendering is slow.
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
  // Software draws without a pause, and a picture never gets its turn: while one is taken, frames wait.
  await page.addInitScript(() => {
    const next = window.requestAnimationFrame.bind(window);
    const held = [];
    let still = false;
    window.requestAnimationFrame = (call) => (still ? held.push(call) : next(call));
    window.still = (on) => {
      still = on;
      if (!on) for (const call of held.splice(0)) next(call);
    };
  });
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
  /** No card lies under the shell's buttons, and what it is there for can be pressed without scrolling. */
  const card = async (name) => {
    await page.waitForFunction(() => document.querySelector(".menu:not([hidden]) .plate .main"));
    const wrong = await page.evaluate(() => {
      const bad = [];
      const plate = document.querySelector(".menu:not([hidden]) .plate").getBoundingClientRect();
      for (const b of document.querySelectorAll(".game-tools button")) {
        const r = b.getBoundingClientRect();
        if (r.width && r.left < plate.right && r.right > plate.left && r.top < plate.bottom && r.bottom > plate.top) bad.push(`${b.textContent} lies on the card`); // prettier-ignore
      }
      // Its first line: a card that is too long must begin at its beginning.
      const first = document.querySelector(".menu:not([hidden]) .plate").firstElementChild;
      if (first.getBoundingClientRect().top < plate.top - 1) bad.push("its beginning is cut off");
      const text = document.querySelector(".menu:not([hidden]) .plate :is(h2, .spoken)");
      if (text && text.getBoundingClientRect().top < plate.top) bad.push("its first words are cut off"); // prettier-ignore
      const main = document.querySelector(".menu:not([hidden]) .plate .main");
      const m = main.getBoundingClientRect();
      const top = document.elementFromPoint((m.left + m.right) / 2, (m.top + m.bottom) / 2);
      if (m.top < 0 || m.bottom > innerHeight || top !== main) bad.push(`${main.textContent} is out of reach`); // prettier-ignore
      return bad.join(", ");
    });
    check(
      wrong === "",
      `the card "${name}" keeps its button in sight and the corner free ${wrong}`,
    );
    await picture(name);
  };
  const picture = async (name) => {
    if (!out) return;
    // Some frames with what is new, then the last of them stands.
    await page.evaluate(async () => {
      for (let k = 0; k < 4; k++) await new Promise(requestAnimationFrame);
      window.still(true);
      await window.tour.engine.context.device.queue.onSubmittedWorkDone();
    });
    await page.screenshot({ path: `${out}/${kind}-${++shots}-${name}.png` });
    await page.evaluate(() => window.still(false));
  };
  await picture("title");
  await press(button("Play"));
  await page.waitForFunction(() => window.tour.sim.world.open && !window.tour.session.paused);
  // The sticks come a frame after the town.
  if (!wide) await page.locator(".sticks:not([hidden]) .pad-hold").first().waitFor();
  const near = async () => {
    await page.waitForFunction(() => window.tour.sim.world.vehicles.some((o) => !o.kept && o.driver === 0)); // prettier-ignore
    await page.evaluate(() => {
      // The nearest parked car comes to me.
      const { world: w } = window.tour.sim;
      const { me } = w;
      const v = w.vehicles.find((o) => !o.kept && o.driver === 0);
      const [x, z] = [me.x + 2.4, me.z];
      Object.assign(v, {
        x,
        z,
        px: x,
        pz: z,
        vx: 0,
        vz: 0,
        driver: 0,
        way: null,
        yaw: Math.PI / 2,
      });
    });
  };
  if (!wide) {
    const client = await context.newCDPSession(page);
    const { width, height } = page.viewportSize();
    const touch = (type, x, y) => client.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] }); // prettier-ignore
    const [x, z] = await world("[w.me.x, w.me.z]");
    const low = height * (kind === "phone" ? 0.86 : 0.7);
    await touch("touchStart", width * 0.2, low);
    await page.waitForTimeout(300);
    await touch("touchMove", width * 0.2, low + 45);
    await page.waitForFunction(([a, b]) => Math.hypot(window.tour.sim.world.me.x - a, window.tour.sim.world.me.z - b) > 0.8, [x, z]); // prettier-ignore
    await touch("touchEnd");
    check(true, "the left thumb walks");
    await picture("walk");
    await near();
    const hold = async (label, until) => {
      const at = await page.locator(".pad-hold", { hasText: label }).boundingBox();
      await touch("touchStart", at.x + at.width / 2, at.y + at.height / 2);
      await page.waitForFunction(until);
      await touch("touchEnd");
    };
    await hold("Use", () => window.tour.sim.world.me.car);
    check(true, "the button gets into a car");
    const [cx, cz] = await world("[w.me.car.x, w.me.car.z]");
    await touch("touchStart", width * 0.2, low);
    await touch("touchMove", width * 0.2, low + 45);
    await page.waitForFunction(([a, b]) => Math.hypot(window.tour.sim.world.me.car.x - a, window.tour.sim.world.me.car.z - b) > 2, [cx, cz]); // prettier-ignore
    await touch("touchEnd");
    check(true, "the thumb points, and the car goes there");
    const brush = await world("w.me.brush");
    await page.locator(".pad-tap", { hasText: "Colour" }).tap();
    await page.waitForFunction((b) => window.tour.sim.world.me.brush !== b, brush);
    await hold("Paint", () => window.tour.sim.world.me.car?.over >= 0);
    check(await world("w.me.car.over === w.me.brush"), "colour and paint, by two buttons");
    await picture("drive");
    await page.locator(".pad-tap", { hasText: "Map" }).tap();
  } else {
    await near();
    await page.keyboard.press("KeyE", { delay: 200 });
    await page.waitForFunction(() => window.tour.sim.world.me.car);
    check(true, "E borrows a car");
    await picture("drive");
    await page.keyboard.press("KeyM");
  }
  await page.getByRole("heading", { name: /Palmouth/ }).waitFor();
  await press(page.locator(".pin.spray").first());
  await page.getByText(/^Marked:/).waitFor();
  check(true, "a place on the map can be marked");
  await card("map");
  await press(button("Close"));
  await page.waitForFunction(() => !window.tour.session.paused);
  // Somebody has seen it, in the rain at night.
  await page.evaluate(() => {
    const { world: w } = window.tour.sim;
    w.hour = 21.5;
    w.rain = w.rainTo = w.wet = 1;
    w.holdRain = true;
    w.deed("job");
    w.telling.push({ due: w.tick + 1, by: null, who: "A lady at a window", from: "call", street: "Lantern Street", x: w.me.x, z: w.me.z, deed: "job", heat: 30, seen: { foot: false, colour: 1 << (w.me.car.over < 0 ? w.me.car.base : w.me.car.over), kind: 1 << w.me.car.kind, coat: 1 << w.me.coat, plate: "?????", way: 2, far: 0 } }); // prettier-ignore
  });
  await page.locator(".slip:not([hidden])").waitFor();
  check(true, "the slip shows what they look for");
  const under = await page.evaluate(() => {
    const slip = document.querySelector(".slip");
    // Where it comes to rest.
    for (const move of slip.getAnimations()) move.finish();
    const a = slip.getBoundingClientRect();
    return [...document.querySelectorAll(".pad-tap, .pad-hold")].filter((b) => {
      const r = b.getBoundingClientRect();
      return r.width && r.left < a.right && r.right > a.left && r.top < a.bottom && r.bottom > a.top; // prettier-ignore
    }).map((b) => b.textContent).join(", "); // prettier-ignore
  });
  check(under === "", `no button lies on the slip ${under}`);
  await picture("slip");
  await press(page.getByRole("button", { name: "Pause", exact: true }));
  await button("Go on").waitFor();
  await card("pause");
  for (const name of ["Things that help", "Scrapbook"]) {
    await press(button(name));
    await page.getByRole("button", { name: "Done", exact: true }).waitFor();
    await card(name.split(" ")[0].toLowerCase());
    await press(button("Done"));
    await button("Go on").waitFor();
  }
  // The longest call, and how a job ends.
  await page.evaluate(() => {
    const { menu, JOBS } = window.tour;
    const long = JOBS.toSorted((a, b) => b.call.flat().join("").length - a.call.flat().join("").length)[0]; // prettier-ignore
    menu.call(long, () => {}, () => {}); // prettier-ignore
  });
  await card("call");
  await page.evaluate(() => {
    const { menu, JOBS } = window.tour;
    const job = JOBS.toSorted((a, b) => b.after.flat().join("").length - a.after.flat().join("").length)[0]; // prettier-ignore
    menu.won({ job, time: 60 * 200, statements: 2, strokes: [true, true, false] }, { opened: ["A new telephone rings"] }); // prettier-ignore
  });
  await card("won");
  await page.evaluate(() => window.tour.menu.pause());
  if (!wide) {
    // A telephone rings just where the small buttons are.
    await press(button("Go on"));
    await page.waitForFunction(() => !window.tour.session.paused);
    for (const [dx, dz] of [
      [-7, -5],
      [-9, 2],
      [-6, 6],
    ]) {
      // prettier-ignore
      await page.evaluate(
        async ([x, z]) => {
          const { world: w } = window.tour.sim;
          const p = [...w.city.places.values()].find((o) => o.kind === "phone");
          w.calm();
          w.rings = () => [{ phone: p.id, giver: "bruno" }];
          w.put(p.x + x, p.z + z);
          for (let k = 0; k < 14; k++) await new Promise(requestAnimationFrame);
        },
        [dx, dz],
      );
      const on = await page.evaluate(() => {
        const marks = [...document.querySelectorAll(".ringing")].map((q) => q.getBoundingClientRect()).filter((r) => r.width > 0); // prettier-ignore
        const buttons = [...document.querySelectorAll(".sticks .pad-tap, .sticks .pad-hold")].map((q) => q.getBoundingClientRect()).filter((r) => r.width > 0); // prettier-ignore
        return [marks.length, marks.some((m) => buttons.some((b) => m.left < b.right && m.right > b.left && m.top < b.bottom && m.bottom > b.top))]; // prettier-ignore
      });
      check(!on[1], `no telephone lies on a button (${on[0]} in sight)`);
    }
    await picture("rings");
  }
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
