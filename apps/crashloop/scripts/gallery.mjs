// Renders src/props/gallery.ts to a picture, see there. Exits 1 on any error in the page.
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { createServer } from "vite-plus";

const [out = "gallery.png", query = "draw=", size = "1400x900"] = process.argv.slice(2);
const [width, height] = size.split("x").map(Number);
const { chromium } = createRequire(import.meta.url)("playwright");
const root = resolve(import.meta.dirname, "..");
const server = await createServer({
  root,
  cacheDir: `/tmp/gallery-${process.pid}`,
  server: { port: 0, hmr: false },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch({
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
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(`${server.resolvedUrls.local[0]}gallery.html?${query}`);
  await page
    .waitForSelector('html[data-shot="ready"]', { state: "attached", timeout: 120_000 })
    .catch((e) => errors.push(String(e)));
  await page.screenshot({ path: resolve(out) });
} finally {
  await browser.close();
  await server.close();
}
if (errors.length > 0) {
  console.error(errors.slice(0, 5).join("\n"));
  process.exit(1);
}
console.log(out);
