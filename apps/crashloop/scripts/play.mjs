// End to end in a headless browser: the authors' example from the pager to the postmortem, by mouse and keyboard.
//   pnpm --filter @vektor/crashloop build && pnpm --filter @vektor/crashloop play out/
// `PICTURES=0` leaves them out: each one takes minutes without a graphics card.
// Drawing is off except for the pictures: software rendering is too slow. Needs Playwright, like shot.mjs.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { preview } from "vite-plus";

const out = resolve(process.env.INIT_CWD ?? ".", process.argv[2] ?? "play");
mkdirSync(out, { recursive: true });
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
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failures.push(what);
  return ok;
};
let page;
/** Draws a few frames, and stops the clock of the page while the picture is taken. */
const picture = async (name) => {
  if (process.env.PICTURES === "0") return;
  await page.evaluate(async () => {
    window.drawing = true;
    await new Promise((done) => (window.budget = { left: 5, held: [], done }));
    await window.device?.queue.onSubmittedWorkDone();
  });
  await page.screenshot({ path: join(out, `${name}.png`), timeout: 60_000 });
  await page.evaluate(() => {
    const { held } = window.budget;
    window.drawing = false;
    window.budget = undefined;
    for (const call of held) requestAnimationFrame(call);
  });
};
/** Waits for words anywhere in a part of the page. */
const see = (words, where = "#hud", timeout = 60_000) =>
  page
    .waitForFunction(
      ([text, part]) =>
        [...document.querySelectorAll(part)].some((n) => new RegExp(text).test(n.textContent)),
      [words, where],
      { timeout, polling: 200 },
    )
    .then(() => check(true, `sees "${words}"`))
    .catch(() => check(false, `sees "${words}" in ${where}`));
