// An emulated phone plays Parkour Tag by fingers only: menu, settings, a round to its results, the next one.
//   pnpm --filter @vektor/tag build && pnpm --filter @vektor/tag play phone out/ [iphone-se]
// Drawing is off but for the pictures. The phone is emulated: it says nothing about a real one.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { preview } from "vite-plus";
import { phonePage } from "../../../packages/shell/phone.mjs";

/**
 * Several fingers at once, in CSS pixels. Not `fingers` of phone.mjs: there a finger lifted while
 * another stays down never lifts, as Chrome wants a touchEnd that names it.
 */
async function fingers(page) {
  const cdp = await page.context().newCDPSession(page);
  const held = new Map();
  const send = (type, touchPoints = [...held.values()]) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  return {
    async down(id, x, y) {
      held.set(id, { id, x, y });
      await send("touchStart");
    },
    async move(id, x, y) {
      held.set(id, { id, x, y });
      await send("touchMove");
    },
    async up(id) {
      const point = held.get(id);
      held.delete(id);
      await send("touchEnd", held.size > 0 ? [point] : []);
    },
  };
}

const out = resolve(process.env.INIT_CWD ?? ".", process.argv[3] ?? "play");
mkdirSync(out, { recursive: true });
const { chromium } = createRequire(import.meta.url)("playwright");
const errors = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) errors.push(what);
};

/** As in play.mjs: draws do nothing while `window.drawing` is false, but for the loading before them. */
function muteGpu() {
  window.drawing = false;
  let loading = true;
  for (const [type, methods] of [
    [GPURenderPassEncoder, ["draw", "drawIndexed", "drawIndirect", "drawIndexedIndirect"]],
    [GPUComputePassEncoder, ["dispatchWorkgroups", "dispatchWorkgroupsIndirect"]],
  ]) {
    for (const name of methods) {
      const real = type.prototype[name];
      type.prototype[name] = function (...args) {
        if (name.startsWith("draw")) loading = false;
        if (window.drawing || loading) real.apply(this, args);
      };
    }
  }
}

