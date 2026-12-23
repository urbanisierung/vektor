// Stills of people without the valley, for work on them: seconds instead of half a minute.
//   node lab.mjs out.png "who=tam&view=face,body" 960x540
//   node lab.mjs out.png "place=5&hour=3&view=x:y:z:x:y:z,...", see src/places/lab.ts
//   node lab.mjs out.png "plant=0&view=near,row", see src/land/plants/lab.ts
// Several views in one load: the second is out-body.png. See src/people/lab.ts for the parameters.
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
  const complain = (text) => {
    failed = true;
    console.error(String(text).slice(0, 1500));
  };
  page.on("pageerror", complain);
  page.on("console", (m) => (m.type() === "error" ? complain(m.text()) : console.log(m.text())));
  await page.goto(`${server.resolvedUrls.local[0]}lab.html?${query}`);
  const views = (new URLSearchParams(query).get("view") ?? "body").split(",");
  for (const [i, view] of views.entries()) {
    await page.waitForFunction((n) => globalThis.drawn === n, i, { timeout: 300_000 });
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
