// The whole test by thumbs only on the emulated phone, nothing drawn; and the graphics memory it takes.
//   pnpm --filter @vektor/plumb build && pnpm --filter @vektor/plumb touch [out/]
// With a folder it takes pictures of the buttons over a black world. PORTRAIT=1 holds the phone upright.
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { preview } from "vite-plus";
import { fingers, phonePage } from "../../../packages/shell/phone.mjs";
import { launch } from "./browser.mjs";
import { playWhole } from "./whole.mjs";

const out = process.argv[2] && resolve(process.env.INIT_CWD ?? ".", process.argv[2]);
if (out) mkdirSync(out, { recursive: true });
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failures.push(what);
};
const server = await preview({ root: process.cwd(), preview: { port: 0 } });
const browser = await launch();
try {
  const page = await phonePage(browser, {
    dry: true,
    dpr: 2,
    phone: process.env.PHONE,
    landscape: !process.env.PORTRAIT,
  });
  page.setDefaultTimeout(60_000);
  page.on("pageerror", (e) => failures.push(String(e)));
  page.on("console", (m) => m.type() === "error" && failures.push(m.text()));
  await page.goto(`${server.resolvedUrls.local[0]}?tour`);
  await page.waitForFunction(() => window.tour, null, { polling: 100 });
  await page.locator(".loading").waitFor({ state: "detached" });
  let shots = 0;
  const picture = async (name) => {
    if (out)
      await page.screenshot({ path: `${out}/${String(++shots).padStart(2, "0")}-${name}.png` });
  };
  const fits = (selector) =>
    page
      .locator(selector)
      .first()
      .evaluate((el) => {
        const box = el.getBoundingClientRect();
        return (
          box.top > -1 &&
          box.left > -1 &&
          box.bottom < innerHeight + 1 &&
          box.right < innerWidth + 1
        );
      });
  await picture("menu");
  check(await fits(".tag"), "the menu fits on the screen");
  await page.getByRole("button", { name: "How to play" }).tap();
  await picture("how-to-play");
  await page.getByRole("button", { name: "Back" }).tap();
  await page.getByRole("button", { name: "Play", exact: true }).tap();
  const hand = await fingers(page);
  const size = page.viewportSize();
  const rest = [size.width * 0.18, size.height * 0.68];
  const box = await page.locator(".sticks button").first().boundingBox();
  const spot = [box.x + box.width / 2, box.y + box.height / 2];
  let down = false;
  await playWhole(
    page,
    {
      async walk(way) {
        if (way && !down) await hand.down(1, ...rest);
        if (way) await hand.move(1, rest[0] + way * 60, rest[1]);
        if (!way && down) await hand.up(1);
        down = way !== 0;
      },
      async act() {
        await hand.down(2, ...spot);
        await page.waitForTimeout(90);
        await hand.up(2);
      },
      back: () => page.getByRole("button", { name: "Step back" }).tap(),
    },
    check,
    picture,
  );
  check(await fits(".tag"), "the results fit on the screen");
  const [now, peak] = await page.evaluate(() => [
    window["__phone"].bytes / 1e6,
    window["__phone"].peak / 1e6,
  ]);
  check(
    now < 200 && peak < 250,
    `graphics memory: ${Math.round(now)} MB, ${Math.round(peak)} at the peak`,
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
