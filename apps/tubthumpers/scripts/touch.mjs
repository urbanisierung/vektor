// By thumbs only on an emulated phone, and really drawn: the menu, a match, the stick, the buttons.
//   pnpm --filter @vektor/tubthumpers build && pnpm --filter @vektor/tubthumpers touch [out/] [landscape]
// Some minutes: software rendering is slow.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { preview } from "vite-plus";
import { launch } from "./browser.mjs";

const { devices } = createRequire(import.meta.url)("playwright");
const kind = process.argv.includes("landscape") ? "landscape" : "phone";
const folder = process.argv.slice(2).find((a) => a !== "landscape");
const out = folder && resolve(process.env.INIT_CWD ?? ".", folder);
if (out) mkdirSync(out, { recursive: true });
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failures.push(what);
};
const server = await preview({ root: process.cwd(), preview: { port: 0 } });
const browser = await launch();
try {
  const context = await browser.newContext({ ...devices[`iPhone 13${kind === "landscape" ? " landscape" : ""}`], deviceScaleFactor: 1 }); // prettier-ignore
  const page = await context.newPage();
  page.setDefaultTimeout(150_000);
  page.on("pageerror", (e) => failures.push(String(e)));
  page.on("console", (m) => m.type() === "error" && failures.push(m.text()));
  await page.goto(`${server.resolvedUrls.local[0]}?tour&fixed&texels=64`);
  await page.waitForFunction(() => window.tour, null, { polling: 200, timeout: 200_000 });
  await page.locator(".loading").waitFor({ state: "detached" });
  if (kind === "phone") await page.getByRole("button", { name: "Play upright anyway" }).tap();
  const world = (read) =>
    page.evaluate((code) => new Function("w", `return ${code}`)(window.tour.sim.world), read);
  const until = (code) =>
    page.waitForFunction((c) => new Function("w", `return ${c}`)(window.tour.sim.world), code, { polling: 50 }); // prettier-ignore
  let shots = 0;
  const picture = async (name) => {
    if (!out) return;
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/${kind}-${++shots}-${name}.png` });
  };
  await picture("menu");
  await page.getByRole("button", { name: "Set sail" }).tap();
  await until("w.setup.seconds === 120 && w.phase === 'play'");
  const [x, z] = await world("[w.boats[0].x, w.boats[0].z]");
  const client = await context.newCDPSession(page);
  const { width, height } = page.viewportSize();
  const touch = (type, dx, dy) =>
    client.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x: width * 0.22 + dx, y: height * 0.8 + dy }],
    });
  await touch("touchStart", 0, 0);
  await touch("touchMove", 0, -45);
  await until("w.boats[0].speed > 4");
  await touch("touchEnd");
  check((await world(`Math.hypot(w.boats[0].x - ${x}, w.boats[0].z - ${z})`)) > 0.5, "the thumb sails"); // prettier-ignore
  await picture("match");
  const hold = async (name, code) => {
    const box = await page.locator(".pad-hold", { hasText: name }).boundingBox();
    const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at] });
    await until(code);
    await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    check(true, `${name} works`);
  };
  await hold("Hop", "!w.boats[0].held");
  await until("w.boats[0].held && w.phase === 'play'");
  await hold("Foam", "w.boats[0].boosting");
  await until("w.boats[0].rest === 0 && w.phase === 'play'");
  await hold("Thump", "w.boats[0].rest > 0");
  await page.getByRole("button", { name: "Pause" }).tap();
  await page.getByRole("button", { name: "Leave the match" }).tap();
  await page.getByRole("button", { name: "Boathouse" }).tap();
  await picture("boathouse");
} catch (e) {
  failures.push(String(e));
} finally {
  await browser.close();
  await server.close();
}
if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}
