// Renders one deterministic still with headless Chromium (software WebGPU works, slowly).
//   pnpm --filter @vektor/client shot out.png "shot=roof&ticks=90"
// Needs a built client (`pnpm build`) and Playwright, which is not a dependency of this repo.
// Exits 1 on any console error, so it also works as a smoke test.
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { preview } from "vite-plus";

const [out = "shot.png", query = "shot=chase", size = "1280x720"] = process.argv.slice(2);
const [width, height] = size.split("x").map(Number);
const { chromium } = createRequire(import.meta.url)("playwright");

const server = await preview({
  root: fileURLToPath(new URL("..", import.meta.url)),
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
  await page
    .waitForSelector('html[data-shot="ready"], #fatal:not([hidden])', {
      state: "attached",
      timeout: 900_000,
    })
    .catch((e) => errors.push(String(e)));
  await page.screenshot({ path: resolve(process.env.INIT_CWD ?? ".", out) });
} finally {
  await browser.close();
  await server.close();
}
if (errors.length > 0) {
  console.error(errors.slice(0, 10).join("\n"));
  process.exit(1);
}
console.log(out);
