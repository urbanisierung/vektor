// A whole visit in a headless browser, by keys: every room, a closer look, the guide, a detail, the hours, the torch.
//   pnpm --filter @vektor/gallery build && pnpm --filter @vektor/gallery play
// Nothing is drawn: software rendering is too slow to walk by. About a minute.
import { preview } from "vite-plus";
import { launch, mute } from "./browser.mjs";
import { WAY } from "./way.mjs";

/** `LIFT=1`: starts in the lift, for the places only; `LIFT=45`: only for floors 4 and 5. */
const only = process.env.LIFT ?? "";
const server = await preview({ root: process.cwd(), preview: { port: 0 } });
const browser = await launch();
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failures.push(what);
};
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.setDefaultTimeout(60_000);
  page.on("pageerror", (e) => failures.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") failures.push(m.text());
    if (m.type() === "warning") console.log(`     ${m.text().slice(0, 200)}`);
  });
  await page.addInitScript(mute);
  await page.goto(
    `${server.resolvedUrls.local[0]}?tier=low&tex=64&tour${only ? "&place=desk" : ""}`,
  );
  await page.locator(".menu .enter:enabled").waitFor();
  await page.keyboard.press("Enter");
  await page.locator(".menu[inert]").waitFor({ state: "attached" });
  // The first frames compile what the menu did not need.
  await page.evaluate(
    () =>
      new Promise((done) => {
        let left = 20;
        const next = () => (left-- > 0 ? requestAnimationFrame(next) : done());
        next();
      }),
  );

  /** Walks there, turning as one does with the mouse. Gives up when no closer after ten seconds: with slow frames the lift's doors are slow, too. */
  const walk = async (x, z) => {
    await page.keyboard.down("KeyW");
    const arrived = await page.evaluate(
      ([tx, tz]) =>
        new Promise((done) => {
          let best = Infinity;
          let since = performance.now();
          // Let go in here: from outside it arrives late while pictures load, and one walks on.
          const stop = (result) => {
            dispatchEvent(new KeyboardEvent("keyup", { code: "KeyW", bubbles: true }));
            done(result);
          };
          const step = () => {
            const [px, , pz] = window.tour.floats;
            const d = Math.hypot(tx - px, tz - pz);
            window.tour.look.yaw = Math.atan2(px - tx, pz - tz);
            window.tour.look.pitch = 0;
            if (d < 0.5) return stop(true);
            if (d < best - 0.05) [best, since] = [d, performance.now()];
            if (performance.now() - since > 10_000) return stop([px, pz]);
            setTimeout(step, 16);
          };
          step();
        }),
      [x, z],
    );
    await page.keyboard.up("KeyW");
    if (arrived !== true) check(false, `to ${x}, ${z}: stuck at ${arrived}`);
  };
  const shown = (part, words) =>
    page
      .waitForFunction(
        ([p, w]) => document.querySelector(p)?.textContent.includes(w),
        [part, words],
        {
          timeout: 8000,
          polling: 50,
        },
      )
      .then(() => true)
      .catch(() => false);
  const rooms = async () => {
    for (const [room, points] of WAY) {
      for (const [x, z] of points) await walk(x, z);
      const there = await shown(".room", room);
      const at = await page.evaluate(() => Array.from(window.tour.floats.slice(0, 3), Math.round));
      check(there, `walks into ${room}, stands at ${at}`);
    }

    const fps = await page.evaluate(
      () =>
        new Promise((done) => {
          const from = performance.now();
          let n = 0;
          const next = () => {
            n++;
            if (performance.now() - from > 2000) done(n / 2);
            else requestAnimationFrame(next);
          };
          next();
        }),
    );
    console.log(`     ${fps} frames a second without drawing`);

    // Up to a painting with a detail in it.
    const face = (id, metres) =>
      page.evaluate(
        ([wanted, out]) => {
          const stop = window.tour.stops.find((s) => s.work.id === wanted);
          const [nx, nz] = [Math.sin(stop.yaw), Math.cos(stop.yaw)];
          return [stop.at[0] + nx * out, stop.at[2] + nz * out, stop.yaw, stop.work.title];
        },
        [id, metres],
      );
    for (const [x, z] of [
      [13, -9],
      [11, -6],
      [7, -6],
    ])
      await walk(x, z);
    const [x, z, yaw, title] = await face("mancat", 2);
    await walk(x, z);
    await page.evaluate((y) => (window.tour.look.yaw = y), yaw);
    check(await shown(".caption", title), `stands before "${title}"`);
    await page.keyboard.press("KeyE");
    check(await shown(".label", title), "E shows its label");
    await page.keyboard.press("KeyG");
    check(
      await page.evaluate(
        () =>
          new Promise((d) =>
            setTimeout(() => d(!document.querySelector(".words").classList.contains("away")), 600),
          ),
      ),
      "G: the guide has something to say",
    );
    // To the cat in charge, as the mouse would.
    await page.waitForTimeout(1500);
    await page.evaluate(() => {
      const { closer } = window.tour;
      closer.zoom(20);
    });
    await page.keyboard.press("KeyE");
    await page.keyboard.press("KeyH");
    check(await page.locator(".hunt:not(.away)").isVisible(), "H lists the details");
    await page.keyboard.press("KeyH");
    for (const hour of ["evening", "night", "day"]) {
      await page.keyboard.press("KeyN");
      await page.waitForTimeout(200);
      check(
        (await page.evaluate(() => window.tour.world.gallery.hours.hour)) === hour,
        `N: ${hour}`,
      );
    }
    await page.keyboard.press("KeyF");
  };
  if (!only) await rooms();

  // By lift to each of the other places, up to the work that is nearest there, and home.
  for (const [px, pz] of [
    [7, -6],
    [0, -5],
    [0, 2],
    [-4, 5],
    [-7.6, 4.6],
    [-10.4, 4.6],
  ])
    if (!only) await walk(px, pz);
  for (const [floor, name] of [
    [1, "The Reef"],
    [2, "The Ring"],
    [3, "Lantern Lake"],
    [4, "The Quarry"],
    [5, "The Collector's Desk"],
    [0, "After Hours"],
  ]) {
    if (only && floor > 0 && only !== "1" && !only.includes(floor)) continue;
    await page.keyboard.press(`Digit${floor}`);
    const there = await page
      .waitForFunction(
        (w) => document.querySelector(".lift:not(.away) .here")?.textContent.includes(w),
        name,
        { timeout: 90_000, polling: 100 },
      )
      .then(() => true)
      .catch(() => false);
    check(there, `${floor}: the lift goes to ${name}`);
    if (!there || floor === 0) continue;
    const spot = (out) =>
      page.evaluate((o) => {
        const { spot: s } = window.tour.world.lift;
        return [s.at[0] + Math.sin(s.yaw) * o, s.at[2] + Math.cos(s.yaw) * o];
      }, out);
    await walk(...(await spot(1.6)));
    const [tx, tz, label, which] = await page.evaluate(() => {
      const [px, , pz] = window.tour.floats;
      const [best] = window.tour.stops.toSorted(
        (a, b) => Math.hypot(a.at[0] - px, a.at[2] - pz) - Math.hypot(b.at[0] - px, b.at[2] - pz),
      );
      const reach = best.half[0] + 2;
      const d = Math.hypot(best.at[0] - px, best.at[2] - pz);
      const k = Math.max(0, d - reach) / d;
      return [
        px + (best.at[0] - px) * k,
        pz + (best.at[2] - pz) * k,
        best.work.title,
        window.tour.stops.indexOf(best),
      ];
    });
    console.log(`     nearest: ${label}`);
    await walk(tx, tz);
    // By its number: the walls of the Quarry share one title.
    await page.evaluate((i) => {
      const [px, , pz] = window.tour.floats;
      const s = window.tour.stops[i];
      window.tour.look.yaw = Math.atan2(px - s.at[0], pz - s.at[2]);
    }, which);
    // A few frames until the museum has noticed what one looks at now.
    await page.waitForTimeout(500);
    await page.keyboard.press("KeyE");
    // In the Quarry it may have become another one on the way.
    const seen = await page
      .waitForFunction(() => window.tour.closer.stop?.work.title, null, { timeout: 10_000 })
      .then((title) => title.jsonValue())
      .catch(() => undefined);
    check(seen && (await shown(".label", seen)), `${name}: a closer look at "${seen}"`);
    await page.keyboard.press("KeyE");
    await page.waitForTimeout(1300);
    await walk(...(await spot(1.6)));
    await walk(...(await spot(-1.3)));
  }
  await page.keyboard.press("Escape");
  await page.keyboard.press("KeyP");
} catch (e) {
  failures.push(String(e));
} finally {
  await browser.close();
  await server.close();
}
if (failures.length > 0) {
  console.error(failures.slice(0, 12).join("\n"));
  process.exit(1);
}
console.log("a whole visit");
