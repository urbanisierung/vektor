// Plays in a headless browser by real keys: title, settings, the town, a walk, a borrowed car, a telephone, the whole first job, the map,
// the shop, a break, a reload, the errand of the day. Then the computer player goes through the whole story in the page, by the
// telephones and with every page that comes up.
//   pnpm --filter @vektor/hueandcry build && pnpm --filter @vektor/hueandcry play [out/]
// Drawn are only its pictures, and those only with a folder to put them in. `ONLY=title,call` takes some of them, `SHORT=1` leaves the
// story out; `FROM=9 TO=17` plays only that part of the story and nothing before it, some minutes each; `TIER=medium` draws them better.
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { preview } from "vite-plus";
import { launch, mute } from "./browser.mjs";

const out = process.argv[2] && resolve(process.env.INIT_CWD ?? ".", process.argv[2]);
if (out) mkdirSync(out, { recursive: true });
const [width, height] = (process.env.SIZE ?? "960x540").split("x").map(Number);
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failures.push(what);
};
const server = await preview({ root: process.cwd(), preview: { port: 0 } });
const browser = await launch();
try {
  const context = await browser.newContext({
    viewport: { width, height },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const base = server.resolvedUrls.local[0];
  const query = `?tour&tier=${process.env.TIER ?? "low"}&texels=${process.env.TEXELS ?? 64}`;
  const load = async () => {
    const page = await context.newPage();
    page.setDefaultTimeout(60_000);
    page.on("pageerror", (e) => failures.push(String(e)));
    page.on("console", (m) => m.type() === "error" && failures.push(m.text()));
    await page.addInitScript(mute);
    await page.goto(base + query);
    await page.waitForFunction(() => window.tour, null, { polling: 100, timeout: 180_000 });
    await page.waitForFunction(() => !document.querySelector(":is(#start, #loading):not([hidden])"), null, { polling: 100, timeout: 180_000 }); // prettier-ignore
    return page;
  };
  let page = await load();
  let shots = 0;
  // Where the part of the story begins: with a save in which all before it is done.
  const [from, to] = [Number(process.env.FROM ?? 0), Number(process.env.TO ?? 25)];
  const picture = async (name) => {
    if (!out || (process.env.ONLY && !process.env.ONLY.split(",").includes(name))) return;
    await page.evaluate(async () => {
      const { session } = window.tour;
      const was = session.hold;
      session.hold = true;
      window.drawing = true;
      // The sky was painted while nothing was drawn: a hair of change, and it is painted again.
      const { environment } = window.tour.engine;
      environment.sky *= 1.002;
      environment.sun.direction[1] += 0.002;
      for (let k = 0; k < 6; k++) await new Promise(requestAnimationFrame);
      window.drawing = false;
      session.hold = was;
    });
    await page.screenshot({
      path: `${out}/${String(++shots).padStart(2, "0")}-${name}.png`,
      timeout: 240_000,
    });
  };
  const world = (code) =>
    page.evaluate((c) => new Function("w", `return ${c}`)(window.tour.sim.world), code);
  const until = (code, timeout = 60_000) =>
    page.waitForFunction((c) => new Function("w", `return ${c}`)(window.tour.sim.world), code, { polling: 50, timeout }); // prettier-ignore
  const button = (name) => page.getByRole("button", { name, exact: true });
  const paused = () => page.evaluate(() => window.tour.session.paused);
  /** The computer's head, a person's keys: what it wants is pressed down and let go. `wish` leads it where no job does. */
  const keys = (wish, stop, timeout = 240_000) =>
    page
      .evaluate(
        ([wish_, stop_]) => {
          const { Bot, sim, session } = window.tour;
          const bot = new Bot();
          const goal = wish_ && new Function("w", `return ${wish_}`);
          const end = new Function("w", `return ${stop_}`);
          const held = new Set();
          const hold = (code, on) => {
            if (on === held.has(code)) return;
            if (on) held.add(code);
            else held.delete(code);
            dispatchEvent(new KeyboardEvent(on ? "keydown" : "keyup", { code, key: code }));
          };
          let [wheel, pedal] = [0, 0];
          window.keysDone = false;
          let last = -1;
          const turn = () => {
            const w = sim.world;
            const done = end(w);
            if (done || session.paused) {
              for (const code of held) hold(code, false);
              if (done) {
                window.keysDone = true;
                return;
              }
            } else if (w.tick !== last) {
              last = w.tick;
              const i = bot.step(w, goal ? goal(w) : null);
              if (w.me.car) {
                // A key is down or not: half a turn is every other frame.
                wheel = Math.max(-1, Math.min(1, wheel + i.turn));
                pedal = Math.max(-1, Math.min(1, pedal + i.gas));
                hold("KeyA", wheel < -0.5);
                hold("KeyD", wheel > 0.5);
                hold("KeyW", pedal > 0.5);
                hold("KeyS", pedal < -0.5);
                if (Math.abs(wheel) > 0.5) wheel -= Math.sign(wheel);
                if (Math.abs(pedal) > 0.5) pedal -= Math.sign(pedal);
              } else {
                hold("KeyA", i.x < -0.38);
                hold("KeyD", i.x > 0.38);
                hold("KeyW", i.z < -0.38);
                hold("KeyS", i.z > 0.38);
              }
              hold("Space", i.hand);
              hold("ShiftLeft", i.run);
              hold("KeyE", i.use);
              hold("KeyF", i.spray);
              hold("KeyQ", i.next);
            }
            requestAnimationFrame(turn);
          };
          requestAnimationFrame(turn);
        },
        [wish, stop],
      )
      .then(() => page.waitForFunction(() => window.keysDone, null, { polling: 100, timeout }));

  if (from > 0) {
    const done = await page.evaluate((k) => window.tour.JOBS.slice(0, k).map((j) => j.id), from);
    await page.close();
    const save = { v: 1, jobs: Object.fromEntries(done.map((id) => [id, 1])), city: { money: 900, thumb: done.includes("tide") } }; // prettier-ignore
    await context.addInitScript((text) => localStorage.setItem("hueandcry", text), JSON.stringify(save)); // prettier-ignore
    page = await load();
    await page.getByText(`${from} of 25 jobs`).waitFor();
  } else {
    await picture("title");
    await button("Settings").click();
    await page.getByText("Steer by pointing").waitFor();
    await picture("settings");
    await button("Done").click();
    await button("Play").click();
    await until("w.open");
    check(await world("w.rings().length === 3"), "three telephones ring");
    const z = await world("w.me.z");
    await page.keyboard.down("KeyS");
    await until(`Math.abs(w.me.z - ${z}) > 1.5`);
    await page.keyboard.up("KeyS");
    check(true, "S walks");
    await until("w.vehicles.length > 10");
    await picture("street");

    // To the telephone of the first job.
    await keys("{ how: 'foot', x: w.city.place(w.rings()[0].phone).doorX, z: w.city.place(w.rings()[0].phone).doorZ, r: 1.6, car: null, colour: -1 }", "w.ringsHere() === w.rings()[0]"); // prettier-ignore
    await page.keyboard.press("KeyE", { delay: 60 });
    await button("I'm on my way").waitFor();
    check(await paused(), "E answers the telephone, and the town waits meanwhile");
    await picture("call");
    await button("I'm on my way").click();
    await until("w.run !== null");
    let picked = 0;
    for (let tries = 0; tries < 8; tries++) {
      await keys(null, "!w.run || w.run.state !== 'on'").catch(() => {});
      if (!picked++) await picture("job");
      await page.waitForFunction(() => window.tour.menu.open, null, { polling: 50 });
      if (await button("Into town").isVisible()) break;
      await button("Once more").click();
      await until("w.run?.state === 'on'");
    }
    check(await page.evaluate(() => window.tour.kept.jobs.errand >= 1), `by keys alone the first job is done, attempt ${picked}`); // prettier-ignore
    await picture("won");
    await button("Into town").click();

    // A car that is not mine, a colour that was not its own.
    await page.evaluate(() => {
      const { world: w } = window.tour.sim;
      const { me } = w;
      // To the kerb before the studio, where nothing stands about.
      const p = w.city.place("studio");
      w.put(p.doorX, p.doorZ, 0);
      const v = w.vehicles.find((o) => !o.kept && o.kind === 2) ?? w.vehicles.find((o) => !o.kept && o.driver === 0); // prettier-ignore
      for (const o of w.vehicles) if (o !== v && !o.kept && Math.hypot(o.x - me.x, o.z - me.z) < 9) o.gone = true; // prettier-ignore
      Object.assign(v, { x: me.x + 2.2, z: me.z, px: me.x + 2.2, pz: me.z, vx: 0, vz: 0, driver: 0, way: null }); // prettier-ignore
    });
    await until("w.nearest() !== null");
    await page.keyboard.press("KeyE", { delay: 60 });
    await until("w.me.car !== null");
    check(true, "E borrows a car");
    await page.keyboard.press("KeyQ", { delay: 60 });
    await page.keyboard.down("KeyF");
    await until("w.me.car.over >= 0");
    await page.keyboard.up("KeyF");
    check(
      await world("w.me.car.over === w.me.brush"),
      "F paints it in the colour that Q has chosen",
    );
    await page.keyboard.down("KeyR");
    await page.keyboard.up("KeyR");
    await page.waitForFunction(() => window.tour.kept.station === 1);
    check(true, "R turns the radio");
    await page.keyboard.press("KeyM");
    await page.getByRole("heading", { name: /Palmouth/ }).waitFor();
    await picture("map");
    await page.locator(".pin.wash").first().click();
    await page.getByText(/^Marked:/).waitFor();
    check(true, "a place on the map can be marked");
    await page.keyboard.press("KeyM");
    await page.waitForFunction(() => !window.tour.session.paused);
    await page.waitForFunction(() => /wash/i.test(window.tour.hud.aim?.what ?? ""));
    check(true, "and the arrow goes there");
    await page.evaluate(() => (window.tour.sim.world.money = 500));
    await page.keyboard.press("Escape");
    await button("Go on").waitFor();
    const tick = await world("w.tick");
    await page.waitForTimeout(300);
    check((await world("w.tick")) === tick, "in a break the town waits");
    await picture("pause");
    await button("Things that help").click();
    await button("120 florins").click();
    check(await world("w.owned.friend && w.money === 380"), "money buys a thing that helps");
    await picture("shop");
    await button("Done").click();
    await button("Scrapbook").click();
    await picture("scrapbook");
    await button("Done").click();
    await page.close();

    page = await load();
    await page.getByText("1 of 25 jobs").waitFor();
    check(await page.evaluate(() => window.tour.town.owned.friend && window.tour.town.money === 380 && window.tour.kept.station === 1), "after a reload all of it is there"); // prettier-ignore
  }

  if (!process.env.SHORT) {
    // The whole story, by the telephones. Pages are read by a person's clicks, the way between by the computer's hands.
    await button("Go on").click();
    await page.evaluate(() => {
      const { Bot, sim } = window.tour;
      let bot = new Bot();
      let run = null;
      let k = 0;
      sim.driver = (w) => {
        k++;
        if (w.run !== run) [run, bot] = [w.run, new Bot()];
        if (w.run) return bot.step(w);
        if (w.ringsHere()) return { ...sim.input, use: k % 20 < 3 };
        const p = w.rings()[0] && w.city.place(w.rings()[0].phone);
        return p ? bot.step(w, { how: "foot", x: p.doorX, z: p.doorZ, r: 1.6, car: null, colour: -1 }) : sim.input; // prettier-ignore
      };
      const quick = () => {
        sim.timeScale = sim.driver ? 60 : 1;
        requestAnimationFrame(quick);
      };
      requestAnimationFrame(quick);
    });
    const begun = Date.now();
    let [fails, finale] = [0, false];
    const enough = () => page.evaluate((k) => k < 25 && Object.keys(window.tour.kept.jobs).length >= k, to); // prettier-ignore
    const lost = {};
    while (!finale && !(await enough()) && Date.now() - begun < 500_000) {
      if (await page.evaluate(() => window.tour.menu.open)) {
        for (const name of ["I'm on my way", "Once more", "Into town"]) {
          const won = await button("Into town").isVisible();
          if (name === "Once more" && won) continue;
          if (!(await button(name).isVisible())) continue;
          if (name === "Once more") {
            fails++;
            const id = await world("w.run.job.id");
            lost[id] = (lost[id] ?? 0) + 1;
            if (fails === 1) await picture("lost");
          }
          await button(name).click();
          break;
        }
        if (await button("Stay a while").isVisible()) finale = true;
      }
      await page.waitForTimeout(40);
    }
    const n = await page.evaluate(() => Object.keys(window.tour.kept.jobs).length);
    check(to < 25 ? n >= to : finale && n === 25, `the story in the page: from ${from} to ${n} of 25 jobs, ${fails} times once more, ${Math.round((Date.now() - begun) / 1000)} s`); // prettier-ignore
    if (fails) console.log(`     ${JSON.stringify(lost)}`);
    if (to < 25 ? n < to : !finale)
      console.log(`     ${await world("JSON.stringify({ job: w.run?.job.id, step: w.run?.at?.text, goal: w.run?.goal?.how, state: w.run?.state, tick: w.tick, me: [w.me.x, w.me.z], car: w.me.car?.kind, heat: w.heat, rings: w.rings().map((j) => j.phone), thumb: w.thumb, ferry: w.aboard(), menu: window.tour.menu.open, paused: window.tour.session.paused, page: document.querySelector('.menu:not([hidden])')?.innerText.slice(0, 200) })")}`); // prettier-ignore
    await picture("finale");
    if (to < 25) throw null;
    await page.evaluate(() => (window.tour.sim.driver = null));
    if (finale) await button("Stay a while").click();
    await page.keyboard.press("Escape");
    await button("To the title").click();
  }

  // The same errand for everybody today.
  await button("Errand of the day").click();
  await button("I'm on my way").waitFor();
  await picture("day");
  await button("I'm on my way").click();
  await until("w.run?.job.id === 'day'");
  await page.evaluate(() => {
    const { Bot, sim } = window.tour;
    let bot = new Bot();
    let run = null;
    sim.driver = (w) => {
      if (w.run !== run) [run, bot] = [w.run, new Bot()];
      return w.run ? bot.step(w) : sim.input;
    };
    const quick = () => {
      sim.timeScale = 30;
      requestAnimationFrame(quick);
    };
    requestAnimationFrame(quick);
  });
  for (let tries = 0; tries < 12; tries++) {
    await page.waitForFunction(() => window.tour.menu.open, null, { polling: 50, timeout: 180_000 }); // prettier-ignore
    if (await button("Tell a friend").isVisible()) break;
    await button("Once more").click();
    await page.waitForFunction(() => !window.tour.menu.open);
  }
  await picture("day-won");
  await button("Tell a friend").click();
  await page.getByText("Copied.").waitFor();
  const told = await page.evaluate(() => navigator.clipboard.readText());
  check(told.startsWith("Hue and Cry, errand of"), "its result can be passed on");
  await button("Done").click();
  await page.getByText(/Your best today/).waitFor();
  check(true, "and the title knows it");
} catch (e) {
  // `null`: only a part was asked for, and it is over.
  if (e) failures.push(String(e.stack ?? e));
} finally {
  await browser.close();
  await server.close();
}
if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}