const ROWS = ".machine .xterm-rows";
const type = async (line, wanted) => {
  const began = Date.now();
  await page.keyboard.type(`clear; ${line}\n`);
  const ok = await page
    .waitForFunction(
      ([text, rows]) => new RegExp(text).test(document.querySelector(rows).textContent),
      [wanted, ROWS],
      { timeout: 60_000, polling: 200 },
    )
    .then(() => true)
    .catch(() => false);
  check(ok, `${line} (${Date.now() - began} ms)`);
  if (!ok) console.log(await page.locator(ROWS).innerText());
};
/** In the editor of `kubectl edit`. */
const edit = async (line, from, to) => {
  await page.keyboard.type(`clear; ${line}\n`);
  const area = page.locator(".machine .editor textarea");
  await area.waitFor({ timeout: 60_000 });
  const text = await area.inputValue();
  check(text.includes(from), `the editor shows ${from}`);
  await area.fill(text.replace(from, to));
  await page.keyboard.press("Control+s");
  await area.waitFor({ state: "detached" });
};
try {
  page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultTimeout(15_000);
  page.on("pageerror", (e) => failures.push(String(e)));
  page.on("console", (m) => m.type() === "error" && failures.push(m.text()));
  await page.addInitScript(() => {
    window.drawing = false;
    // What is dispatched before the first draw paints the surfaces, and is let through.
    let loading = true;
    for (const [pass, methods] of [
      [GPURenderPassEncoder, ["draw", "drawIndexed", "drawIndirect", "drawIndexedIndirect"]],
      [GPUComputePassEncoder, ["dispatchWorkgroups", "dispatchWorkgroupsIndirect"]],
    ]) {
      for (const name of methods) {
        const real = pass.prototype[name];
        pass.prototype[name] = function (...args) {
          if (name.startsWith("draw")) loading = false;
          if (window.drawing || loading) real.apply(this, args);
        };
      }
    }
    const request = GPUAdapter.prototype.requestDevice;
    GPUAdapter.prototype.requestDevice = async function (...args) {
      return (window.device = await request.apply(this, args));
    };
    const next = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (call) => {
      const { budget } = window;
      if (!budget || budget.left-- > 0) return next(call);
      // The terminal asks for frames, too: every call is kept.
      budget.held.push(call);
      budget.done();
      return 0;
    };
    // A canvas picture that is never drawn keeps the browser's compositor busy: hand out a spare one.
    const current = GPUCanvasContext.prototype.getCurrentTexture;
    const configure = GPUCanvasContext.prototype.configure;
    let config;
    let spare;
    GPUCanvasContext.prototype.configure = function (c) {
      config = c;
      configure.call(this, c);
    };
    GPUCanvasContext.prototype.getCurrentTexture = function () {
      if (window.drawing) return current.call(this);
      const { width, height } = this.canvas;
      if (spare?.width !== width || spare.height !== height)
        spare = config.device.createTexture({
          size: [width, height],
          format: config.format,
          usage: config.usage ?? GPUTextureUsage.RENDER_ATTACHMENT,
        });
      return spare;
    };
  });
  await page.goto(`${server.resolvedUrls.local[0]}?tier=low&tex=64&fixed&example`);
  await page.locator("#hud .menu .play").waitFor({ timeout: 60_000 });
  // Shadows of lamps are drawn once, in the first frames. Without them the world stays black.
  await picture("menu");
  check(!(await page.locator(".quest-layer").isVisible()), "the menu hides the display");
  // By key, not by mouse: a late mouse movement would turn the player away from the desk.
  await page.locator("#hud .menu .play").press("Enter");

  // The desk is in front of the player; walk until the terminal can be used.
  await page.keyboard.down("KeyW");
  await see("use the terminal", ".quest-prompt", 90_000);
  await page.keyboard.up("KeyW");
  await picture("desk");
  await page.keyboard.press("KeyE");
  await page.locator(ROWS).waitFor({ timeout: 60_000 });
  await type("kubectl get nodes", "node-5\\s+Ready");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  check(await page.locator(".machine").isHidden(), "Esc Esc leaves the terminal");

  // Nobody else takes the pager.
  await page.keyboard.press("KeyF");
  await page
    .getByRole("button", { name: /take it/i })
    .first()
    .click({ timeout: 90_000 });
  await see("0 of 3 replicas ready", ".quest-layer");
  await picture("phone");
  await page.keyboard.press("KeyH");
  await see("Hint|not ready", ".quest-notes");

  // Bob gives the right.
  await page.locator(".phone-tab").first().click();
  await page.locator(".phone").getByText("Bob Latch").first().click();
  await page.getByRole("button", { name: /I need edit rights in console/ }).click();
  await see("I always know", ".phone", 30_000);
  await picture("bob");
  await page.keyboard.press("Escape");
  check(await page.locator(".side").isHidden(), "Esc closes the phone");

  await page.keyboard.press("KeyE");
  await page.locator(ROWS).waitFor({ timeout: 60_000 });
  // One clock for the phone and the machines; a minute may end in between.
  const [hours, minutes] = (await page.locator(".phone-time").textContent()).split(":").map(Number);
  const near = [0, 1].map((more) => {
    const at = hours * 60 + minutes + more;
    return `${String(Math.floor(at / 60) % 24).padStart(2, "0")}:${String(at % 60).padStart(2, "0")}`;
  });
  await type("date", `13 Mar 2026 (${near.join("|")}):`);
  await type("kubectl get pods -n console", "console-backend-\\S+\\s+0/1");
  await type(
    "kubectl logs -n console deploy/console-backend | grep FATAL",
    "authentication failed",
  );
  await edit(
    "kubectl edit secret console-secrets -n console",
    "SHVudGVyMg==",
    "YnV0dGVyLXNpZGUtdXA=",
  );
  await type("kubectl rollout restart deployment console-backend -n console", "restarted");
  await see("Ready, Willing, Unreachable", ".quest-layer", 90_000);
  await page.keyboard.press("F1");
  await page.waitForTimeout(500);
  await picture("terminal");
  await page.keyboard.press("F1");
  await type("kubectl get endpoints console-backend -n console", "<none>");
  await edit(
    "kubectl edit service console-backend -n console",
    "console-backand",
    "console-backend",
  );
  await see("Set the Password", ".result-screen", 90_000);
  await page.waitForTimeout(9000);
  await picture("postmortem");

  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("crashloop.save")));
  check(saved.story.done["monday-hunter"]?.hints === 1, "the result is saved");
} finally {
  await browser.close();
  await server.close();
}
if (failures.length > 0) {
  console.error(failures.slice(0, 10).join("\n"));
  process.exit(1);
}
