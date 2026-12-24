// Plays the built game in headless Chromium: a town by mouse and keys, then one by fingers on an emulated phone, then every
// scenario from the menu over its questions to its ending. Fails on any console error.
//   pnpm --filter @vektor/wayleave-wasm build && pnpm --filter @vektor/wayleave build
//   pnpm --filter @vektor/wayleave play out/ [mouse|phone|story|city|soak|panels]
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

const SCENARIOS = [
  "First Street",
  "Rush Hour",
  "The Mill Closes",
  "High Water",
  "Last Lump",
  "The Visitors",
  "Yellow Air",
  "In the Red",
  "White Winter",
  "Thousand Windows",
];
/** Who only answers what is asked gets a medal here: the council of the bankrupt town does the rest. */
const WINNABLE = "In the Red";

/**
 * Every scenario from the menu to its ending, by somebody who reads, gives the first answer that can be paid and builds
 * nothing, at speed 3 and faster. `SIZE=667x375` plays it on a screen of that size, `TALES=2,8` only some of them.
 */
async function byWatching() {
  const [width, height] = (process.env.SIZE ?? "960x540").split("x").map(Number);
  const small = height < 500;
  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch: small,
    isMobile: small,
  });
  const tales = process.env.TALES?.split(",").map(Number) ?? SCENARIOS.map((_, i) => i + 1);
  for (const number of tales) await byWatchingOne(context, number, `${width}-${number}`);
  const page = await context.newPage();
  await open(page, true, url.replace("&play", ""));
  await page.getByRole("button", { name: "Scenarios" }).click();
  await page.screenshot({ path: join(out, `${width}-medals.png`) });
  if (tales.includes(SCENARIOS.indexOf(WINNABLE) + 1))
    check(
      /(Bronze|Silver|Gold) medal/.test(
        await page.locator(".tales button", { hasText: WINNABLE }).innerText(),
      ),
      "the list of scenarios keeps the medal",
    );
  await context.close();
}

async function byWatchingOne(context, number, tag) {
  const title = SCENARIOS[number - 1];
  const page = await context.newPage();
  const game = await open(page, true, url.replace("&play", ""));
  /** The display over a canvas that draws nothing: cheap, and enough to judge the words and where they stand. */
  const shot = async (name) => {
    await game.rest(3);
    await page.screenshot({ path: join(out, `${tag}-${name}.png`) });
  };
  await page.getByRole("button", { name: "Scenarios" }).click();
  if (number === 1) await shot("menu");
  await page.locator(".tales button", { hasText: title }).click();
  // Another map: the page loads anew.
  const opening = page.getByRole("dialog", { name: title });
  await opening.waitFor();
  await page.waitForFunction(() => window.probe);
  await page.evaluate(() => (window.drawing = false));
  await shot("opening");
  await opening.getByRole("button", { name: "Start" }).click();
  await shot("start");
  await page.getByRole("button", { name: "Goals" }).click();
  await shot("goals");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "3×" }).click();
  const question = page.getByRole("dialog", { name: "Question" });
  const events = page.locator('section[aria-label="What happened"]');
  const ending = page.locator("dialog[open]", { has: page.locator(".medal") });
  let [asked, told] = [0, 0];
  for (let chunk = 0; chunk < 400 && !(await ending.isVisible()); chunk++) {
    // A step of the page is three ticks at this speed: twenty of them are a day.
    await page.evaluate((steps) => {
      const { city } = window.probe;
      for (let i = 0; i < steps; i++) city.step();
    }, 20 * 20);
    await game.rest(20);
    for (let i = 0; i < 12 && (await events.isVisible()) && !(await ending.isVisible()); i++) {
      if (told++ === 0) await shot("event");
      await events.getByRole("button").last().click();
      await game.rest(3);
    }
    if ((await question.isVisible()) && !(await ending.isVisible())) {
      if (asked++ < 3) await shot(`question${asked}`);
      const answers = question.locator(".answer");
      for (let i = 0; i < (await answers.count()) && (await question.isVisible()); i++) {
        // It may go while the next button is reached for.
        await answers
          .nth(i)
          .click({ timeout: 5000 })
          .catch(() => {});
        await game.rest(10);
      }
      check(!(await question.isVisible()), `${title}: question ${asked} is answered`);
    }
  }
  const ended = await ending.isVisible();
  check(ended, `${title}: the end comes, after ${asked} questions and ${told} events`);
  if (ended) {
    await shot("end");
    const medal = await ending.locator(".medal").innerText();
    console.log(`     ${title}: ${await ending.getAttribute("aria-label")}, ${medal}`);
    if (number === SCENARIOS.indexOf(WINNABLE) + 1) check(/Bronze|Silver|Gold/.test(medal), medal);
    await ending.getByRole("button", { name: "Play on" }).click();
    await game.rest(10);
    check(!(await ending.isVisible()), `${title}: the city can be played on`);
    await shot("after");
  }
  await page.close();
}

