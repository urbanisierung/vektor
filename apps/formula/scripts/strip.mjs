// The director's race as sheets of small stills, from one page load:
//   node scripts/strip.mjs out/ [from] [to] [every] ["query"]     seconds on the tape; needs `build`
// Writes out/strip-1.jpg and so on, 5 x 6 stills each, every one with its second, camera and car. `query` default "laps=3"; the
// ticks follow from `to`. About 5 s a still in software: ask for a part. Exits 1 on an error in the page.
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { preview } from "vite-plus";

const [dir = "strips", from = "0", to = "60", every = "2", more = "laps=3"] = process.argv.slice(2);
const [WIDE, HIGH, COLUMNS, ROWS] = [480, 270, 5, 6];
const times = [];
for (let t = Number(from); t < Number(to); t += Number(every)) times.push(Math.round(t * 10) / 10);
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
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: WIDE, height: HIGH } });
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  const views = times.map((t) => `own@tv:${t}`).join(",");
  const ticks = Math.ceil((Number(to) + 1) * 60);
  await page.goto(
    `${server.resolvedUrls.local[0]}?watch&settle=3&texels=64&tier=low&ticks=${ticks}&${more}&shot=${views}`,
  );
  await page.addStyleTag({ content: "#hud { display: none }" });
  await mkdir(dir, { recursive: true });
  const sheet = await browser.newPage({
    viewport: { width: (WIDE * COLUMNS) / 1.5, height: (HIGH * ROWS) / 1.5 },
    deviceScaleFactor: 1.5,
  });
  let cells = [];
  let n = 0;
  const flush = async () => {
    if (cells.length === 0) return;
    await sheet.setContent(
      `<style>body{margin:0;background:#000;display:grid;grid-template-columns:repeat(${COLUMNS},1fr)}div{position:relative}img{width:100%;display:block}p{position:absolute;left:0;top:0;margin:0;padding:1px 4px;font:11px sans-serif;color:#fff;background:#000a}</style>${cells.join("")}`,
    );
    const jpg = await sheet.screenshot({ type: "jpeg", quality: 82 });
    await writeFile(resolve(dir, `strip-${++n}.jpg`), jpg);
    console.log(resolve(dir, `strip-${n}.jpg`));
    cells = [];
  };
  for (const [i, t] of times.entries()) {
    if (i > 0) await page.evaluate(() => delete document.documentElement.dataset.shot);
    await page.waitForSelector('html[data-shot="ready"], #fatal:not([hidden])', {
      state: "attached",
      timeout: 900_000,
    });
    const film = await page.evaluate(() => document.documentElement.dataset.film);
    const png = (await page.screenshot({ type: "jpeg", quality: 85 })).toString("base64");
    cells.push(`<div><img src="data:image/jpeg;base64,${png}"><p>${t} s ${film}</p></div>`);
    if (cells.length === COLUMNS * ROWS) await flush();
  }
  await flush();
} finally {
  await browser.close();
  await server.close();
}
if (errors.length > 0) {
  console.error(errors.slice(0, 10).join("\n"));
  process.exit(1);
}
