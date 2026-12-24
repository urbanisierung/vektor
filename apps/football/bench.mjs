// Runs `?bench` in headless Chromium (software WebGPU: it shows that the page works, not how fast it
// is) and saves the report and a picture of it: pnpm --filter @vektor/football bench out.png
// "bench=12&size=480x270&tier=low" 1280x720. Needs `build` and Playwright, like shot.mjs.
import { writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { preview } from "vite-plus";

const [out = "bench.png", query = "bench=12&size=480x270&tier=low", size = "1280x720"] =
  process.argv.slice(2);
const [width, height] = size.split("x").map(Number);
const { chromium } = createRequire(import.meta.url)("playwright");

const server = await preview({ root: process.cwd(), preview: { port: 0 } });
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
    .waitForSelector('html[data-bench="done"], #fatal:not([hidden])', {
      state: "attached",
      timeout: 900_000,
    })
    .catch((e) => errors.push(String(e)));
  const path = resolve(process.env.INIT_CWD ?? ".", out);
  const text = await page.evaluate(() => document.querySelector("[role=dialog] pre")?.textContent);
  if (text) {
    await writeFile(path.replace(/\.\w+$/, ".txt"), `${text}\n`);
    console.log(text);
  } else errors.push("no report");
  // The game goes on drawing behind the report, seconds per frame in software.
  await page.screenshot({ path, timeout: 180_000 });
} finally {
  await browser.close();
  await server.close();
}
if (errors.length > 0) {
  console.error(errors.slice(0, 10).join("\n"));
  process.exit(1);
}
