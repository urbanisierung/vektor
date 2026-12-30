// The hero alone on a plain floor, many poses in one picture, see src/scene/hero/lab.ts:
//   node lab.mjs out.png "pose=stand,run@0.5,run@0.6,jump,dash&turn=0" 1280x640
import { fileURLToPath } from "node:url";
import { createServer } from "vite-plus";
import { launch } from "./scripts/browser.mjs";

const [out = "lab.png", query = "", size = "1280x640"] = process.argv.slice(2);
const [width, height] = size.split("x").map(Number);
const server = await createServer({
  root: fileURLToPath(new URL(".", import.meta.url)),
  server: { port: 0, hmr: false, watch: null },
  logLevel: "error",
});
await server.listen();
const browser = await launch();
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => (m.type() === "error" ? errors.push(m.text()) : console.log(m.text())));
  await page.goto(`${server.resolvedUrls.local[0]}lab.html?${query}`);
  await page.waitForFunction(() => globalThis.drawn, null, { timeout: 240_000 });
  await page.screenshot({ path: out });
} finally {
  await browser.close();
  await server.close();
}
if (errors.length > 0) {
  console.error(errors.join("\n").slice(0, 3000));
  process.exit(1);
}
