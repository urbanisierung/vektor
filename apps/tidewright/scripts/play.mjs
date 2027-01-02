// Plays in a headless browser by real keys: menu, first steps, the pack, a block set and dug, the almanac, a break, an island that is
// there again after a reload, the lesson's door, the tide of the day. A program then holds the keys down for a while as a person would
// (it turns the head as a mouse does), and at last it plays the whole story in the page, with every page of the book that comes up.
//   pnpm --filter @vektor/tidewright build && pnpm --filter @vektor/tidewright play [out/]
// Drawn are only its pictures, and those only with a folder to put them in: software rendering is slow. `ONLY=title,pack`
// takes some of them, `TIER=medium` draws them better.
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
const ready = (page) =>
  page.waitForFunction(() => !document.querySelector(":is(#start, #loading):not([hidden])"), null, { polling: 100, timeout: 180_000 }); // prettier-ignore
const server = await preview({ root: process.cwd(), preview: { port: 0 } });
const browser = await launch();
try {
  const context = await browser.newContext({
    viewport: { width, height },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const base = server.resolvedUrls.local[0];
  const query = `?tour&tier=${process.env.TIER ?? "low"}&texels=${process.env.TEXELS ?? 64}`;
  const load = async (more = "") => {
    const page = await context.newPage();
    page.setDefaultTimeout(60_000);
    page.on("pageerror", (e) => failures.push(String(e)));
    page.on("console", (m) => m.type() === "error" && failures.push(m.text()));
    await page.addInitScript(mute);
    await page.goto(base + query + more);
    await page.waitForFunction(() => window.tour, null, { polling: 100, timeout: 180_000 });
    await ready(page);
    return page;
  };
  let page = await load();
  let shots = 0;
  const picture = async (name) => {
    if (!out || (process.env.ONLY && !process.env.ONLY.split(",").includes(name))) return;
    await page.evaluate(async () => {
      const { session } = window.tour;
      const was = session.hold;
      session.hold = true;
      window.drawing = true;
      for (let k = 0; k < 5; k++) await new Promise(requestAnimationFrame);
      session.hold = was;
    });
    await page.screenshot({ path: `${out}/${String(++shots).padStart(2, "0")}-${name}.png` });
    await page.evaluate(() => (window.drawing = false));
  };
  const world = (read) =>
    page.evaluate((code) => new Function("w", `return ${code}`)(window.tour.sim.world), read);
  const until = (code, timeout = 60_000) =>
    page.waitForFunction((c) => new Function("w", `return ${c}`)(window.tour.sim.world), code, { polling: 50, timeout }); // prettier-ignore
  const button = (name) => page.getByRole("button", { name, exact: true });

  await picture("title");
  await button("Settings").click();
  await picture("settings");
  await button("Back").click();
  await button("New island").click();
  await picture("new-island");
  await button("Back").click();
  await button("Play").click();
  await until("w.onGround");
  const [x, z] = await world("[w.x, w.z]");
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(500);
  await page.keyboard.up("KeyW");
  check(await world(`Math.hypot(w.x - ${x}, w.z - ${z}) > 0.6`), "W walks");
  const yaw = await world("w.input.yaw");
  await page.keyboard.press("ArrowLeft", { delay: 250 });
  check((await world("w.input.yaw")) > yaw + 0.1, "an arrow turns the head");
  // Down to the ground, and a hole in it.
  await page.keyboard.down("ArrowDown");
  await until("w.input.pitch < -1.1");
  await page.keyboard.up("ArrowDown");
  await page.keyboard.down("KeyJ");
  await until("[...w.bag.values()].reduce((a, b) => a + b, 0) >= 3");
  await page.keyboard.up("KeyJ");
  check(true, "J digs, and what is dug is in the pack");
  const pieces = await world("[...w.bag.values()].reduce((a, b) => a + b, 0)");
  await page.keyboard.press("Digit1");
  // The pit is narrow: a jump, and under the feet comes the piece.
  for (
    let i = 0;
    i < 12 && (await world("[...w.bag.values()].reduce((a, b) => a + b, 0)")) >= pieces;
    i++
  ) {
    // prettier-ignore
    await page.keyboard.down("Space");
    await page.waitForTimeout(240);
    await page.keyboard.press("KeyK", { delay: 40 });
    await page.keyboard.up("Space");
    await page.waitForTimeout(350);
  }
  check((await world("[...w.bag.values()].reduce((a, b) => a + b, 0)")) < pieces, "K puts it back into the ground"); // prettier-ignore

  // The program's head, a person's keys: until there are a spade and planks.
  await page.evaluate(() => {
    const { Bot, sim, hands, session } = window.tour;
    const bot = new Bot(sim.world);
    const habit = (function* () {
      for (const [what, n] of [["shell", 2], ["timber", 6], ["reed", 2], ["clay", 4]]) yield* bot.get(what, n); // prettier-ignore
      return true;
    })();
    const held = new Set();
    const hold = (code, on) => {
      if (on === held.has(code)) return;
      if (on) held.add(code);
      else held.delete(code);
      dispatchEvent(new KeyboardEvent(on ? "keydown" : "keyup", { code, key: code }));
    };
    window.keysDone = false;
    const turn = () => {
      if (window.keysDone) return;
      if (!session.paused && !session.hold) {
        const { input } = sim.world;
        window.keysDone = Boolean(habit.next().done);
        const done = window.keysDone;
        hands.look.yaw = input.yaw;
        hands.look.pitch = input.pitch;
        hold("KeyW", !done && input.y > 0.3);
        hold("KeyS", !done && input.y < -0.3);
        hold("KeyA", !done && input.x < -0.3);
        hold("KeyD", !done && input.x > 0.3);
        hold("Space", !done && input.jump);
        hold("ShiftLeft", !done && input.run);
        hold("KeyJ", !done && input.dig);
        hold("KeyK", !done && input.use);
      }
      requestAnimationFrame(turn);
    };
    requestAnimationFrame(turn);
  });
  await page.waitForFunction(() => window.keysDone, null, { polling: 200, timeout: 240_000 });
  check(await world("w.count('timber') >= 6 && w.count('shell') >= 2"), "by keys alone one gathers what a spade needs"); // prettier-ignore
  await picture("beach");
  await page.keyboard.press("KeyE");
  await page.getByText("What you carry").waitFor();
  await picture("pack");
  const make = (name) => page.locator(".recipes li", { has: page.locator("b", { hasText: name }) }).getByRole("button", { name: "Make", exact: true }).click(); // prettier-ignore
  await make("Shell spade");
  await make("Planks");
  await make("Dike");
  check(await world("w.tools.has('spade') && w.count('plank') === 3 && w.count('dike') === 4"), "the pack makes a spade, planks and a dike"); // prettier-ignore
  await page.keyboard.press("KeyE");
  await page.keyboard.press("KeyM");
  await page.getByText("Tomorrow").waitFor();
  await picture("almanac");
  // Closed and opened at once: the pointer is free, however late the browser has caught it.
  await button("The tower").click({ timeout: 20_000 });
  check(
    (await page.locator(".tab.on").textContent()) === "The tower",
    "the book turns to the tower",
  );
  await picture("tower");
  await page.keyboard.press("Escape");
  check(!(await page.evaluate(() => window.tour.session.paused)), "Escape closes the book, and the sea goes on"); // prettier-ignore
  await page.keyboard.press("Escape");
  await button("Go on").waitFor();
  const hour = await world("w.hour");
  await page.waitForTimeout(300);
  check((await world("w.hour")) === hour, "in a break the sea waits");
  await picture("pause");
  const before = await world("JSON.stringify([w.land.seed, w.day, w.hour, [...w.bag].sort(), [...w.origin.keys()].length])"); // prettier-ignore
  await page.close();

  page = await load();
  const after = await world("JSON.stringify([w.land.seed, w.day, w.hour, [...w.bag].sort(), [...w.origin.keys()].length])"); // prettier-ignore
  check(before === after, "after a reload the island is the same");
  if (before !== after) console.log(before, after);
  await button("Go on").click();
  check(await page.evaluate(() => window.tour.belt.items.includes("dike")), "and so is the belt");

  // The whole story, played by the program in the page: every morning's page is read and closed.
  await page.evaluate(() => {
    const { Bot, sim } = window.tour;
    const bot = new Bot(sim.world);
    const habit = bot.story();
    window.diary = [];
    bot.log = (line) => window.diary.push(line);
    sim.before = () => {
      if (!window.storyDone) window.storyDone = Boolean(habit.next().done);
    };
    const quick = () => {
      if (sim.before) sim.timeScale = 90;
      requestAnimationFrame(quick);
    };
    requestAnimationFrame(quick);
  });
  let mornings = 0;
  const begun = Date.now();
  while (Date.now() - begun < 420_000) {
    const shore = button("To the shore");
    if (await shore.isVisible()) {
      mornings++;
      if (mornings === 1) await picture("morning");
      if (mornings === 5) await picture("morning-5");
      await shore.click();
      if (await world("w.chapter >= 8")) break;
    }
    await page.waitForTimeout(100);
  }
  await page
    .getByText("You are the tidewright")
    .waitFor({ timeout: 5000 })
    .catch(() => {});
  await picture("end");
  check(await page.getByText("You are the tidewright").isVisible(), `the story comes to its end after ${mornings} mornings, island ${await world("w.land.seed")}`); // prettier-ignore
  if (!(await world("w.chapter >= 8"))) console.log((await page.evaluate(() => window.diary.slice(0, 60))).join("\n")); // prettier-ignore
  await page.evaluate(() => (window.tour.sim.before = null));
  await button("Stay").click();
  await until("w.part > 0.001");
  await picture("after");
  await page.keyboard.press("Escape");
  await button("Leave").click();
  check(await page.getByText("Your islands").isVisible(), "and back to the title");

  // The same sea for everybody today.
  await button("Tide of the day").click();
  await page.waitForFunction(() => window.tour.where === "daily" && !window.tour.session.paused, null, { polling: 100, timeout: 180_000 }); // prettier-ignore
  check(await world("w.mode === 'daily' && w.count('dike') === 24"), "the tide of the day begins with its dikes"); // prettier-ignore
  await picture("daily");
  await page.evaluate(() => {
    const quick = () => {
      window.tour.sim.timeScale = 60;
      if (!window.tour.sim.world.over) requestAnimationFrame(quick);
    };
    requestAnimationFrame(quick);
  });
  await page.getByText("The tide of the day is over").waitFor({ timeout: 120_000 });
  await picture("daily-end");
  await button("Tell a friend").click();
  await page.getByText("Copied.").waitFor();
  check((await page.evaluate(() => navigator.clipboard.readText())).startsWith("Tidewright, tide of"), "its result can be passed on"); // prettier-ignore
  await button("Menu").click();
  await page.waitForFunction(() => window.tour.where === "island", null, { polling: 100, timeout: 180_000 }); // prettier-ignore
  await button("Go on").waitFor();
  check(await world("w.chapter === 8"), "and the kept island is there again");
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
