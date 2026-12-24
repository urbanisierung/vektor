// Plays the built game in headless Chromium: a town by mouse and keys, then one by fingers on an emulated phone, then a scenario
// from its opening over a question to its end. Fails on any console error.
//   pnpm --filter @vektor/wayleave-wasm build && pnpm --filter @vektor/wayleave build
//   pnpm --filter @vektor/wayleave play out/ [mouse|phone|story|city]
// Nothing is drawn, as software rendering cannot keep up; PICTURES=1 takes pictures and minutes more. How marks look on the
// ground: stills with `hold=`, see src/play/stage.ts. Needs Playwright, like packages/shell/shot.mjs.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { preview } from "vite-plus";
import { fingers, phonePage } from "../../../packages/shell/phone.mjs";

const out = resolve(process.env.INIT_CWD ?? ".", process.argv[2] ?? "play");
const only = process.argv[3];
const pictures = process.env.PICTURES === "1";
mkdirSync(out, { recursive: true });
const { chromium } = createRequire(import.meta.url)("playwright");
const server = await preview({
  root: fileURLToPath(new URL("..", import.meta.url)),
  preview: { port: 0 },
});
const url = `${server.resolvedUrls.local[0]}?probe&play&tier=low&scale=0.5&hour=14`;

/**
 * Runs before the page: while `window.drawing` is false, the passes that are paid by the pixel do nothing. For pictures what is
 * made once and kept (sky, paint of the ground, shade) goes on, or they would lack it.
 */
function muteGpu(all) {
  window.drawing = !all;
  const muted =
    /prepass|opaque|transparent|glass|water|fog|bloom|taa|reflections|occlusion|hiz|clouds$|grade|meter|overlay|crowd$/;
  const quiet = new WeakSet();
  for (const name of ["beginRenderPass", "beginComputePass"]) {
    const real = GPUCommandEncoder.prototype[name];
    GPUCommandEncoder.prototype[name] = function (desc) {
      const pass = real.call(this, desc);
      if (!window.drawing && (all || !desc?.label || muted.test(desc.label))) quiet.add(pass);
      return pass;
    };
  }
  for (const [type, methods] of [
    [GPURenderPassEncoder, ["draw", "drawIndexed", "drawIndirect", "drawIndexedIndirect"]],
    [GPUComputePassEncoder, ["dispatchWorkgroups", "dispatchWorkgroupsIndirect"]],
  ]) {
    for (const name of methods) {
      const real = type.prototype[name];
      type.prototype[name] = function (...args) {
        if (!quiet.has(this)) real.apply(this, args);
      };
    }
  }
}

