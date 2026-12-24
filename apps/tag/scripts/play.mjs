// End to end: the real server and two headless browsers in one room of Parkour Tag, then one of them solo.
//   cargo build --release -p server && pnpm --filter @vektor/tag build
//   pnpm --filter @vektor/tag play out/
// `out/ http://host/tag/play` plays on a running image instead.
// `phone out/` plays on an emulated phone, by fingers only (phone.mjs beside this).
// Drawing is off but for the pictures: software rendering cannot keep up. Needs Playwright, like shot.mjs.
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

if (process.argv[2] === "phone") {
  await import("./phone.mjs");
  process.exit();
}

const out = resolve(process.env.INIT_CWD ?? ".", process.argv[2] ?? "play");
mkdirSync(out, { recursive: true });
const { chromium } = createRequire(import.meta.url)("playwright");
const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const given = process.argv[3];
const url = given ?? "http://127.0.0.1:8124";
const server = given
  ? undefined
  : spawn(at("../../../target/release/server"), {
      env: { PORT: "8124", STATIC_DIR: at("../dist"), LOG_LEVEL: "warn" },
      stdio: "inherit",
    });
const errors = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) errors.push(what);
};

/**
 * Runs before the page: draws and dispatches do nothing while `window.drawing` is false. What is
 * dispatched before the first draw paints the surfaces, and is let through.
 */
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

const browser = await chromium.launch({
  args: [
    "--enable-unsafe-webgpu",
    "--enable-features=Vulkan",
    "--use-vulkan=swiftshader",
    "--use-angle=swiftshader",
  ],
});
const open = async (name, query) => {
  const context = await browser.newContext({ viewport: { width: 640, height: 360 } });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(`${name}: ${e}`));
  page.on("console", (m) => m.type() === "error" && errors.push(`${name}: ${m.text()}`));
  await page.addInitScript(muteGpu);
  await page.addInitScript(
    (n) => localStorage.setItem("tag.settings", JSON.stringify({ name: n, tier: "low" })),
    name,
  );
  await page.goto(`${url}/?scale=0.5&${query}`);
  await page.locator("#hud .menu .play").waitFor({ timeout: 60_000 });
  return page;
};
const text = (page, selector) => page.locator(selector).innerText();
try {
  for (let i = 0; ; i++) {
    const ok = await fetch(new URL("/healthz", url)).then(
      (r) => r.ok,
      () => false,
    );
    if (ok) break;
    if (i > 50) throw new Error("the server does not answer");
    await new Promise((done) => setTimeout(done, 200));
  }
  const [a, b, solo] = await Promise.all([
    open("Ada <b>", ""),
    open("Grace", ""),
    open("Linus", "offline"),
  ]);
  for (const page of [a, b]) await page.getByRole("button", { name: "Online" }).click();
  for (const page of [a, b, solo]) await page.locator(".menu .play").click();

  await solo.locator(".hud .count").waitFor({ timeout: 20_000 });
  check(true, "solo: countdown");
  await a.locator(".hud .count").waitFor({ timeout: 30_000 });
  check(true, "online: countdown");
  for (const page of [a, solo])
    await page
      .locator(".hud .phase")
      .filter({ hasText: /\bIt\b|hunt/i })
      .waitFor({ timeout: 20_000 });
  const list = await text(a, ".hud .standings");
  check(list.includes("Grace"), `the list names the other: ${list.replaceAll("\n", " ")}`);
  check((await text(b, ".hud .standings")).includes("Ada <b>"), "and is not HTML");

  for (const page of [a, b, solo]) await page.keyboard.down("KeyW");
  for (let i = 0; i < 12; i++) {
    await Promise.all(
      [a, b, solo].map((p, k) =>
        p.keyboard.press(["Space", "KeyF", "ControlLeft"][(i + k) % 3], { delay: 200 }),
      ),
    );
    await a.waitForTimeout(500);
  }
  await a.keyboard.up("KeyW");
  await a.evaluate(() => (window.drawing = true));
  await a.waitForTimeout(15_000);
  await a.screenshot({ path: join(out, "online.png"), timeout: 60_000 });
  await a.evaluate(() => (window.drawing = false));
  const clock = await text(solo, ".hud .time");
  check(/^[12]:\d\d$/.test(clock), `solo: the clock runs: ${clock}`);
  await solo.keyboard.press("KeyP");
  await solo.locator(".menu.paused").waitFor({ timeout: 5000 });
  const held = await text(solo, ".hud .time").catch(() => "");
  await solo.waitForTimeout(1500);
  check((await text(solo, ".hud .time").catch(() => "")) === held, "solo: pausing stops the clock");
  await b.close();
  await a.waitForTimeout(1500);
  check(!(await text(a, ".hud .standings")).includes("Grace"), "who leaves is off the list");
} catch (error) {
  errors.push(String(error));
} finally {
  await browser.close();
  server?.kill();
}
if (errors.length > 0) {
  console.error(errors.slice(0, 10).join("\n"));
  process.exit(1);
}