/** Runs in the page: a small town by commands. How many of its roads were refused. */
function foundTown() {
  const { city } = window.probe;
  const road = (kind, a, b) =>
    city.act({ do: "road", kind, curve: [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b] });
  let faults = road(1, [-1500, -200], [-700, -200]) ? 1 : 0;
  for (let i = 0; i < 9; i++) if (road(0, [-1440 + 90 * i, -430], [-1440 + 90 * i, 30])) faults++;
  for (const [zone, x, z, radius] of [
    [1, -1170, -200, 420],
    [2, -1120, -300, 120],
    [3, -1170, -200, 90],
    [4, -900, -200, 80],
    [5, -1440, -60, 110],
  ])
    city.act({ do: "zone", zone, radius, places: [[x, z]] });
  for (const [item, x, z] of [
    [0, -1350, -380],
    [0, -1260, -380],
    [1, -1080, -380],
    [2, -1080, -60],
    [3, -990, -380],
  ])
    city.act({ do: "place", item, at: [x, z] });
  return faults;
}

/** Every panel and menu, as a picture to look at. `SIZE=667x375` for a small screen. */
async function byLooking() {
  const [width, height] = (process.env.SIZE ?? "960x540").split("x").map(Number);
  const small = height < 500;
  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch: small,
    isMobile: small,
  });
  const page = await context.newPage();
  const game = await open(page, true, url.replace("&play", ""));
  const shot = async (name) => {
    await game.rest(8);
    await page.screenshot({ path: join(out, `${width}-${name}.png`) });
    const wide = await page.evaluate(() =>
      [".top", ".tools", ".options", ".sheet"].flatMap((bar) => {
        const e = document.querySelector(`#hud ${bar}`);
        return e && e.scrollWidth > e.clientWidth + 1
          ? [`${bar} ${e.scrollWidth} in ${e.clientWidth}`]
          : [];
      }),
    );
    if (wide.length > 0) console.log(`     ${name}: wider than it is shown: ${wide.join(", ")}`);
  };
  const press = (name) => page.getByRole("button", { name, exact: true }).first().click();
  await shot("title");
  await press("New city");
  await shot("new");
  await page.getByRole("button", { name: /^Found it/ }).click();
  await page.waitForFunction(() => window.probe);
  await page.evaluate(() => (window.drawing = false));
  await game.rest(20);
  await page.evaluate(foundTown);
  await game.grow(90);
  await game.look(-1200, -200, 700);
  await shot("city-hud");
  const tools = await page.locator(".tools button").allInnerTexts();
  for (const [i, text] of tools.entries()) {
    const name = text.split("\n")[0];
    if (name === "Undo") continue;
    // On a phone the options stand where the tools were.
    if (!(await page.locator(".tools").isVisible())) await press("Done");
    await page.locator(".tools button").nth(i).click();
    if (await page.locator(".options").count())
      await shot(`tool-${name.replaceAll(" ", "-").toLowerCase()}`);
  }
  if (!(await page.locator(".tools").isVisible())) await press("Done");
  await page.keyboard.press("Escape");
  await press("City");
  await shot("panel-city");
  await press("Views");
  await shot("panel-views");
  await press("Power");
  await shot("view-power");
  await press("Off");
  await press("Close");
  const house = await page.evaluate(() => {
    const { city } = window.probe;
    for (let c = 0; c < 1024; c++) {
      const { words, floats } = city.buildings(c);
      if (words.length) return [floats[1], floats[3]];
    }
    return null;
  });
  if (house) {
    await game.look(...house, 200);
    await page.mouse.click(...(await game.at(...house)));
    await shot("card");
    await page.keyboard.press("Escape");
  }
  for (const next of ["Save", "Load", "Settings"]) {
    await press("Menu");
    if (next === "Save") await shot("menu");
    await press(next);
    await shot(`menu-${next.toLowerCase()}`);
    for (let i = 0; i < 3 && (await page.locator("dialog[open]").count()); i++)
      await page.keyboard.press("Escape");
  }
  await context.close();
}

