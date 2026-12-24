// An emulated phone plays solo with fingers only: menu, a match, pause, results and into the next match.
//   pnpm --filter @vektor/client build && pnpm --filter @vektor/client play phone out/
// On the way every screen is measured: buttons 44 px and 8 px apart, text 12 px, nothing over anything
// else or off the screen. Selects are set directly: a headless browser has no picker to touch.
// Drawing is off except for the pictures, as software rendering is slow. Needs Playwright, like shot.mjs.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { preview } from "vite-plus";
import { fingers, phonePage } from "../../../packages/shell/phone.mjs";

const out = resolve(process.env.INIT_CWD ?? ".", process.argv[3] ?? "play-phone");
mkdirSync(out, { recursive: true });
const { chromium } = createRequire(import.meta.url)("playwright");
const SIDEWAYS = [
  [667, 375],
  [874, 402],
  [956, 440],
];

const errors = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) errors.push(what);
};

/** Draws and dispatches do nothing while `window.drawing` is false. */
function muteGpu() {
  window.drawing = true;
  for (const [type, methods] of [
    [GPURenderPassEncoder, ["draw", "drawIndexed", "drawIndirect", "drawIndexedIndirect"]],
    [GPUComputePassEncoder, ["dispatchWorkgroups", "dispatchWorkgroupsIndirect"]],
  ]) {
    for (const name of methods) {
      const real = type.prototype[name];
      type.prototype[name] = function (...args) {
        if (window.drawing) real.apply(this, args);
      };
    }
  }
}

/** Runs in the page before the game: the space between two boxes, below zero where they overlap. */
function gapTool() {
  window.gap = (a, b) =>
    Math.max(a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom);
}

// Its helpers have to stand inside it.
/* oxlint-disable unicorn/consistent-function-scoping */
/** Runs in the page: what is wrong with the layout on screen now. */
function faults() {
  const { gap } = window;
  const seen = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const menu = document.querySelector("#hud.in-menu .menu");
  const found = [];
  const name = (e) => e.textContent.trim().slice(0, 20) || e.getAttribute("class");
  const boxes = (selector) =>
    [...document.querySelectorAll(selector)]
      .filter(seen)
      .map((e) => [name(e), e.getBoundingClientRect()])
      .filter(([, r]) => r.width > 0);
  const touch = boxes(menu ? ".menu :is(button, select, input)" : ".touchpad button");
  const shown = menu
    ? []
    : boxes(
        ".touchpad .steer span, .hud :is(.clock, .drift, .players, .feed li, .results, .gauge)",
      );
  for (const [i, [a, r]] of touch.entries()) {
    if (r.width < 43.5 || r.height < 43.5)
      found.push(`small: ${a} ${r.width.toFixed()}x${r.height.toFixed()}`);
    for (const [b, s] of touch.slice(i + 1))
      if (gap(r, s) < 7.5) found.push(`close: ${a} / ${b} ${gap(r, s).toFixed()}`);
    for (const [b, s] of shown) if (gap(r, s) < 0) found.push(`covered: ${b} by ${a}`);
  }
  for (const [a, r] of menu ? touch : [...touch, ...shown]) {
    // A menu scrolls, so only its width has to fit.
    if (r.left < -1 || r.right > innerWidth + 1) found.push(`off the side: ${a}`);
    if (!menu && (r.top < -1 || r.bottom > innerHeight + 1)) found.push(`off the screen: ${a}`);
  }
  for (const e of document.querySelectorAll("#hud *")) {
    const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!own || e.tagName === "OPTION" || !seen(e)) continue;
    const px = parseFloat(getComputedStyle(e).fontSize) * (e.closest(".gauge") ? 0.55 : 1);
    if (px < 11.9) found.push(`text ${px.toFixed(1)}px: ${name(e)}`);
  }
  return found;
}

