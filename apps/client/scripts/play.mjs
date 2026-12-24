// End to end: the real server and headless browsers in one match, from the lobby to a catch.
//   cargo build --release -p server && pnpm --filter @vektor/client build
//   pnpm --filter @vektor/client play out/ [players=2] [mode=infected|king|escape] [url of the game, for the image http://host/play]
// An emulated phone with fingers: play phone out/ (phone.mjs).
// Without a url it starts target/release/server. Drawing is off except at the start and for one picture:
// software rendering is too slow to keep up with the server. Needs Playwright, like shot.mjs.
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

if (process.argv[2] === "phone") {
  await import("./phone.mjs");
  process.exit();
}
const [dir = "play", players = "2", mode = "infected", given] = process.argv.slice(2);
const out = resolve(process.env.INIT_CWD ?? ".", dir);
mkdirSync(out, { recursive: true });
const { chromium } = createRequire(import.meta.url)("playwright");
const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const names = ["Ada <b>", "Grace", "Linus", "Margaret", "Alan", "Edsger", "Barbara", "Ken"];
const PORT = 8123;
const WARM_UP = 20_000;
const url = given ?? `http://127.0.0.1:${PORT}`;
const server = given
  ? undefined
  : spawn(at("../../../target/release/server"), {
      env: { PORT: String(PORT), STATIC_DIR: at("../dist"), LOG_LEVEL: "warn" },
      stdio: "inherit",
    });
const errors = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) errors.push(what);
};

const text = (page, selector) => page.locator(selector).innerText();
const until = (page, selector, pattern, ms = 60_000) =>
  page.locator(selector).filter({ hasText: pattern }).first().waitFor({ timeout: ms });

/** Runs before the page: draws and dispatches do nothing while `window.drawing` is false. */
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

const browser = await chromium.launch({
  args: [
    "--enable-unsafe-webgpu",
    "--enable-features=Vulkan",
    "--use-vulkan=swiftshader",
    "--use-angle=swiftshader",
  ],
});
try {
  for (let i = 0; ; i++) {
    if (
      await fetch(new URL("/healthz", url))
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    if (i > 50) throw new Error("the server does not answer");
    await new Promise((done) => setTimeout(done, 200));
  }
  const pages = [];
  for (const name of names.slice(0, Number(players))) {
    const context = await browser.newContext({ viewport: { width: 640, height: 360 } });
    const page = await context.newPage();
    page.on("pageerror", (e) => errors.push(`${name}: ${e}`));
    page.on("console", (m) => m.type() === "error" && errors.push(`${name}: ${m.text()}`));
    await page.addInitScript(muteGpu);
    await page.addInitScript(
      ([n, m]) =>
        localStorage.setItem("deck9.settings", JSON.stringify({ name: n, tier: "low", mode: m })),
      [name, ["infected", "king", "escape"].indexOf(mode)],
    );
    await page.goto(`${url}/?scale=0.5&off=ao,reflections,volumetrics,taa`);
    // Shadows and probes are drawn once and kept, so let the first frames through.
    await page.locator(".menu .play").waitFor({ timeout: 120_000 });
    await page.waitForTimeout(WARM_UP);
    await page.evaluate(() => (window.drawing = false));
    await page.locator(".menu .play").click({ timeout: 120_000 });
    pages.push(page);
  }
  const [a, b] = pages;
  await a.locator(".hud .count").waitFor({ timeout: 60_000 });
  await a.screenshot({ path: join(out, "countdown.png") });
  check(/^[1-5]$/.test(await text(a, ".hud .count")), "countdown shows seconds");
  await until(
    a,
    ".hud .status",
    {
      infected: /infected|stay clean/i,
      king: /roof|crown/i,
      escape: /robbers|cops|exit/i,
    }[mode],
  );
  const list = await text(a, ".hud .players");
  check(
    names.slice(0, pages.length).every((n) => list.includes(n)),
    "the list shows every name",
  );
  check((await text(b, ".hud .players")).includes(names[0]), "the other side shows ours");

  const tag = a.locator(".hud .mark:not([hidden]) span");
  check(/\d+ m/.test(await tag.first().innerText()), `arrow: ${await tag.first().innerText()}`);
  // B brakes in sight of A; looking at it proves the lamps, the telemetry is checked elsewhere.
  await b.keyboard.down("Space");
  await a.evaluate(() => (window.drawing = true));
  await a.waitForTimeout(20_000);
  await a.screenshot({ path: join(out, "playing.png"), timeout: 120_000 });
  await a.evaluate(() => (window.drawing = false));
  await b.keyboard.up("Space");

  // The last one clean ends the match by the clock at the latest: 3 minutes.
  await Promise.all(pages.map((p, i) => p.keyboard.down(i % 2 ? "KeyD" : "KeyA")));
  await Promise.all(pages.map((p) => p.keyboard.down("KeyW")));
  await a.locator(".hud .results").waitFor({ timeout: 200_000 });
  await a.screenshot({ path: join(out, "results.png") });
  const results = await text(a, ".hud .results");
  check(
    names.slice(0, pages.length).every((n) => results.includes(n)),
    "results show every name",
  );
  await b.close();
  await until(a, ".hud .feed", /Grace left/);
  check(true, "leaving is announced by name");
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
