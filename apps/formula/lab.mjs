// Stills of cars without a circuit, for work on them, in half a minute. Parameters: src/cars/lab.ts
//   node lab.mjs out.png "cars=0,1&view=front,rear" 960x540
// Several views in one load: the second is out-body.png.
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { createServer } from "vite-plus";

const [out = "lab.png", query = "", size = "960x540"] = process.argv.slice(2);
const [width, height] = size.split("x").map(Number);
const { chromium } = createRequire(import.meta.url)("playwright");
const server = await createServer({
  root: fileURLToPath(new URL(".", import.meta.url)),
  server: { port: 0, hmr: false, watch: null },
  logLevel: "error",
});
await server.listen();
// The flags of packages/shell/shot.mjs.
const browser = await chromium.launch({
  args: [
    "--enable-unsafe-webgpu",
    "--enable-features=Vulkan",
    "--use-vulkan=swiftshader",
    "--use-angle=swiftshader",
  ],
});
let failed = false;
try {
  const page = await browser.newPage({ viewport: { width, height } });
  let give;
  const broken = new Promise((_, no) => (give = no));
  broken.catch(() => {});
  const complain = (text) => {
    failed = true;
    setTimeout(give, 500, new Error("the page has failed"));
    console.error(String(text).slice(0, 1500));
  };
  page.on("pageerror", complain);
  page.on("console", (m) => (m.type() === "error" ? complain(m.text()) : console.log(m.text())));
  await page.goto(`${server.resolvedUrls.local[0]}${process.env.PAGE ?? "lab.html"}?${query}`);
  const views = (new URLSearchParams(query).get("view") ?? "front").split(",");
  for (const [i, view] of views.entries()) {
    await Promise.race([
      page.waitForFunction((n) => globalThis.drawn === n, i, { timeout: 200_000 }),
      broken,
    ]);
    await page.screenshot({
      path: i === 0 ? out : out.replace(/(\.\w+)$/, `-${view.replaceAll(":", "_")}$1`),
    });
    await page.evaluate(() => globalThis.next());
  }
} finally {
  await browser.close();
  await server.close();
}
if (failed) process.exit(1);
