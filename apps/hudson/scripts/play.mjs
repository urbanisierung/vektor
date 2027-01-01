// Smoke test of the built game in headless Chromium: start, every menu tab, the map, a goal and "Fly there"
// to a sight, a landing task. Fails on any console error.
//   pnpm --filter @vektor/hudson-wasm build && pnpm --filter @vektor/hudson build
//   pnpm --filter @vektor/hudson play out/
// `out/ http://host/hudson/play` plays on a running build instead.
// `PART=city` plays only the part with the other city, chosen in the menu, and back again.
// `PART=route` plays only the way from Karlsruhe to Venice: from stage to stage, the arrival, a short stay.
// `PART=barcelona`, `PART=rome` and `PART=riviera`: those ways, straight through.
// Drawing is off but for the pictures: software rendering cannot keep up. Needs Playwright, like shot.mjs.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { preview } from "vite-plus";

const out = resolve(process.env.INIT_CWD ?? ".", process.argv[2] ?? "play");
mkdirSync(out, { recursive: true });
const { chromium } = createRequire(import.meta.url)("playwright");
const given = process.argv[3];
const server = given
  ? undefined
  : await preview({
      root: fileURLToPath(new URL("..", import.meta.url)),
      preview: { port: 0 },
    });
const url = new URL(given ? `${given.replace(/\/?$/, "/")}` : server.resolvedUrls.local[0]);

/**
 * Runs before the page: draws and dispatches do nothing while `window.drawing` is false. All up to a few
 * frames after the first draw is let through: it paints the surfaces and the sky.
 */
function muteGpu() {
  window.drawing = false;
  // For `endStage`: the sim's own exports.
  const stream = WebAssembly.instantiateStreaming;
  WebAssembly.instantiateStreaming = async (...args) => {
    const made = await stream(...args);
    if (made.instance.exports.command) window.sim = made.instance.exports;
    return made;
  };
  let loading = true;
  let first = true;
  const settle = (frames) =>
    frames > 0 ? requestAnimationFrame(() => settle(frames - 1)) : (loading = false);
  for (const [type, methods] of [
    [GPURenderPassEncoder, ["draw", "drawIndexed", "drawIndirect", "drawIndexedIndirect"]],
    [GPUComputePassEncoder, ["dispatchWorkgroups", "dispatchWorkgroupsIndirect"]],
  ]) {
    for (const name of methods) {
      const real = type.prototype[name];
      type.prototype[name] = function (...args) {
        if (first && name.startsWith("draw")) {
          first = false;
          settle(3);
        }
        if (window.drawing || loading) real.apply(this, args);
      };
    }
  }
}