// Its helpers have to stand inside what runs in the page.
/* oxlint-disable unicorn/consistent-function-scoping */
/** Runs before the page: what the graphics device holds now, by what was made and not destroyed. */
function countGpu() {
  window.gpuBytes = 0;
  // Bytes a texel: the name of a format starts with its channels and their bits.
  const TEXELS = [
    [/^rgba32/, 16],
    [/^(rgba16|rg32)/, 8],
    [/^r8/, 1],
    [/^(rg8|r16|depth16)/, 2],
  ];
  const hook = (name, size) => {
    const real = GPUDevice.prototype[name];
    GPUDevice.prototype[name] = function (desc) {
      const made = real.call(this, desc);
      const bytes = size(desc);
      window.gpuBytes += bytes;
      const { destroy } = made;
      let gone = false;
      made.destroy = function () {
        if (!gone) window.gpuBytes -= bytes;
        gone = true;
        destroy.call(this);
      };
      return made;
    };
  };
  hook("createBuffer", (d) => d.size);
  hook("createTexture", (d) => {
    const s = d.size;
    const [w, h = 1, layers = 1] =
      Symbol.iterator in s ? [...s] : [s.width, s.height, s.depthOrArrayLayers];
    const mips = (d.mipLevelCount ?? 1) > 1 ? 4 / 3 : 1;
    return (
      w *
      h *
      layers *
      (d.sampleCount ?? 1) *
      (TEXELS.find(([name]) => name.test(d.format))?.[1] ?? 4) *
      mips
    );
  });
}

/**
 * A free city, built by commands, left alone at speed 3 for an hour of the player's time (`HOURS=1`), with the camera going
 * round it; then saved to a slot and a file and loaded from both.
 */
