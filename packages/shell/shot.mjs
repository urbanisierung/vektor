// Renders deterministic stills of the game in the current directory with headless Chromium (software
// WebGPU works, slowly). A game's `shot` script runs it:
//   pnpm --filter @vektor/tag shot out.png "shot=plaza&ticks=30" 960x540
// Several views in one load: `shot=front,rear` writes out.png and out-rear.png.
// `hud=0` hides the display.
// Needs a built client (`build`) and Playwright, which is not a dependency of this repo.
// Exits 1 on any console error, so it also works as a smoke test.
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { preview } from "vite-plus";

const [out = "shot.png", query = "shot=chase", size = "1280x720"] = process.argv.slice(2);
const [width, height] = size.split("x").map(Number);
const { chromium } = createRequire(import.meta.url)("playwright");

const server = await preview({
  root: process.cwd(),
  preview: { port: 0 },
});
const browser = await chromium.launch({
  // This exact set: with others the GPU process dies when a WebGPU canvas is presented.
  args: [
    "--enable-unsafe-webgpu",
    "--enable-features=Vulkan",
    "--use-vulkan=swiftshader",
    "--use-angle=swiftshader",
  ],
});
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto(`${server.resolvedUrls.local[0]}?${query}`);
  if (/\bhud=0\b/.test(query)) await page.addStyleTag({ content: "#hud { display: none }" });
  const views = (new URLSearchParams(query).get("shot") ?? "").split(",");
  for (const [i, view] of views.entries()) {
    if (i > 0) await page.evaluate(() => delete document.documentElement.dataset.shot);
    await page
      .waitForSelector('html[data-shot="ready"], #fatal:not([hidden])', {
        state: "attached",
        timeout: 900_000,
      })
      .catch((e) => errors.push(String(e)));
    console.log(view, await page.evaluate(() => document.documentElement.dataset.stats));
    const path = i === 0 ? out : out.replace(/(\.\w+)$/, `-${view}$1`);
    await page.screenshot({ path: resolve(process.env.INIT_CWD ?? ".", path), timeout: 240_000 });
  }
} finally {
  await browser.close();
  await server.close();
}
if (errors.length > 0) {
  console.error(errors.slice(0, 10).join("\n"));
  process.exit(1);
}
console.log(out);