/* oxlint-enable unicorn/consistent-function-scoping */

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
  const page = await phonePage(browser, { phone: "iphone-18-pro" });
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.addInitScript(muteGpu);
  await page.addInitScript(gapTool);
  const hand = await fingers(page);
  const home = page.viewportSize();

  const middle = async (selector) => {
    const at = page.locator(selector);
    await at.scrollIntoViewIfNeeded({ timeout: 120_000 });
    const box = await at.boundingBox();
    return [box.x + box.width / 2, box.y + box.height / 2];
  };
  const tap = async (selector) => {
    await hand.down(9, ...(await middle(selector)));
    await hand.up(9);
  };
  const picture = async (file) => {
    await page.evaluate(() => (window.drawing = true));
    await page.waitForTimeout(4000);
    await page.screenshot({ path: join(out, file), timeout: 180_000 });
    await page.evaluate(() => (window.drawing = false));
  };
  const measure = async (what, sizes = SIDEWAYS, pads = [[]]) => {
    const found = [];
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      for (const [size, side] of pads) {
        if (size)
          await page.evaluate(
            (pad) => Object.assign(document.querySelector(".touchpad").dataset, pad),
            { size, hand: side },
          );
        await page.waitForTimeout(300);
        for (const fault of await page.evaluate(faults))
          found.push(`${width}x${height} ${size ?? ""} ${side ?? ""} ${fault}`);
      }
    }
    await page.setViewportSize(home);
    check(found.length === 0, `${what} fits${found.length ? `:\n  ${found.join("\n  ")}` : ""}`);
  };
  const PADS = ["medium", "large", "small"].flatMap((s) => [
    [s, "right"],
    [s, "left"],
  ]);

  await page.goto(`${server.resolvedUrls.local[0]}?offline&scale=0.25`);
  await page.locator(".menu .play").waitFor({ timeout: 180_000 });
  await picture("menu.png");
  await page.evaluate(() => (window.drawing = false));
  await measure("menu", [...SIDEWAYS, [402, 874]]);
  check(
    (await page.locator(".menu .tier option[value=phone]").count()) === 1,
    "Phone is a quality on a phone",
  );
  check(await page.locator(".menu .size").isVisible(), "the menu offers the controls size");
  await page.locator(".menu .size").selectOption("large");
  await page.locator(".menu .hand").selectOption("left");
  const pad = () => page.evaluate(() => ({ ...document.querySelector(".touchpad").dataset }));
  check(
    (await pad()).size === "large" && (await pad()).hand === "left",
    "the choice reaches the pad",
  );
  check(
    /steer.*left|right to steer/i.test(await page.locator(".menu .touch").innerText()),
    "the words follow the hand",
  );
  await page.locator(".menu .size").selectOption("medium");
  await page.locator(".menu .hand").selectOption("right");

  await tap(".menu .play");
  await page.locator(".hud .count").waitFor({ timeout: 60_000 });
  check(true, "a tap on Play starts the countdown");
  const status = page.locator(".hud .status");
  await status.filter({ hasText: /infected|stay clean/i }).waitFor({ timeout: 90_000 });

  // A thumb on the steering, one on the gas that rolls onto boost.
  const [gx, gy] = await middle('[data-hold="gas"]');
  await hand.down(1, 130, home.height - 90);
  await hand.move(1, 165, home.height - 90);
  await hand.down(2, gx, gy);
  await page.waitForFunction(
    () => Number(document.querySelector(".hud .speed").textContent) > 20,
    null,
    { timeout: 60_000 },
  );
  check(true, "the car drives under two thumbs");
  await hand.move(2, ...(await middle('[data-hold="boost"]')));
  // Moves arrive with the next frame.
  const rolled = await page
    .waitForFunction(
      () =>
        document.querySelector('[data-hold="gas"].down') &&
        document.querySelector('[data-hold="boost"].down'),
      null,
      { timeout: 10_000 },
    )
    .then(
      () => true,
      () => false,
    );
  check(rolled, "the gas thumb rolls onto boost and keeps the gas");
  await hand.move(2, gx, gy);
  await picture("driving.png");
  await hand.up(1);
  await hand.up(2);
  await measure("driving", SIDEWAYS, PADS);
  await page.evaluate(() =>
    Object.assign(document.querySelector(".touchpad").dataset, { size: "medium", hand: "right" }),
  );

  await tap(".touchpad .pause");
  await page.locator(".menu .play").filter({ hasText: "Resume" }).waitFor();
  check(true, "Pause opens the menu");
  await measure("pause menu");
  await tap(".menu .play");
  await page.locator(".menu").waitFor({ state: "hidden" });
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
    delete document.visibilityState;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  check(await page.locator(".menu .play").isVisible(), "leaving the tab pauses");
  await tap(".menu .play");

  // Flat out in circles until the match is decided.
  await hand.down(2, gx, gy);
  await hand.down(1, 130, home.height - 90);
  await hand.move(1, 175, home.height - 90);
  await page.locator(".hud .results").waitFor({ timeout: 900_000 });
  check(true, "the match reaches its results");
  await hand.up(1);
  await hand.up(2);
  await picture("results.png");
  // The count to the next match runs on, so the sizes are few.
  await measure("results", SIDEWAYS, [["medium", "right"]]);
  await page.locator(".hud .count").waitFor({ timeout: 90_000 });
  check(true, "the next match begins by itself");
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