const server = await preview({
  root: fileURLToPath(new URL("..", import.meta.url)),
  preview: { port: 0 },
});
const browser = await chromium.launch({
  args: [
    "--enable-unsafe-webgpu",
    "--enable-features=Vulkan",
    "--use-vulkan=swiftshader",
    "--use-angle=swiftshader",
  ],
});
try {
  const page = await phonePage(browser, { phone: process.argv[4] ?? "iphone-18-pro" });
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.addInitScript(muteGpu);
  await page.goto(`${server.resolvedUrls.local[0]}?offline&scale=0.5`);
  await page.locator("#hud .menu .play").waitFor({ timeout: 120_000 });
  const finger = await fingers(page);
  const { width, height } = page.viewportSize();

  const centre = async (selector) => {
    const box = await page.locator(selector).boundingBox();
    if (!box) throw new Error(`${selector} is not on screen`);
    return [box.x + box.width / 2, box.y + box.height / 2];
  };
  const tap = async (selector) => {
    await page.$eval(selector, (e) => e.scrollIntoView({ block: "nearest" }));
    await finger.down(9, ...(await centre(selector)));
    await finger.up(9);
  };
  const picture = async (name) => {
    await page.evaluate(() => (window.drawing = true));
    await page.waitForTimeout(8000);
    await page.screenshot({ path: join(out, `${name}.png`), timeout: 600_000 });
    await page.evaluate(() => (window.drawing = false));
  };
  /** Visible buttons of the menu or the pad that a thumb would miss. */
  const small = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("#hud :is(button, select, input:not([type=checkbox]))")]
        .filter((e) => e.checkVisibility())
        .map((e) => [e.className || e.textContent, e.getBoundingClientRect()])
        .filter(([, r]) => r.width < 44 || r.height < 44)
        .map(([name, r]) => `${name} ${Math.round(r.width)}x${Math.round(r.height)}`),
    );
  const shown = (selector) => page.locator(selector).isVisible();

  await picture("menu");
  check((await small()).length === 0, `menu buttons are large enough ${await small()}`);
  await tap('.menu [data-tab="help"]');
  check(await shown(".menu .by-touch"), "help names the stick");
  check(!(await shown(".menu .by-key")), "and no keys");
  check(!(await shown('.menu [data-tab="keys"]')), "no key bindings on a phone");
  await tap('.menu [data-tab="settings"]');
  check(await shown(".menu .padsize"), "size of the controls is a setting");
  check((await page.locator('.tier [value="phone"]').count()) === 1, "quality offers Phone");
  check((await small()).length === 0, `settings are large enough ${await small()}`);
  await page.$eval(".padhand", (e) => e.scrollIntoView({ block: "nearest" }));
  await picture("settings");
  await tap('.menu [data-tab="match"]');
  await tap(".menu .play");
  await page.locator(".hud .count").waitFor({ timeout: 30_000 });
  check(true, "a finger starts the round");
  await page
    .locator(".hud .phase")
    .filter({ hasText: /\bIt\b|hunt/i })
    .waitFor({ timeout: 30_000 });

  // Left thumb runs, right thumb jumps and turns by the same touch.
  const stickAt = [130, height - 90];
  await finger.down(1, ...stickAt);
  await finger.move(1, stickAt[0], stickAt[1] - 60);
  const jump = await centre(".pad-hold.jump");
  await finger.down(2, ...jump);
  check(await shown(".pad-hold.jump.down"), "jump is held");
  for (let i = 1; i <= 8; i++) await finger.move(2, jump[0] - i * 12, jump[1]);
  check((await page.locator(".pad-move.down").count()) === 1, "while the stick is held");
  await picture("run");
  await finger.up(2);
  check((await page.locator(".pad-hold.jump.down").count()) === 0, "jump lets go");
  check((await page.locator(".pad-move.down").count()) === 1, "and the stick stays");
  for (let i = 0; i < 12; i++) {
    const name = ["jump", "jump", "crouch", "lunge"][i % 4];
    const at = await centre(`.pad-hold.${name}`);
    await finger.down(2, ...at);
    await page.waitForTimeout(250);
    await finger.move(2, at[0] + (i % 2 ? 40 : -40), at[1]);
    await finger.up(2);
    await page.waitForTimeout(250);
  }
  await finger.up(1);

  await tap(".pad-tap.pause");
  check(await shown(".menu.paused"), "the pause button pauses");
  await picture("pause");
  const held = await page.locator(".hud .time").textContent();
  await page.waitForTimeout(1500);
  check((await page.locator(".hud .time").textContent()) === held, "the clock stands still");
  await tap('.menu [data-tab="settings"]');
  await page.locator(".padhand").selectOption("left");
  await page.locator(".padsize").selectOption("large");
  await tap(".menu .play");
  check((await centre(".pad-hold.jump"))[0] < width / 2, "the buttons change hands at once");
  await picture("left-large");

  // Another app comes to the front.
  const visibility = (state) =>
    page.evaluate((s) => {
      Object.defineProperty(document, "visibilityState", { value: s, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    }, state);
  await visibility("hidden");
  check(await shown(".menu.paused"), "leaving the tab pauses");
  await visibility("visible");
  await tap(".menu .play");

  await page.locator(".hud .results").waitFor({ timeout: 420_000 });
  check(true, "the round ends in its results");
  await picture("results");
  await page.locator(".hud .count").waitFor({ timeout: 60_000 });
  check(true, "and the next round counts down");
  await tap(".pad-tap.pause");
  await tap(".menu .quit");
  check(await shown('.menu [data-tab="match"]'), "back to the title by finger");
  await tap(".menu .play");
  await page.locator(".hud .count").waitFor({ timeout: 30_000 });
  check(true, "and a new match from there");
} catch (error) {
  errors.push(String(error));
} finally {
  await browser.close();
  await server.close();
}
if (errors.length > 0) {
  console.error(errors.slice(0, 10).join("\n"));
  process.exitCode = 1;
}
