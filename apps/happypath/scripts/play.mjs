// Plays the built game in a browser as a player does: runs along the ways by the keys W, A, S, D or by its signs, draws
// lines with the mouse. FINGERS=1: by thumbs on the emulated phone. Every case to its happy end, some wrong ways, too.
//   pnpm build && pnpm play [out/]      pictures go to out/ if it is given; ONLY=dog plays one case; PAR=2 two at once
// Drawn are only the pictures: software rendering is slow.
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { preview } from "vite-plus";
import { fingers, phonePage } from "../../../packages/shell/phone.mjs";
import { launch, mute } from "./browser.mjs";

const out = process.argv[2] && resolve(process.env.INIT_CWD ?? ".", process.argv[2]);
if (out) mkdirSync(out, { recursive: true });
const thumbs = !!process.env.FINGERS;
const [width, height] = (process.env.SIZE ?? "1120x630").split("x").map(Number);
const server = await preview({
  root: process.cwd(),
  build: { outDir: process.env.OUT ?? "dist" },
  preview: { port: 0 },
});
const faults = [];

const now = () => `${globalThis.happypath.turn} ${globalThis.happypath.mapped}`;

async function play(name, run) {
  const began = Date.now();
  const browser = await launch();
  const page = thumbs
    ? await phonePage(browser, { dry: !out, dpr: 1, landscape: !process.env.PORTRAIT })
    : await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(90_000);
  page.on("pageerror", (e) => faults.push(`${name}: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && faults.push(`${name}: ${m.text()}`));
  if (!thumbs) await page.addInitScript(mute);

  let pictures = 0;
  const picture = async (what) => {
    if (!out) return;
    await page.evaluate(async () => {
      window.drawing = true;
      for (let k = 0; k < 4; k++) await new Promise(requestAnimationFrame);
    });
    await page.screenshot({ path: join(out, `${name}-${++pictures}-${what}.png`) });
    await page.evaluate(() => (window.drawing = false));
  };
  const state = () =>
    page.evaluate(() => {
      const g = globalThis.happypath;
      return {
        screen: g.screen,
        at: g.session?.state.tokens.map((t) => t.at),
        beat: g.session?.state.beat,
        bag: g.session?.state.bag[g.c.pool],
      };
    });
  /** Nothing is being shown and nobody only waits. */
  const quiet = () =>
    page.waitForFunction(
      () => {
        const g = globalThis.happypath;
        return !g.shell.move && !g.troupe.busy && !(g.wait > 0 && g.screen === "case" && !g.mapped);
      },
      null,
      { polling: 30 },
    );
  const hand = thumbs ? await fingers(page) : null;
  const press = (what) => (thumbs ? what.tap() : what.click());

  /** Which way to push now to get along a way of the world, seen from the camera; null when it is done. */
  const aim = (to, beat) =>
    page.evaluate(
      ([id, was]) => {
        const g = globalThis.happypath;
        if (g.session.state.beat !== was || g.screen !== "case") return null;
        const lane = g.walk.lanes.find((l) => l.door.to === id);
        if (!lane) throw new Error(`No way to ${id}`);
        const { xs, zs } = lane.way;
        const { x, z } = g.walk;
        // The nearest point of the way, and from there a little on.
        let [best, at] = [Infinity, 0];
        const line = [];
        for (let i = 1; i < xs.length; i++) {
          const n = Math.max(1, Math.round(Math.hypot(xs[i] - xs[i - 1], zs[i] - zs[i - 1]) / 0.3));
          for (let k = 0; k < n; k++)
            line.push([
              xs[i - 1] + ((xs[i] - xs[i - 1]) * k) / n,
              zs[i - 1] + ((zs[i] - zs[i - 1]) * k) / n,
            ]);
        }
        line.push([xs.at(-1), zs.at(-1)]);
        line.forEach(([a, b], i) => {
          const gap = Math.hypot(a - x, b - z);
          if (gap < best) [best, at] = [gap, i];
        });
        const [a, b] = line[Math.min(line.length - 1, at + (best > 1 ? 2 : 5))];
        const [dx, dz] = [a - x, b - z];
        const l = Math.hypot(dx, dz) || 1;
        const { yaw } = g.eye.now;
        const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
        return { x: (-dx * c + dz * s) / l, y: (dx * s + dz * c) / l };
      },
      [to, beat],
    );
  let held = new Set();
  const hold = async (wanted) => {
    for (const k of held) if (!wanted.includes(k)) await page.keyboard.up(k);
    for (const k of wanted) if (!held.has(k)) await page.keyboard.down(k);
    held = new Set(wanted);
  };
  let steps = 0;
  /** To the next place: by hand, or every third time by its sign. */
  const go = async (to) => {
    await quiet();
    const { beat } = await state();
    if (steps++ % 3 === 2) {
      const n = await page.evaluate(
        (id) => globalThis.happypath.walk.lanes.findIndex((l) => l.door.to === id),
        to,
      );
      // The signs move with the camera, so it is a tap at a point and not one that waits for them to rest.
      const box = await page.locator(".chip").nth(n).boundingBox();
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
      await (thumbs ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
    } else {
      const rest = thumbs && { x: 130, y: page.viewportSize().height - 110 };
      if (thumbs) await hand.down(1, rest.x, rest.y);
      for (let i = 0; i < 600; i++) {
        const push = await aim(to, beat);
        if (!push) break;
        if (thumbs) await hand.move(1, rest.x + push.x * 60, rest.y - push.y * 60);
        else
          await hold([
            ...(push.y > 0.38 ? ["KeyW"] : push.y < -0.38 ? ["KeyS"] : []),
            ...(push.x > 0.38 ? ["KeyD"] : push.x < -0.38 ? ["KeyA"] : []),
          ]);
        await page.waitForTimeout(16);
      }
      if (thumbs) await hand.up(1);
      else await hold([]);
    }
    await page.waitForFunction((was) => globalThis.happypath.session.state.beat !== was, beat, {
      polling: 30,
    });
    await quiet();
  };
  const step = async (...ids) => {
    for (const id of ids) await go(id);
  };
  /** Waits until the game has taken it in. */
  const changing = async (act) => {
    const was = await page.evaluate(now);
    await act();
    await page.waitForFunction(
      (w) => `${globalThis.happypath.turn} ${globalThis.happypath.mapped}` !== w,
      was,
    );
  };
  const tool = async (what) => {
    await quiet();
    await changing(() => press(page.locator(`[data-do=${what}]`)));
    await quiet();
  };
  const map = async (on = true) => {
    await tool("map");
    if ((await page.evaluate(() => globalThis.happypath.mapped)) !== on)
      throw new Error("The map does not obey");
    await page.waitForFunction(() => globalThis.happypath.eye.glide === 1);
    await page.waitForTimeout(100);
  };
  /** Pulls the end of a line to a shape, and says where the line leads then. */
  const drag = async (flow, to, still) => {
    await map();
    const box = await page.evaluate(
      ([line, id]) => {
        const g = globalThis.happypath;
        const ends = [...g.c.flows.values()].filter((f) => f.loose).map((f) => f.id);
        const b = document.querySelectorAll(".end")[ends.indexOf(line)].getBoundingClientRect();
        return {
          x: b.x + b.width / 2,
          y: b.y + b.height / 2,
          to: g.spotOf(id),
        };
      },
      [flow, to],
    );
    const { x, y } = box.to;
    if (thumbs) {
      await hand.down(1, box.x, box.y);
      for (let i = 1; i <= 6; i++)
        await hand.move(1, box.x + ((x - box.x) * i) / 6, box.y + ((y - box.y) * i) / 6);
      if (still) await picture(still);
      await hand.up(1);
      // Chrome swallows a tap that comes right after a drag.
      await page.waitForTimeout(600);
    } else {
      await page.mouse.move(box.x, box.y);
      await page.mouse.down();
      await page.mouse.move(x, y, { steps: 8 });
      if (still) await picture(still);
      await page.mouse.up();
    }
    await page.waitForTimeout(60);
    const leads = await page.evaluate((id) => globalThis.happypath.session.state.targets[id], flow);
    await map(false);
    return leads;
  };
  const expect = async (what, wanted) => {
    const is = (await state())[what];
    if (JSON.stringify(is) !== JSON.stringify(wanted))
      throw new Error(`${what} is ${JSON.stringify(is)}, not ${JSON.stringify(wanted)}`);
  };
  /** A closed gate stays closed. */
  const bump = async (to) => {
    await quiet();
    const { beat } = await state();
    for (let i = 0; i < 60; i++) {
      const push = await aim(to, beat);
      await hold([
        ...(push.y > 0.38 ? ["KeyW"] : push.y < -0.38 ? ["KeyS"] : []),
        ...(push.x > 0.38 ? ["KeyD"] : push.x < -0.38 ? ["KeyA"] : []),
      ]);
      await page.waitForTimeout(16);
    }
    await hold([]);
    await expect("beat", beat);
  };
  const main = () => press(page.locator(".sheet .main"));

  try {
    const at = `${server.resolvedUrls.local[0]}?texels=${out ? 256 : 64}${out || thumbs ? "" : "&tier=low"}`;
    await page.goto(name === "letter" ? at : `${at}&case=${name}`);
    await page.waitForFunction(() => globalThis.happypath?.world, null, { polling: 100 });
    await page.waitForFunction(
      () => !globalThis.happypath.waiting && !globalThis.happypath.shell.move,
    );
    await page.evaluate(() => (globalThis.happypath.rush = 3));
    if (name === "letter") {
      await picture("ministry");
      await press(page.locator(".stop .main"));
    }
    await page.waitForFunction(
      () => globalThis.happypath.screen === "case" && !globalThis.happypath.shell.move,
    );
    await page.waitForFunction(
      () => !globalThis.happypath.waiting && !globalThis.happypath.shell.move,
    );
    await page.waitForFunction(() => globalThis.happypath.eye.glide === 1);
    await picture("start");
    await run({
      page,
      step,
      tool,
      map,
      drag,
      bump,
      expect,
      state,
      quiet,
      picture,
      main,
      press,
      changing,
    });
    await page.locator(".sheet .seal").waitFor({ timeout: 20_000 });
    await expect("screen", "end");
    await picture("closed");
    const { beat } = await state();
    const memory = thumbs
      ? `, ${Math.round((await page.evaluate(() => window["__phone"].peak)) / 1e6)} MB at the peak`
      : "";
    console.log(
      `${name}: closed in ${beat} beats, ${Math.round((Date.now() - began) / 1000)} s${memory}`,
    );
  } catch (error) {
    const said = await page
      .locator(".voice")
      .textContent({ timeout: 500 })
      .catch(() => "");
    if (out) await picture("fault").catch(() => {});
    faults.push(
      `${name}: ${error.message.split("\n")[0]} ${JSON.stringify(await state().catch(() => 0))} ${said}`,
    );
  }
  await browser.close();
}

const WAYS = {
  letter: async ({ step, tool, drag, bump, expect, picture, main }) => {
    await step("read", "stamped");
    await picture("gate");
    if (!thumbs) await bump("carry");
    await step("back", "read");
    await expect("beat", 4);
    await step("stamped", "back");
    if ((await drag("f4", "counter", "map")) !== "counter")
      throw new Error("The line was not redrawn");
    await picture("bridge");
    await step("counter");
    await expect("bag", ["letter", "stamp"]);
    await step("read", "stamped", "carry", "which", "file", "shelf");
    await picture("wrong-end");
    await main();
    await expect("at", ["file"]);
    await tool("undo");
    await expect("at", ["which"]);
    await step("knock", "ida");
  },
  dog: async ({ step, drag, picture }) => {
    await step("pack", "whistle", "one", "call");
    await picture("call");
    await step("answer", "there", "form", "pack");
    if ((await drag("f4", "comes")) === "comes")
      throw new Error("A line crossed into the dog's pool");
    await drag("f4", "sausage");
    await step("whistle", "sausage", "one", "call", "answer");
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
  house: async ({ page, step, tool, map, expect, state, quiet, picture, press, changing }) => {
    await map();
    await changing(() => press(page.locator(".flip")));
    await picture("map");
    await map(false);
    await step("who");
    await picture("split");
    await step("photo", "bell", "locked");
    await tool("swap");
    await step("car", "path", "hall");
    await picture("too-early");
    // Anna rang too early: from her first beat on, she waits before she rings.
    await changing(() => press(page.locator(".twin0 button").nth(1)));
    await quiet();
    await expect("at", ["photo", "car"]);
    await tool("wait");
    await step("bell", "locked");
    await tool("swap");
    await step("opens", "bensigns", "both");
    if ((await state()).at.length > 1) {
      await tool("swap");
      await picture("together");
      await step("annasigns", "both");
    }
    await page.waitForFunction(() => globalThis.happypath.session.state.tokens.length === 1);
    await step("sell", "kept");
  },
};

const chosen = Object.entries(WAYS).filter(([id]) => !process.env.ONLY || process.env.ONLY === id);
const work = async () => {
  for (let next; (next = chosen.shift());) await play(...next);
};
await Promise.all(Array.from({ length: Number(process.env.PAR ?? 2) }, work));
await server.close();
for (const fault of faults) console.log(`FAIL ${fault}`);
process.exit(faults.length ? 1 : 0);
