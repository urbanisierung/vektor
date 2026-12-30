// The whole test in a headless browser by real keys: menu, a wrong try, a step back, a break, the lamp, results, once more.
//   pnpm --filter @vektor/plumb build && pnpm --filter @vektor/plumb play [out/]
// Drawn are only its pictures, and those only with a folder to put them in: software rendering is slow.
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { preview } from "vite-plus";
import { launch, mute } from "./browser.mjs";
import { playWhole } from "./whole.mjs";

const out = process.argv[2] && resolve(process.env.INIT_CWD ?? ".", process.argv[2]);
if (out) mkdirSync(out, { recursive: true });
const [width, height] = (process.env.SIZE ?? "960x540").split("x").map(Number);
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failures.push(what);
};
const server = await preview({ root: process.cwd(), preview: { port: 0 } });
const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(60_000);
  page.on("pageerror", (e) => failures.push(String(e)));
  page.on("console", (m) => m.type() === "error" && failures.push(m.text()));
  await page.addInitScript(mute);
  await page.goto(`${server.resolvedUrls.local[0]}?tour${out ? "" : "&tier=low"}&texels=${process.env.TEXELS ?? 64}`); // prettier-ignore
  await page.waitForFunction(() => window.tour, null, { polling: 100, timeout: 120_000 });
  await page.locator(".loading").waitFor({ state: "detached" });
  let shots = 0;
  const picture = async (name) => {
    if (!out) return;
    await page.evaluate(async () => {
      const { session } = window.tour;
      session.hold = true;
      window.drawing = true;
      for (let k = 0; k < 4; k++) await new Promise(requestAnimationFrame);
      session.hold = false;
    });
    await page.screenshot({ path: `${out}/${String(++shots).padStart(2, "0")}-${name}.png` });
    await page.evaluate(() => (window.drawing = false));
  };
  await picture("menu");
  await page.getByRole("button", { name: "How to play" }).click();
  await picture("how-to-play");
  await page.getByRole("button", { name: "Back" }).click();
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await page.keyboard.press("Escape");
  check(await page.locator(".menu").isVisible(), "Escape makes a break");
  await page.keyboard.press("Escape");
  check(!(await page.locator(".menu").isVisible()), "and ends it");
  let held = null;
  await playWhole(
    page,
    {
      async walk(way) {
        const key = way ? (way > 0 ? "KeyD" : "KeyA") : null;
        if (held && held !== key) await page.keyboard.up(held);
        if (key && held !== key) await page.keyboard.down(key);
        held = key;
      },
      act: () => page.keyboard.press("Space", { delay: 90 }),
      back: () => page.keyboard.press("KeyR"),
    },
    check,
    picture,
  );
  await page.getByRole("button", { name: "Once more" }).click();
  await page.waitForTimeout(300);
  check(
    await page.evaluate(() => window.tour.game.world.on === 0 && !window.tour.game.world.done),
    "once more begins at the beginning",
  );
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
