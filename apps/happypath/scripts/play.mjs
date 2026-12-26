// Plays the built game in a browser as a player does: by taps and drags on the emulated phone, or with
// COMPUTER=1 by mouse in a large window. Every case to its happy end, some wrong ways too, all five at once.
//   pnpm build && pnpm play [out/]      pictures go to out/ if it is given; ONLY=dog plays one case
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { preview } from "vite-plus";

const out = process.argv[2];
if (out) mkdirSync(out, { recursive: true });
const computer = !!process.env.COMPUTER;
const { chromium } = createRequire(import.meta.url)("playwright");
const server = await preview({ preview: { port: 4179 } });
const browser = await chromium.launch();
const faults = [];

async function play(name, run) {
  const context = await browser.newContext(
    computer
      ? { viewport: { width: 1280, height: 800 }, deviceScaleFactor: out ? 2 : 1 }
      : {
          viewport: { width: 402, height: 730 },
          deviceScaleFactor: out ? 3 : 1,
          hasTouch: true,
          isMobile: true,
        },
  );
  const page = await context.newPage();
  page.on("pageerror", (e) => faults.push(`${name}: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && faults.push(`${name}: ${m.text()}`));

  let pictures = 0;
  const picture = async (what) => {
    if (!out) return;
    const blind = (yes) =>
      page.evaluate((value) => void (globalThis.happypath.stage.blind = value), yes);
    await blind(false);
    await page.waitForTimeout(500);
    await page.screenshot({ path: join(out, `${name}-${++pictures}-${what}.png`) });
    await blind(true);
  };
  const state = () =>
    page.evaluate(() => {
      const g = globalThis.happypath;
      return {
        screen: g.screen,
        busy: g.busy,
        at: g.session?.state.tokens.map((t) => t.at),
        beat: g.session?.state.beat,
        bag: g.session?.state.bag[g.c.pool],
      };
    });
  const quiet = () => page.waitForFunction(() => !globalThis.happypath.busy);
  /** Where a shape or the end of a line is on the screen once the camera rests. */
  const spot = async (what, id) => {
    let last = "";
    for (let i = 0; i < 60; i++) {
      const at = await page.evaluate(
        ([kind, wanted]) => {
          const { stage, c } = globalThis.happypath;
          if (kind === "end") {
            const { points } = stage.view.tracks.get(wanted);
            return stage.toScreen(points[points.length - 1]);
          }
          const b = c.nodes.get(wanted).box;
          return stage.toScreen({ x: b.x + b.w / 2, y: b.y + (b.h > 200 ? 14 : b.h / 2) });
        },
        [what, id],
      );
      const now = `${at.x.toFixed(0)},${at.y.toFixed(0)}`;
      if (now === last) return at;
      last = now;
      await page.waitForTimeout(80);
    }
    throw new Error(`The camera does not rest at ${id}`);
  };
  const tap = async (id) => {
    await quiet();
    const { x, y } = await spot("shape", id);
    await (computer ? page.mouse.click(x, y) : page.touchscreen.tap(x, y));
    await page.waitForTimeout(60);
    await quiet();
  };
  const press = async (button) => {
    await quiet();
    await page.locator(`[data-do=${button}]`).click();
    await page.waitForTimeout(60);
    await quiet();
  };
  const pen = async (on = true) => {
    await press("pen");
    if ((await page.evaluate(() => globalThis.happypath.pen)) !== on)
      throw new Error("The pen does not obey");
    await page.waitForTimeout(500);
  };
  const drag = async (flow, to, still) => {
    await pen();
    const [a, b] = [await spot("end", flow), await spot("shape", to)];
    // A finger is a pointer to the page, and so is this mouse.
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 6 });
    await page.mouse.move(b.x, b.y, { steps: 6 });
    if (still) await picture(still);
    await page.mouse.up();
    const leads = await page.evaluate((id) => globalThis.happypath.session.state.targets[id], flow);
    await pen(false);
    return leads;
  };
  const expect = async (what, wanted) => {
    const is = (await state())[what];
    if (JSON.stringify(is) !== JSON.stringify(wanted))
      throw new Error(`${what} is ${JSON.stringify(is)}, not ${JSON.stringify(wanted)}`);
  };
  const step = async (...ids) => {
    for (const id of ids) await tap(id);
  };
  const closed = async () => {
    await page.locator(".sheet .seal").waitFor({ timeout: 9000 });
    await expect("screen", "end");
    await picture("closed");
    console.log(`${name}: closed in ${(await state()).beat} beats`);
  };
  const main = () => page.locator(".sheet .main").click();
  const file = async () => {
    await page.locator(".sheet h2").waitFor();
    await picture("file");
    await main();
    await picture("start");
  };

  try {
    await page.goto(server.resolvedUrls.local[0]);
    await page.locator(".menu .play").waitFor();
    await page.evaluate(() => void (globalThis.happypath.stage.blind = true));
    if (name === "letter") {
      await picture("ministry");
      await page.locator(".menu .play").click();
    } else await page.evaluate((id) => document.querySelector(`[data-case=${id}]`).click(), name);
    await file();
    await run({ page, step, press, pen, drag, tap, expect, state, quiet, picture, main });
    await closed();
    // On to the next file, and from the last one back to the Ministry.
    await main();
    await page.locator(name === "house" ? ".menu .play" : ".sheet h2").waitFor();
  } catch (error) {
    const said = await page
      .locator(".voice")
      .textContent({ timeout: 500 })
      .catch(() => "");
    if (out) await picture("fault");
    faults.push(`${name}: ${error.message} ${JSON.stringify(await state())} ${said}`);
  }
  await context.close();
}

const WAYS = {
  letter: async ({ page, step, press, drag, expect, picture, main }) => {
    // Undo in the middle of a step: the token has to be back, not to arrive later.
    const [there, back] = await page.evaluate(async () => {
      const g = globalThis.happypath;
      const at = () => g.stage.toScreen(g.stage.view.lamps[0]).x.toFixed();
      const before = at();
      g.go("f1");
      await new Promise((done) => setTimeout(done, 120));
      g.undo();
      await new Promise((done) => setTimeout(done, 2500));
      return [before, at()];
    });
    if (there !== back) throw new Error(`After undo the token is at ${back}, not at ${there}`);
    await step("read", "stamped");
    await picture("gate");
    await step("carry"); // Closed: nothing may happen.
    await expect("at", ["stamped"]);
    await step("back", "read");
    await expect("beat", 4);
    await step("stamped", "back");
    if ((await drag("f4", "counter", "pen")) !== "counter")
      throw new Error("The line was not redrawn");
    await step("counter");
    await expect("bag", ["letter", "stamp"]);
    await step("read", "stamped", "carry", "which", "file", "shelf");
    await page.locator(".sheet .wrong").waitFor();
    await picture("wrong-end");
    await main();
    await press("undo");
    await expect("at", ["which"]);
    await step("knock", "ida");
  },
  dog: async ({ page, step, drag, picture }) => {
    await step("pack", "whistle", "one", "call");
    await picture("call");
    await step("answer");
    await page.waitForFunction(() => globalThis.happypath.stage.view.doors.some((d) => d.open));
    await step("there", "form", "pack");
    if (await drag("f4", "comes")) throw new Error("A line crossed into the dog's pool");
    await drag("f4", "sausage");
    await step("whistle", "sausage", "one", "call", "answer");
    await page.waitForFunction(() => globalThis.happypath.stage.view.doors.some((d) => d.open));
    await picture("comes");
    await step("there", "home");
  },
  pension: async ({ step, drag, picture }) => {
    await step("hall", "proof");
    await drag("f4", "sign");
    await step("sign");
    await picture("214");
    await drag("f4", "wait");
    await drag("f6", "cash");
    await step("cash", "paid", "kitchen", "end");
  },
  tape: async ({ step, drag, expect, picture }) => {
    await step("vault", "where", "shelves", "more");
    await picture("clock");
    await step("box");
    await expect("at", ["clock"]);
    await step("guard");
    await expect("bag", []);
    await step("vault", "where", "button", "alarm");
    await expect("at", ["caught"]);
    await step("desk");
    await drag("f7", "vault");
    await step("vault", "where", "door", "box", "leave", "play", "voice");
  },
  house: async ({ page, step, press, pen, tap, expect, state, quiet, picture }) => {
    await pen();
    await tap("who");
    await picture("pen");
    await pen(false);
    await step("who");
    await picture("split");
    await step("photo", "bell", "locked");
    await press("swap");
    await step("car", "path", "hall");
    await picture("too-early");
    // Anna rang too early: from her first beat on, she waits before she rings.
    await page.locator(".twin0 button").nth(1).click();
    await expect("at", ["photo", "car"]);
    await press("wait");
    await step("bell", "locked");
    await press("swap");
    await step("opens", "bensigns", "both");
    await page.waitForTimeout(700);
    await quiet();
    if ((await state()).at.length > 1) {
      await press("swap");
      await page.waitForTimeout(700);
      await quiet();
      await picture("together");
      await step("annasigns", "both");
    }
    await page.waitForFunction(() => globalThis.happypath.session.state.tokens.length === 1);
    await step("sell", "kept");
  },
};

const chosen = Object.entries(WAYS).filter(([id]) => !process.env.ONLY || process.env.ONLY === id);
await Promise.all(chosen.map(([id, run]) => play(id, run)));
await browser.close();
await server.close();
if (faults.length) {
  console.error(faults.join("\n"));
  process.exit(1);
}
console.log(`Closed ${computer ? "on a computer" : "on the emulated phone"}: ${chosen.length}.`);
process.exit(0);
