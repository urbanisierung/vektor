// A game's lesson in the real page, headless, in about a minute: does it open, does the first step end when the player does it, can one
// get to its end and into the game, and does the page of keys work. From a built app's directory:
//   node ../../packages/shell/learn.mjs [out/] [phone|upright]
// FIRST="KeyW+KeyD" is held until the first step is over (nothing: it is skipped); QUERY more for the address;
// STEPS=1 a picture of every step instead of the first one. Pictures only with a folder; else nothing is drawn.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { preview } from "vite-plus";
import { phonePage } from "./phone.mjs";

const args = process.argv.slice(2);
const upright = args.includes("upright");
const phone = upright || args.includes("phone");
const folder = args.find((a) => a !== "phone" && a !== "upright");
const out = folder && resolve(process.env.INIT_CWD ?? ".", folder);
if (out) mkdirSync(out, { recursive: true });
const { FIRST = "", QUERY = "", STEPS } = process.env;
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failures.push(what);
};

/** Runs in the page before its scripts: draws only while `window.drawing`, or while it still loads. */
function mute() {
  window.drawing = false;
  for (const [pass, methods] of [
    [GPURenderPassEncoder, ["draw", "drawIndexed", "drawIndirect", "drawIndexedIndirect"]],
    [GPUComputePassEncoder, ["dispatchWorkgroups", "dispatchWorkgroupsIndirect"]],
  ])
    for (const name of methods) {
      const real = pass.prototype[name];
      pass.prototype[name] = function (...a) {
        if (window.drawing) real.apply(this, a);
      };
    }
}

const { chromium } = createRequire(import.meta.url)("playwright");
const server = await preview({ root: process.cwd(), preview: { port: 0 } });
const browser = await chromium.launch({
  args: [
    "--enable-unsafe-webgpu",
    "--enable-features=Vulkan",
    "--use-vulkan=swiftshader",
    "--use-angle=swiftshader",
  ],
});
try {
  const page = phone
    ? await phonePage(browser, { landscape: !upright })
    : await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.setDefaultTimeout(60_000);
  page.on("pageerror", (e) => failures.push(String(e)));
  page.on("console", (m) => m.type() === "error" && failures.push(m.text()));
  await page.addInitScript(mute);
  const picture = async (name) => {
    if (!out) return;
    await page.evaluate(async () => {
      window.drawing = true;
      for (let k = 0; k < 2; k++) await new Promise(requestAnimationFrame);
    });
    // In software a full town takes seconds a frame, and the picture waits for some of them.
    await page.screenshot({
      path: `${out}/${name}${upright ? "-upright" : phone ? "-phone" : ""}.png`,
      timeout: 240_000,
    });
    await page.evaluate(() => (window.drawing = false));
  };
  await page.goto(
    `${server.resolvedUrls.local[0]}?offline&learn&tier=${phone ? "phone" : "low"}&${QUERY}`,
  );
  const coach = page.locator(".coach");
  await coach.waitFor({ state: "attached" });
  await page.waitForFunction(
    () => !document.querySelector(":is(#start, #loading):not([hidden])"),
    null,
    { polling: 200 },
  );
  if (upright) {
    const anyway = page.getByRole("button", { name: "Play upright anyway" });
    await anyway.tap({ timeout: 5000 }).catch(() => undefined); // not every game asks
  }
  await coach.waitFor();
  const count = coach.locator("header small");
  const title = () => coach.locator("header b").innerText();
  const at = async () => Number((await count.innerText()).split(" ")[0] || Infinity);
  const steps = Number((await count.innerText()).split(" ").at(-1));
  check(steps > 2, `the lesson opens: ${steps} steps, "${await title()}"`);
  await picture("01");
  if (FIRST && !phone) {
    const keys = FIRST.split("+");
    for (const key of keys) await page.keyboard.down(key);
    await page
      .waitForFunction(
        () => !document.querySelector(".coach header small").textContent.startsWith("1 "),
        null,
        { timeout: 40_000 },
      )
      .catch(() => undefined);
    for (const key of keys) await page.keyboard.up(key);
    check((await at()) > 1, "the first step is over once its keys are used");
  }
  if (!phone) {
    await page.keyboard.press("?");
    const card = page.locator(".coach-keys");
    check(await card.isVisible(), "? opens the page of keys");
    await picture("keys");
    await page.keyboard.press("Escape");
    check(!(await card.isVisible()), "Escape closes it");
    await coach.waitFor();
    check(true, "and the lesson goes on");
  }
  const skip = coach.locator(".coach-skip");
  for (let i = await at(); i <= steps; i = await at()) {
    if (STEPS && i > 1) await picture(String(i).padStart(2, "0"));
    if (phone) await skip.tap();
    else await page.keyboard.press("Enter");
    if ((await at()) === i) {
      check(false, `step ${i} can be skipped`);
      break;
    }
  }
  check(await coach.evaluate((e) => e.classList.contains("over")), "it can be skipped to its end");
  await picture("end");
  if (phone) await skip.tap();
  else await page.keyboard.press("Enter");
  await coach.waitFor({ state: "detached" });
  check(true, "and the game begins");
} finally {
  await browser.close();
  server.httpServer.close();
}
for (const f of failures) console.log(`FAIL ${f}`);
process.exit(failures.length ? 1 : 0);
