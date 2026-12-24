// End to end: the real server and two headless browsers in one online round with computer players.
//   cargo build --release -p server && pnpm --filter @vektor/heist build
//   pnpm --filter @vektor/heist play out/
// `out/ http://host/heist/play` plays on a running image instead.
// Drawing is off except for pictures: software rendering is too slow to keep up. Needs Playwright, like
// shot.mjs.
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// `play phone out/` plays on an emulated phone, with fingers only: see phone.mjs beside this.
if (process.argv[2] === "phone") {
  await import("./phone.mjs");
  process.exit(process.exitCode ?? 0);
}

const out = resolve(process.env.INIT_CWD ?? ".", process.argv[2] ?? "play");
mkdirSync(out, { recursive: true });
const { chromium } = createRequire(import.meta.url)("playwright");
const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const names = ["Ada <b>", "Grace"];
const PORT = 8124;
const given = process.argv[3];
const url = given ?? `http://127.0.0.1:${PORT}`;
const server = given
  ? undefined
  : spawn(at("../../../target/release/server"), {
      env: { PORT: String(PORT), STATIC_DIR: process.env.OUT ?? at("../dist"), LOG_LEVEL: "warn" },
      stdio: "inherit",
    });
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failures.push(what);
};

/** Runs before the page: nothing is drawn while `window.drawing` is false; frame times are kept. */
function prepare(name) {
  localStorage.setItem("heist.settings", JSON.stringify({ name, tier: "low" }));
  window.drawing = false;
  const submit = GPUQueue.prototype.submit;
  GPUQueue.prototype.submit = function (list) {
    if (window.drawing) submit.call(this, list);
  };
  const frame = window.requestAnimationFrame.bind(window);
  window.frames = [];
  window.requestAnimationFrame = (f) =>
    frame((now) => {
      const begin = performance.now();
      f(now);
      window.frames.push(performance.now() - begin);
    });
  const load = WebAssembly.instantiateStreaming;
  WebAssembly.instantiateStreaming = async (...args) => {
    const result = await load(...args);
    window.sim = result.instance.exports;
    return result;
  };
}

const state = (page) =>
  page.evaluate(() => {
    const { memory, floats, words, seat, status } = window.sim;
    const f = new Float32Array(memory.buffer, floats(), 120);
    const w = new Uint32Array(memory.buffer, words(), 20);
    const own = seat() * 20;
    return {
      seat: seat(),
      online: status() & 1,
      phase: w[0],
      left: w[1],
      roles: [0, 1, 2, 3, 4, 5].map((i) => f[i * 20]),
      pos: [f[own + 2], f[own + 3], f[own + 4]],
    };
  });
const until = async (page, done, seconds) => {
  for (let i = 0; i < seconds * 5; i++) {
    const now = await state(page);
    if (done(now)) return now;
    await page.waitForTimeout(200);
  }
  return null;
};

const browser = await chromium.launch({
  args: [
    "--enable-unsafe-webgpu",
    "--enable-features=Vulkan",
    "--use-vulkan=swiftshader",
    "--use-angle=swiftshader",
  ],
});
try {
  for (let i = 0; i < 50; i++) {
    const healthy = await fetch(new URL("/healthz", url)).then(
      (r) => r.ok,
      () => false,
    );
    if (healthy) break;
    await new Promise((done) => setTimeout(done, 200));
  }
  const pages = [];
  for (const name of names) {
    const context = await browser.newContext({ viewport: { width: 960, height: 540 } });
    const page = await context.newPage();
    page.on("pageerror", (e) => failures.push(`${name}: ${e}`));
    page.on("console", (m) => m.type() === "error" && failures.push(`${name}: ${m.text()}`));
    await page.addInitScript(prepare, name);
    await page.goto(`${url}/?scale=0.4`);
    await page.locator(".menu .online").click({ timeout: 120_000 });
    pages.push(page);
  }
  const [a, b] = pages;
  const [one, two] = await Promise.all(
    pages.map((p) => until(p, (s) => s.online && s.phase === 2, 60)),
  );
  check(one && two, "both are in a running round");
  check(one?.seat !== two?.seat, `seats ${one?.seat} and ${two?.seat}`);
  check(one?.roles.filter((r) => r === 1).length >= 2, `roles ${one?.roles}`);
  // Each page hears of a newcomer at its own time.
  let same = false;
  for (let i = 0; i < 25 && !same; i++) {
    const [x, y] = await Promise.all(pages.map(state));
    same = x.roles.join() === y.roles.join();
    if (!same) await a.waitForTimeout(200);
  }
  check(same, "both see the same roles");

  const flyer = one?.roles[one.seat] === 1 ? a : b;
  const start = (await state(flyer)).pos;
  await flyer.keyboard.down("KeyW");
  await flyer.waitForTimeout(2500);
  await flyer.keyboard.up("KeyW");
  const end = (await state(flyer)).pos;
  check(
    Math.hypot(...end.map((v, i) => v - start[i])) > 1.5,
    `flew to ${end.map((v) => v.toFixed(1))}`,
  );
  for (const [i, page] of pages.entries()) {
    const times = (await page.evaluate(() => window.frames.splice(0))).toSorted((x, y) => x - y);
    const q = (p) => times[Math.floor(times.length * p)]?.toFixed(2);
    console.log(`page ${i}: main thread ms per frame: median ${q(0.5)}, 95 % ${q(0.95)}`);
    const text = await page.locator("#hud").innerText();
    check(text.includes("Grace") || text.includes("Ada <b>"), "a player's name is on the display");
    check(
      names.every((n) => text.split(n).length < 3),
      "no name is there twice",
    );
    await page.screenshot({ path: join(out, `hud-${i}.png`), timeout: 120_000 });
  }
} finally {
  await browser.close();
  server?.kill();
}
if (failures.length > 0) {
  console.error(failures.slice(0, 10).join("\n"));
  process.exit(1);
}
