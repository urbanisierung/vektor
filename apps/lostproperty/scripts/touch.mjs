// By fingers only on an emulated phone, and really drawn: the title, words, a tap on a thing, the ring under a finger that stays, a talk,
// the bag, the eye, a hint, a break. The phone lies on its side. `phone`: held upright. `desktop`: with the mouse on a wide screen.
//   pnpm --filter @vektor/lostproperty build && pnpm --filter @vektor/lostproperty touch [out/] [desktop|phone]
// Some minutes: software rendering is slow.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { preview } from "vite-plus";
import { launch } from "./browser.mjs";

const { devices } = createRequire(import.meta.url)("playwright");
const KINDS = ["desktop", "landscape", "phone"];
const kind = process.argv.find((a) => KINDS.includes(a)) ?? "landscape";
const folder = process.argv.slice(2).find((a) => !KINDS.includes(a));
const out = folder && resolve(process.env.INIT_CWD ?? ".", folder);
if (out) mkdirSync(out, { recursive: true });
const wide = kind === "desktop";
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failures.push(what);
};
const server = await preview({ root: process.cwd(), preview: { port: 0 } });
const browser = await launch();
let page;
try {
  const context = await browser.newContext(
    wide
      ? { viewport: { width: 800, height: 450 } }
      : { ...devices[`iPhone 13${kind === "landscape" ? " landscape" : ""}`], deviceScaleFactor: 1 }, // prettier-ignore
  );
  page = await context.newPage();
  page.setDefaultTimeout(120_000);
  page.on("pageerror", (e) => failures.push(String(e)));
  page.on("console", (m) => m.type() === "error" && failures.push(m.text()));
  await page.goto(`${server.resolvedUrls.local[0]}?tour&texels=64${wide ? "&tier=low" : ""}`);
  await page.waitForFunction(() => window.tour, null, { polling: 200, timeout: 300_000 });
  await page.waitForFunction(() => !document.querySelector(":is(#start, #loading):not([hidden])"), null, { polling: 200, timeout: 300_000 }); // prettier-ignore
  if (kind === "phone") await page.getByRole("button", { name: "Play upright anyway" }).tap();
  const read = (code) => page.evaluate((c) => new Function("p", `return ${c}`)(window.tour.play), code); // prettier-ignore
  const until = (code) => page.waitForFunction((c) => new Function("p", `return ${c}`)(window.tour.play), code, { polling: 100 }); // prettier-ignore
  const press = (what) => (wide ? what.click() : what.tap());
  const point = (x, y) => (wide ? page.mouse.click(x, y) : page.touchscreen.tap(x, y));
  const button = (name) => page.getByRole("button", { name, exact: true });
  const { width, height } = page.viewportSize();
  let shots = 0;
  const picture = async (name) => {
    if (!out) return;
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/${kind}-${++shots}-${name}.png` });
  };
  /** Taps anywhere until everybody has finished. */
  const listen = async () => {
    for (let i = 0; i < 1600 && (await read("p.busy || p.pending !== null")); i++) {
      if (await read("p.director.speaking")) await point(width * 0.5, height * 0.3);
      await page.waitForTimeout(250);
    }
  };
  const spot = async (id) => {
    await until(`p.spot("${id}") && !p.busy`);
    return read(`(({ x, y }) => [x, y])(p.spot("${id}"))`);
  };
  await picture("title");
  await press(button("Begin"));
  await until("p.playing && p.director.speaking");
  await picture("words");
  await listen();
  check(await read("p.real.state.facts.has('second')"), "taps go from line to line");
  const looked = await read("p.counts.usual");
  await point(...(await spot("bell")));
  await until(`p.counts.usual > ${looked}`);
  check(true, "a tap on the bell walks there and does something with it");
  await listen();
  const [x, y] = await spot("halt");
  if (wide) await page.mouse.click(x, y, { button: "right" });
  else {
    const client = await context.newCDPSession(page);
    await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    await until("p.hud.ringOpen");
    await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }
  await until("p.hud.ringOpen");
  check(true, wide ? "a right click opens the ring" : "a finger that stays opens the ring");
  await picture("ring");
  await press(page.locator(".ring button", { hasText: "Talk" }));
  await until("p.talker === 'halt'");
  await listen();
  await page.locator(".talk button").first().waitFor();
  await picture("talk");
  const small = await page.locator(".talk button, .small").evaluateAll((all) => all.filter((b) => b.getBoundingClientRect().height < 43 && b.getClientRects().length > 0).length); // prettier-ignore
  if (!wide) check(small === 0, "all buttons are large enough for a thumb");
  const asked = await read("p.counts.topic");
  await press(page.locator(".talk button").first());
  await until(`p.counts.topic > ${asked}`);
  await listen();
  await press(page.locator(".talk .bye"));
  await until("p.talker === ''");
  await listen();
  check(true, "a question and a goodbye");
  await press(page.locator(".small").nth(0));
  await page.locator(".second button").first().waitFor();
  await picture("hint");
  await press(page.locator(".second button", { hasText: "Thanks" }));
  const tooFar = await page.evaluate(() =>
    [...document.querySelectorAll("#hud .small, #hud .item")]
      .filter((b) => b.getClientRects().length > 0)
      .some((b) => {
        // prettier-ignore
        const r = b.getBoundingClientRect();
        return r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight;
      }),
  );
  check(!tooFar, "no button lies outside the screen");
  if (!wide) {
    const eye = await page.locator(".small").nth(2).boundingBox();
    const client = await context.newCDPSession(page);
    await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: eye.x + 20, y: eye.y + 20 }] }); // prettier-ignore
    await page.locator(".marks i:not([hidden])").first().waitFor();
    await picture("eye");
    await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    check(true, "the eye shows everything while it is held");
  }
  await press(page.locator(".small").nth(3));
  await button("Go on").waitFor();
  await picture("pause");
  await press(button("To the title"));
  await press(button("Today's lost item"));
  await page.locator(".jar").first().waitFor();
  await press(page.locator(".jar").nth(1));
  await picture("day");
  await press(button("Hand it over"));
  await page.locator(".jar:is(.away, .right)").first().waitFor();
  check(true, "a jar is handed over");
} catch (e) {
  failures.push(String(e));
  if (out) await page?.screenshot({ path: `${out}/${kind}-failed.png` }).catch(() => {});
} finally {
  await browser.close();
  await server.close();
}
if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}