async function bySoaking() {
  const context = await browser.newContext({
    viewport: { width: 960, height: 540 },
    acceptDownloads: true,
  });
  const page = await context.newPage();
  await page.addInitScript(countGpu);
  const game = await open(page, true, url.replace("&play", ""));
  const menu = () => page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("button", { name: "New city" }).click();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: /^Found it/ }).click();
  await page.waitForFunction(() => window.probe);
  await page.evaluate(() => (window.drawing = false));
  await game.rest(20);
  const faults = await page.evaluate(foundTown);
  check(faults === 0, `a town is founded (${faults} faults)`);
  const cdp = await context.newCDPSession(page);
  const memory = async () => {
    await cdp.send("HeapProfiler.collectGarbage");
    const { usedSize } = await cdp.send("Runtime.getHeapUsage");
    const rest = await page.evaluate(() => ({
      gpu: window.gpuBytes,
      day: window.probe.city.stats[5],
      people: window.probe.city.stats[3],
    }));
    return { heap: usedSize, ...rest };
  };
  const show = (m) =>
    console.log(
      `     day ${m.day}: ${m.people} people, heap ${(m.heap / 1e6).toFixed(1)} MB, graphics ${(m.gpu / 1e6).toFixed(1)} MB`,
    );
  await page.getByRole("button", { name: "3×" }).click();
  // Three days a second at this speed, a step of the page is a twentieth of a day.
  const chunks = Math.round(Number(process.env.HOURS ?? 1) * 108);
  const seen = [];
  for (let chunk = 1; chunk <= chunks; chunk++) {
    await page.evaluate((round) => {
      const { city, camera } = window.probe;
      for (let i = 0; i < 2000; i++) city.step();
      const turn = round * 0.7;
      camera.fly(-1150 + 250 * Math.cos(turn), -200 + 200 * Math.sin(turn), 500, turn);
    }, chunk);
    await game.rest(30);
    if (chunk % 9 === 0 || chunk === 1) {
      seen.push(await memory());
      show(seen.at(-1));
    }
  }
  // The town has stopped growing long before the end: from the middle on nothing may pile up.
  const [middle, last] = [seen[Math.floor(seen.length / 2)], seen.at(-1)];
  check(last.heap < middle.heap * 1.3 + 5e6, "the heap stays");
  check(last.gpu < middle.gpu * 1.15 + 5e6, "so does the graphics memory");

  await page.getByRole("button", { name: "Pause" }).click();
  await game.rest(10);
  const state = () =>
    page.evaluate(() => {
      const { stats } = window.probe.city;
      return [stats[0], stats[5], stats[3], window.probe.city.roads().words.length].join();
    });
  const saved = await state();
  await menu();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.locator(".slots button").first().click();
  await game.rest(10);
  await page.screenshot({ path: join(out, "soak-saved.png") });
  // A slot closes the menu or says that it is kept; either way back to the city.
  for (let i = 0; i < 3 && (await page.locator("dialog[open]").count()); i++)
    await page.keyboard.press("Escape");
  await menu();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save to file" }).click();
  const file = join(out, "soak.wayleave");
  await (await download).saveAs(file);
  check(true, "a city goes into a file");

  /** Until the saved city stands there, through whatever loads it takes. */
  const arrived = async () => {
    await page.waitForFunction(
      (people) => window.probe?.city.stats[3] === people,
      +saved.split(",")[2],
    );
    await page.evaluate(() => (window.drawing = false));
  };
  await page.reload();
  await page.waitForFunction(() => window.probe);
  await page.evaluate(() => (window.drawing = false));
  await page.getByRole("button", { name: "Load" }).click();
  await page.screenshot({ path: join(out, "soak-load.png") });
  // The autosave stands first.
  await page.locator(".slots button").nth(1).click();
  // The title stands over another city, maybe on other land: then the page loads anew.
  await arrived();
  await game.rest(20);
  check((await state()) === saved, `the slot brings it back after a reload: ${await state()}`);

  // Another land: the page loads anew with the city from the file.
  await menu();
  await page.getByRole("button", { name: "New city" }).click();
  await page.getByRole("radio").nth(1).check();
  await page.getByRole("button", { name: /^Found it/ }).click();
  await page.waitForFunction(() => window.probe?.city.stats[3] === 0);
  await page.evaluate(() => (window.drawing = false));
  await menu();
  await page.locator(".file input").setInputFiles(file);
  await arrived();
  await game.rest(20);
  check((await state()) === saved, `and so does the file, from another land: ${await state()}`);
  await context.close();
}

/* oxlint-enable unicorn/consistent-function-scoping */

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
  await page.keyboard.press("Escape");
  await press("Menu");
  await press("Photo mode");
  check(await page.locator("#photo").isVisible(), "photo mode opens from the menu");
  await page.getByLabel("Miniature").fill("0.5");
  check(
    (await page.evaluate(() => window.probe.engine.lens.aperture)) > 0,
    "and tilts the lens over the town",
  );
  await page.screenshot({ path: join(out, "photo.png") });
  await press("Done");
  check(await page.locator("#hud").isVisible(), "the display comes back");
}

try {
  if (!only || only === "mouse") await byMouse();
  if (!only || only === "phone") await byFingers();
  if (!only || only === "story") await byWatching();
  // Long: only when asked for.
  if (only === "soak") await bySoaking();
  if (only === "panels") await byLooking();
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