const browser = await chromium.launch({
  // This exact set: see packages/shell/shot.mjs.
  args: [
    "--enable-unsafe-webgpu",
    "--enable-features=Vulkan",
    "--use-vulkan=swiftshader",
    "--use-angle=swiftshader",
  ],
});
const errors = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what} (${Math.round(performance.now() / 1000)} s)`);
  if (!ok) errors.push(what);
};

async function open(page, muted = !pictures, at = url) {
  page.setDefaultTimeout(120_000);
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.addInitScript(muteGpu, muted);
  await page.goto(at);
  await page.waitForFunction(() => window.probe || document.querySelector("#fatal:not([hidden])"));
  await page.locator("#hud button").first().waitFor();
  await page.evaluate(() => (window.drawing = false));
  /** Lets some frames pass. */
  const rest = (frames = 3) =>
    page.evaluate(
      (n) =>
        new Promise((done) => {
          const next = () => (n-- > 0 ? requestAnimationFrame(next) : done());
          next();
        }),
      frames,
    );
  return {
    rest,
    async picture(name) {
      if (!pictures) return;
      await page.evaluate(() => (window.drawing = true));
      // Until the eye has got used to the light.
      await rest(8);
      await page.screenshot({ path: join(out, `${name}.png`), timeout: 600_000 });
      await page.evaluate(() => (window.drawing = false));
    },
    look: (x, z, distance) =>
      page.evaluate(
        async ([px, pz, far]) => {
          const { camera } = window.probe;
          camera.fly(px, pz, far, 0.3);
          while (camera.flying) await new Promise(requestAnimationFrame);
          for (let i = 0; i < 20; i++) await new Promise(requestAnimationFrame);
        },
        [x, z, distance],
      ),
    /** CSS pixels of a place on the ground. */
    at: (x, z) =>
      page.evaluate(
        ([px, pz]) => {
          const { camera, city } = window.probe;
          const spot = { u: 0, v: 0 };
          camera.project(px, city.height(px, pz), pz, spot);
          return [spot.u * innerWidth, spot.v * innerHeight];
        },
        [x, z],
      ),
    seen: () =>
      page.evaluate(() => {
        const { city, hands, camera, engine } = window.probe;
        const plots = city.plots().words;
        let zoned = 0;
        for (let o = 2; o < plots.length; o += 4) if (plots[o] & 0xff) zoned++;
        const { target } = engine.camera;
        return {
          roads: city.roads().words.length / 10,
          zoned,
          people: city.stats[3],
          money: city.stats[0],
          tool: hands.tool.do,
          fault: hands.fault,
          shown: hands.shown,
          selection: hands.selection,
          distance: camera.distance,
          yaw: camera.yaw,
          target: [target[0], target[2]],
        };
      }),
    grow: (days) =>
      page.evaluate((n) => {
        const { city } = window.probe;
        for (let i = 0; i < n * 60; i++) city.step();
      }, days),
  };
}

async function byMouse() {
  const page = await browser.newPage({ viewport: { width: 1120, height: 630 } });
  const game = await open(page);
  const { mouse, keyboard } = page;
  const move = async (x, z, steps = 4) => {
    await mouse.move(...(await game.at(x, z)), { steps });
    await game.rest();
  };
  const drag = async (a, b, steps = 6) => {
    await move(...a);
    await mouse.down();
    await game.rest();
    await move(...b, steps);
    await mouse.up();
    await game.rest();
  };
  await game.look(-1280, -200, 620);
  const first = await game.seen();
  await keyboard.press("Digit2");
  await drag([-1500, -200], [-1050, -200]);
  let now = await game.seen();
  check(now.roads > first.roads && now.money < first.money, "an avenue by dragging");
  await move(-1050, -330);
  check(
    await page
      .locator("#tag")
      .innerText()
      .then((t) => /coins/.test(t)),
    "the next road shows its cost",
  );
  await game.picture("mouse-road");
  await mouse.click(...(await game.at(-1050, -330)), { button: "right" });
  await game.rest();
  now = await game.seen();
  check(now.tool === "road", "a right click ends the chain, the tool stays");
  await keyboard.press("Digit1");
  for (const x of [-1400, -1300, -1200]) {
    await drag([x, -200], [x, -330]);
    await keyboard.press("Escape");
  }
  const streets = await game.seen();
  check(streets.roads > now.roads + 3, `streets across: ${streets.roads} roads`);
  const row = (name) => page.locator(".options").getByRole("button", { name, exact: true });
  await row("Grid").click();
  await drag([-1050, -200], [-850, -390]);
  now = await game.seen();
  check(now.roads > streets.roads + 6, `a grid in one stroke: ${now.roads} roads`);
  await keyboard.press("Control+z");
  await game.rest();
  now = await game.seen();
  check(now.roads === streets.roads, "Ctrl+Z takes all of it back");
  await row("Straight").click();
  await page.locator(".tools").getByRole("button", { name: "Change" }).click();
  await row("Trees").click();
  await drag([-1300, -240], [-1300, -300]);
  const kinds = await page.evaluate(() => {
    const { words } = window.probe.city.roads();
    return Array.from({ length: words.length / 10 }, (_, i) => words[i * 10 + 1] & 0xff);
  });
  check(kinds.includes(4), "a street gets its trees");

  await keyboard.press("Digit3");
  await drag([-1450, -260], [-1110, -260], 12);
  now = await game.seen();
  check(now.zoned > 60, `${now.zoned} plots for houses`);
  check(now.fault === 0, "no complaint where all is painted");
  await game.picture("mouse-zone");
  await keyboard.press("Digit7");
  await drag([-1450, -160], [-1350, -160]);
  await keyboard.press("Digit5");
  await drag([-1250, -170], [-1100, -170]);
  await keyboard.press("Digit8");
  await move(-1250, -290);
  await game.picture("mouse-place");
  await keyboard.press("Escape");
  now = await game.seen();
  check(now.tool === "look", "Escape puts the tool down");

  await game.grow(60);
  await game.rest(20);
  now = await game.seen();
  check(now.people > 0, `${now.people} people after 60 days`);
  const house = await page.evaluate(() => {
    const { city } = window.probe;
    for (let c = 0; c < 1024; c++) {
      const { words, floats } = city.buildings(c);
      if (words.length) return [floats[1], floats[3]];
    }
    return null;
  });
  await mouse.click(...(await game.at(...house)));
  await game.rest(6);
  now = await game.seen();
  check(now.selection?.kind === "building", `a click asks: ${JSON.stringify(now.selection)}`);
  await page.locator(".card").waitFor({ timeout: 5000 });
  check(true, "and its card opens");
  await game.picture("mouse-town");

  const before = await game.seen();
  await mouse.move(700, 300);
  await mouse.wheel(0, -600);
  await game.rest(40);
  now = await game.seen();
  check(now.distance < before.distance * 0.7, "the wheel comes nearer");
  await mouse.down({ button: "right" });
  await mouse.move(500, 300, { steps: 5 });
  await mouse.up({ button: "right" });
  await game.rest(30);
  check(Math.abs((await game.seen()).yaw - now.yaw) > 0.3, "the right button turns");
  await keyboard.press("Digit9");
  await mouse.move(...(await game.at(...house)), { steps: 3 });
  await game.rest();
  await game.picture("mouse-remove");
  await keyboard.press("Escape");
  await page.evaluate(() => (window.probe.hands.view = 13));
  await game.rest(5);
  check((await game.seen()).shown === 13, "the view of traffic");
  await game.picture("mouse-traffic");
  await page.evaluate(() => (window.probe.hands.view = -1));

  // A car of our own: the real ones come and go.
  await game.look(-1300, -200, 300);
  const real = await page.evaluate(() => {
    const { hands } = window.probe;
    const cars = hands.cars().length;
    window.car = { key: 7, x: -1300, z: -200, long: 4 };
    hands.cars = () => [window.car];
    return cars;
  });
  await mouse.click(...(await game.at(-1300, -200)));
  await page.evaluate(() => (window.car.x += 90));
  await game.rest(40);
  now = await game.seen();
  check(
    now.selection?.kind === "vehicle" && Math.abs(now.target[0] + 1210) < 25,
    `a car is chosen and followed (${real} real ones about)`,
  );
  await page.evaluate(() => (window.probe.hands.cars = () => []));
  await game.rest(3);
  check((await game.seen()).selection === null, "and let go when it is gone");

  // Without mouse or fingers: the tool works at the middle of the picture.
  await game.look(-700, -200, 500);
  await mouse.move(5, 5);
  await page.evaluate(() => document.activeElement?.blur());
  const quiet = await game.seen();
  await keyboard.press("Digit1");
  await keyboard.press("Enter");
  await keyboard.down("ArrowRight");
  await page.waitForFunction((x) => window.probe.engine.camera.target[0] > x + 60, quiet.target[0]);
  await keyboard.up("ArrowRight");
  await game.rest(20);
  await keyboard.press("Enter");
  await game.rest();
  check((await game.seen()).roads > quiet.roads, "a road by keys alone");
  await page.close();
}

async function byFingers() {
  const page = await phonePage(browser, { phone: "iphone-18-pro" });
  const game = await open(page);
  const touch = await fingers(page);
  const stroke = async (a, b, above = 56) => {
    const [ax, ay] = await game.at(...a);
    const [bx, by] = await game.at(...b);
    await touch.down(1, ax, ay + above);
    for (let i = 1; i <= 8; i++) {
      await touch.move(1, ax + ((bx - ax) * i) / 8, ay + above + ((by - ay) * i) / 8);
      await game.rest(1);
    }
    await touch.up(1);
    await game.rest();
  };
  const tap = async (x, y) => {
    await touch.down(1, x, y);
    await touch.up(1);
    await game.rest();
  };
  const hold = (tool) => page.evaluate((t) => (window.probe.hands.tool = t), tool);
  await game.look(-1300, -200, 480);
  const first = await game.seen();
  await hold({ do: "road", kind: 1 });
  await stroke([-1440, -200], [-1160, -200]);
  check((await game.seen()).roads === first.roads, "a finger's road waits");
  await game.picture("phone-road");
  await hold({ do: "place", item: 2 });
  await game.rest();
  const share = await page.evaluate(
    () => document.querySelector("#hud .options").offsetHeight / innerHeight,
  );
  check(share < 0.4, `the shelf leaves room for the city: ${Math.round(share * 100)} %`);
  await game.picture("phone-shelf");
  await hold({ do: "road", kind: 1 });
  await stroke([-1440, -200], [-1160, -200]);
  await page.getByRole("button", { name: "Build" }).tap();
  await game.rest();
  let now = await game.seen();
  check(now.roads > first.roads, "the tick builds it");
  await hold({ do: "zone", zone: 1 });
  await stroke([-1400, -160], [-1200, -160]);
  now = await game.seen();
  check(now.zoned > 40, `${now.zoned} plots painted by finger`);
  await game.picture("phone-zone");

  const before = await game.seen();
  const [w, h] = await page.evaluate(() => [innerWidth, innerHeight]);
  await touch.down(1, w * 0.4, h * 0.5);
  await touch.down(2, w * 0.6, h * 0.5);
  for (let i = 1; i <= 8; i++) {
    await touch.move(1, w * (0.4 - 0.015 * i), h * (0.5 - 0.02 * i));
    await touch.move(2, w * (0.6 + 0.015 * i), h * (0.5 + 0.02 * i));
    await game.rest(1);
  }
  await touch.up(1);
  await touch.up(2);
  await game.rest(20);
  now = await game.seen();
  check(now.distance < before.distance * 0.8, "two fingers zoom");
  check(Math.abs(now.yaw - before.yaw) > 0.1, "and turn at once");
  check(now.zoned === before.zoned, "without touching the city");
  const plenty = now.zoned;
  await touch.down(1, w * 0.4, h * 0.5);
  await touch.down(2, w * 0.6, h * 0.5);
  await touch.up(1);
  await touch.up(2);
  await game.rest();
  now = await game.seen();
  check(now.zoned < plenty, `a tap of two fingers takes back: ${now.zoned} plots`);
  await hold({ do: "look" });
  const still = await game.seen();
  await touch.down(1, w * 0.5, h * 0.5);
  for (let i = 1; i <= 6; i++) await touch.move(1, w * (0.5 + 0.03 * i), h * 0.5);
  await touch.up(1);
  await game.rest(20);
  now = await game.seen();
  check(
    Math.hypot(now.target[0] - still.target[0], now.target[1] - still.target[1]) > 10,
    "one finger drags the land",
  );
  await hold({ do: "zone", zone: 2 });
  await game.look(-1300, -200, 480);
  const [x, y] = await game.at(-1300, -200);
  await touch.down(1, x, y);
  await page.waitForTimeout(700);
  await touch.up(1);
  await game.rest();
  now = await game.seen();
  check(now.selection?.kind === "road", `a finger that rests asks: ${now.selection?.kind}`);
  await tap(w * 0.5, h * 0.5);
  await game.picture("phone-asked");
  await page.context().close();
}

/** Rush Hour, by somebody who only watches: the opening, news, a question, the end. */
async function byWatching() {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const game = await open(page, true, url.replace("&play", ""));
  await page.getByRole("button", { name: "Scenarios" }).click();
  await page.getByText("Rush Hour").first().click();
  // Another map: the page loads anew.
  await page.waitForFunction(() => window.probe?.city.stats[3] > 5000);
  await page.waitForTimeout(3000);
  await game.picture("story-opening");
  // The clock runs only while `pass` says so.
  const pass = async (days) => {
    await page.evaluate(() => window.probe.city.act({ do: "speed", speed: 1 }));
    await game.grow(days);
    await page.evaluate(() => window.probe.city.act({ do: "speed", speed: 0 }));
  };
  await page.locator(".sheet .go").click();
  await pass(5);
  await game.rest(30);
  await game.picture("story-news");
  await pass(277);
  await game.rest(30);
  const question = page.getByRole("dialog", { name: "Question" });
  while (!(await question.isVisible())) {
    await page.locator('section[aria-label="What happened"] button').last().click();
    await game.rest();
  }
  await game.picture("story-question");
  const money = (await game.seen()).money;
  await question.locator(".answer").first().click();
  await game.rest(10);
  check(!(await question.isVisible()), "an answer closes the question");
  check(money - (await game.seen()).money === 6000, "and is paid");
  await pass(800);
  await game.rest(30);
  const end = page.getByRole("dialog", { name: "Chapter one" });
  check(await end.isVisible(), "the last day brings the end");
  await game.picture("story-end");
  await end.getByRole("button", { name: "Play on" }).click();
  await game.rest(10);
  check(!(await end.isVisible()), "after which the city can be played on");
  await page.close();
}

/** The City panel: every page of it, and a line of buses changed and removed. */
async function books(page) {
  const { rest, picture } = await open(page);
  await page.evaluate(() => {
    const { city } = window.probe;
    const road = (kind, a, b) =>
      city.act({
        do: "road",
        kind,
        curve: [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b],
      });
    const [a, b] = [
      [-1500, -200],
      [-900, -200],
    ];
    const faults = [
      road(0, a, b),
      city.act({
        do: "line",
        kind: 0,
        vehicles: 3,
        fare: 2,
        stops: [
          [-1450, -200],
          [-950, -200],
        ],
      }),
    ];
    for (let i = 0; i < 60 * 65; i++) city.step();
    window.faults = faults;
  });
  check((await page.evaluate(() => window.faults.join())) === "0,0", "a road with a line of buses");
  await rest();
  const press = (name) => page.getByRole("button", { name, exact: true }).click();
  await press("City");
  for (const tab of ["Services", "Policies", "History", "Money"]) {
    await press(tab);
    await rest();
    await picture(`city-${tab.toLowerCase()}`);
  }
  check(
    (await page.getByText("Loans", { exact: true }).count()) === 1,
    "all pages of the City panel open",
  );
  await press("Lines");
  const buses = () => page.evaluate(() => (window.probe.city.lines().words[1] ?? 0) >> 8);
  await press("One vehicle more on Bus 1");
  check((await buses()) === 4, "a bus more on the line");
  await picture("city-lines");
  await press("Remove Bus 1");
  check(
    (await page.evaluate(() => window.probe.city.lines().words.length)) === 0,
    "the line is gone",
  );
}

try {
  if (!only || only === "mouse") await byMouse();
  if (!only || only === "phone") await byFingers();
  if (!only || only === "story") await byWatching();
  if (!only || only === "city")
    await books(await browser.newPage({ viewport: { width: 1120, height: 630 } }));
} catch (error) {
  errors.push(String(error));
} finally {
  await browser.close();
  await server.close();
}
if (errors.length > 0) {
  console.error([...new Set(errors)].slice(0, 10).join("\n"));
  process.exit(1);
}
