// End to end in a headless browser: start, walk from the desk to the laptop, type commands.
//   pnpm --filter @vektor/crashloop build && pnpm --filter @vektor/crashloop play out/
// Drawing is off except for the picture: software rendering is too slow. Needs Playwright, like shot.mjs.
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
};
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("pageerror", (e) => failures.push(String(e)));
  page.on("console", (m) => m.type() === "error" && failures.push(m.text()));
  await page.addInitScript(() => {
    window.drawing = false;
    const submit = GPUQueue.prototype.submit;
    GPUQueue.prototype.submit = function (list) {
      if (window.drawing) submit.call(this, list);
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
  await page.goto(`${server.resolvedUrls.local[0]}?tier=low&fixed`);
  // By key, not by mouse: a late mouse movement would turn the player away from the desk.
  await page.locator("#hud .menu .play").press("Enter", { timeout: 60_000 });
  const screen = page.locator(".machine .xterm-rows");
  // The desk is in front of the player; walk until the hint shows.
  await page.keyboard.down("KeyW");
  // Polls by time: the browser gives very few animation frames in the first half minute.
  await page.waitForFunction(
    () => /terminal/.test(document.querySelector(".hint")?.textContent),
    null,
    { timeout: 60_000, polling: 200 },
  );
  await page.keyboard.up("KeyW");
  await page.keyboard.press("KeyE");
  await screen.waitFor({ timeout: 60_000 });
  check(true, "walked to the laptop and opened it");

  const type = async (line, wanted) => {
    await page.keyboard.type(`${line}\n`);
    const began = Date.now();
    const ok = await page
      .waitForFunction(
        (text) => new RegExp(text).test(document.querySelector(".machine .xterm-rows").textContent),
        wanted,
        { timeout: 60_000, polling: 200 },
      )
      .then(() => true)
      .catch(() => false);
    check(ok, `${line} (${Date.now() - began} ms)`);
    if (!ok) console.log(await screen.innerText());
  };
  await type("kubectl get nodes", "node-5\\s+Ready");
  await type("clear; k get pods -n console", "console-backend-\\S+\\s+1/1\\s+Running");
  await type(
    "clear; k -n console set image deploy/console-backend console-backend=oops:1",
    "image updated",
  );
  await type("clear; sleep 15; k get pods -n console", "ImagePullBackOff|ErrImagePull");
  await page.evaluate(() => (window.drawing = true));
  await page.waitForTimeout(8000);
  await page.screenshot({ path: join(out, "terminal.png") });
} finally {
  await browser.close();
  await server.close();
}
if (failures.length > 0) {
  console.error(failures.slice(0, 10).join("\n"));
  process.exit(1);
}