// This exact set: see packages/shell/shot.mjs.
const browser = await chromium.launch({
  args: [
    "--enable-unsafe-webgpu",
    "--enable-features=Vulkan",
    "--use-vulkan=swiftshader",
    "--use-angle=swiftshader",
  ],
});
const errors = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) errors.push(what);
};
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.setDefaultTimeout(120_000);
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.addInitScript(muteGpu);
  await page.goto(`${url}?tier=low&scale=0.5`);
  await page.locator("#loading").waitFor({ state: "detached", timeout: 600_000 });
  check(!(await page.locator("#fatal").isVisible()), "started, the loading picture is gone");

  /** Draws for a moment, so that the city is behind the page's own things. */
  const picture = async (name) => {
    await page.evaluate(() => (window.drawing = true));
    await page.waitForTimeout(4000);
    await page.screenshot({ path: join(out, `${name}.png`), timeout: 600_000 });
    await page.evaluate(() => (window.drawing = false));
  };
  const menu = page.locator(".hd-menu");
  const map = page.locator(".hd-map");
  const tab = (name) => menu.getByRole("tab", { name });
  const press = (name) => page.getByRole("button", { name, exact: true }).click();

  const task = page.locator(".hd-task");
  /** Starts a task from the menu and waits for its name on the display. */
  const startTask = async (name) => {
    await page.keyboard.press("Escape");
    await tab("Tasks").click();
    await press(`Start ${name}`);
    await menu.waitFor({ state: "hidden" });
    const shown = await task
      .filter({ hasText: name })
      .waitFor({ timeout: 30_000 })
      .then(
        () => true,
        () => false,
      );
    check(shown, `task: ${name} runs`);
  };

  /** The other city is a page of its own, with its own starts, map, sights and tasks. */
  const otherCity = async () => {
    const change = async (name) => {
      await page.keyboard.press("Escape");
      await tab("Place").click();
      await press(name);
      await page.waitForURL((u) => u.search.includes("karlsruhe") === (name === "Karlsruhe"));
      await page.locator("#loading").waitFor({ state: "detached", timeout: 600_000 });
      check(!(await page.locator("#fatal").isVisible()), `city: ${name} starts`);
    };
    await change("Karlsruhe");
    await picture("karlsruhe");
    const credit = page.locator(".hd-credit, a[href*='openstreetmap']").first();
    const heading = /(\d+)°/.exec(await page.locator("#hud").innerText())?.[1];
    check(heading > 150 && heading < 210, `city: southwards to the palace, ${heading}°`);
    check((await credit.innerText()).includes("OpenStreetMap"), "city: the map's credit is there");
    await page.keyboard.press("Escape");
    for (const name of ["Learn", "Place", "Hour", "Weather", "Tasks"]) {
      await tab(name).click();
      await picture(`karlsruhe-menu-${name.toLowerCase()}`);
    }
    await page.keyboard.press("Escape");
    await page.keyboard.press("m");
    await map.waitFor();
    await page.waitForTimeout(20_000);
    await picture("karlsruhe-map");
    await page.keyboard.press("Escape");
    await map.waitFor({ state: "hidden" });
    await startTask("Tour of the fan city");
    await picture("karlsruhe-tour");
    await change("New York");
  };
  /** The four stages of a way, each a page of its own; what is flown in between is skipped. */
  const route = async (to = "venice") => {
    const crossing = page.locator(".hd-crossing");
    const arrive = async (city, stage) => {
      await page.waitForURL((u) => u.searchParams.get("city") === city);
      await page.locator("#loading").waitFor({ state: "detached", timeout: 600_000 });
      check(!(await page.locator("#fatal").isVisible()), `route: ${city} starts`);
      await task.filter({ hasText: `stage ${stage}` }).waitFor({ timeout: 60_000 });
      check((await task.innerText()).includes("Flying by itself"), `route: ${city} flies itself`);
      await picture(`route-${city}`);
    };
    /** Carries the aircraft from one goal of the stage to the next; a landing it flies by itself. */
    const endStage = () =>
      page.evaluate(async (target) => {
        const { sim } = window;
        const until = Date.now() + 600_000;
        while (document.querySelector(".hd-crossing").hidden) {
          if (Date.now() > until) throw new Error("the stage does not end");
          const [x, y, z] = new Float32Array(sim.memory.buffer, sim.floats() + 4 * target, 3);
          if (y > 100) sim.command(3, x, y, z, 2.5);
          await new Promise((done) => setTimeout(done, 1500));
        }
      }, 64); // `Plane.target` of @vektor/hudson-wasm
    await page.keyboard.press("Escape");
    await tab("Place").click();
    await picture("route-menu");
    const straight = {
      barcelona: ["Barcelona", "Mont Blanc", "montblanc", "costabrava", "barcelona"],
      rome: ["Rome", "Lake Como", "como", "cinqueterre", "latium"],
      riviera: ["the Riviera", "Jungfrau", "jungfrau", "matterhorn", "riviera"],
    }[to];
    const end = straight?.[0] ?? "Venice";
    // Its card first, then the flight.
    await menu.locator(".hd-way", { hasText: end.replace(/^the /, "The ") }).click();
    await picture(`route-menu-${to}`);
    await press(`Fly from Karlsruhe to ${end}`);
    await arrive("karlsruhe", 1);
    if (straight) {
      const [name, second, ...cities] = straight;
      await page.keyboard.press("Escape");
      await tab("Tasks").click();
      await press(`Skip to ${second}`);
      for (const [i, city] of cities.entries()) {
        await arrive(city, i + 2);
        await endStage();
        await crossing.waitFor();
        await page.screenshot({ path: join(out, `route-after-${city}.png`) });
      }
      check(new URL(page.url()).searchParams.get("route") === to, "route: still the same one");
      check(await crossing.getByText(/^Arrived /).isVisible(), `route: ${name} reached`);
      await press("Look around");
      return;
    }
    await page.keyboard.press("Escape");
    await tab("Tasks").click();
    await press("Skip to Allgäu Alps");
    await arrive("allgaeu", 2);
    check((await tab("Learn").count()) === 0, "route: no lessons where there is no school");
    await endStage();
    await crossing.waitFor();
    // Without a new frame behind it: it goes on by itself in ten seconds.
    await page.screenshot({ path: join(out, "route-crossing.png") });
    await page.keyboard.press("Escape");
    check(await crossing.isHidden(), "route: one can stay");
    await page.waitForTimeout(12_000);
    check(page.url().includes("allgaeu"), "route: and then nothing goes on by itself");
    await page.keyboard.press("Escape");
    await tab("Place").click();
    await menu.locator(".hd-way", { hasText: "Venice" }).click();
    await press("To Venice, stage 3: Dolomites");
    await arrive("dolomites", 3);
    await endStage();
    await crossing.waitFor();
    // Not touched: it goes on by itself.
    await arrive("venice", 4);
    check(new URL(page.url()).searchParams.get("hour") === "15.5", "route: the day goes on");
    await endStage();
    await crossing.getByText("Arrived in Venice").waitFor();
    await page.screenshot({ path: join(out, "route-arrival.png") });
    await press("Look around");
    check(await crossing.isHidden(), "route: arrived, and free to fly");
  };
  if (["route", "barcelona", "rome", "riviera"].includes(process.env.PART)) {
    await route(process.env.PART === "route" ? "venice" : process.env.PART);
    throw null;
  }
  if (process.env.PART === "city") {
    await otherCity();
    throw null;
  }

  await picture("start");
  await page.keyboard.press("Escape");
  await menu.waitFor();
  for (const name of ["Aircraft", "Learn", "Place", "Hour", "Weather", "Tasks", "Settings"]) {
    await tab(name).click();
    check(
      (await menu.getByRole("tabpanel", { name }).locator("button, input, select").count()) > 0,
      `menu: ${name}`,
    );
    await picture(`menu-${name.toLowerCase()}`);
  }
  await page.keyboard.press("Escape");
  await menu.waitFor({ state: "hidden" });
  check(true, "menu: Escape closes it");

  await page.keyboard.press("Escape");
  await press("Map (M)");
  await map.waitFor();
  await press("Close");
  await menu.waitFor();
  check(true, "map: opened from the menu, leads back there");
  await press("Fly on");

  // From a known place, so that the sight's pixel on the map is known.
  await page.keyboard.press("Escape");
  await tab("Place").click();
  await press("Upper Bay, towards Lower Manhattan");
  await page.keyboard.press("m");
  await map.waitFor();
  await press("Zoom out");
  const canvas = map.locator("canvas");
  const { width, height } = await canvas.boundingBox();
  // Pixels per metre: 12 km across at first, then one step out. `STARTS[0]` and the statue's place.
  const scale = width / 12_000 / 1.6;
  await canvas.click({
    position: {
      x: width / 2 + (-6288 - -6000) * scale,
      y: height / 2 + (4526 - 8800) * scale,
    },
  });
  await picture("map");
  for (let i = 0; i < 3; i++) await press("Zoom in");
  await picture("map-close");
  await press("Fly there");
  await map.waitFor({ state: "hidden" });
  const card = page.locator(".hd-card h2");
  await card.waitFor();
  const sight = await card.innerText();
  check(sight === "Statue of Liberty", `sight: ${sight}`);
  const goal = page.locator(".hd-numbers", { hasText: "Goal" });
  check((await goal.count()) === 1, "goal on the display");
  await picture("sight");

  await page.keyboard.press("Escape");
  await tab("Tasks").click();
  await press("Start Landing at JFK");
  await menu.waitFor({ state: "hidden" });
  const runs = await task.waitFor({ timeout: 30_000 }).then(
    () => true,
    () => false,
  );
  check(runs, "task: Landing at JFK runs");
  await picture("landing");
  const goalLine = page.locator(".hd-numbers > div", { hasText: "Goal" });
  check(await goalLine.isHidden(), "task: the map's goal is off the display");

  await startTask("Bridge run");
  await startTask("Sunset photograph");
  check((await task.innerText()).includes("when ready"), "task: the photograph can be taken");
  await picture("photo");
  await startTask("Evening tour");
  check((await task.innerText()).includes("Flying by itself"), "task: the tour flies itself");
  await picture("tour");
  // A task of another aircraft changes over to it.
  await startTask("Rooftop landing");
  await picture("wasp");
  await otherCity();
  await route();
} catch (error) {
  // null: the part that was asked for is over.
  if (error !== null) errors.push(String(error));
} finally {
  await browser.close();
  await server?.close();
}
if (errors.length > 0) {
  console.error(errors.slice(0, 10).join("\n"));
  process.exit(1);
}
