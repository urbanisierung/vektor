// Plays in a headless browser by real keys: menu, a loop held, a gear, a second self, a break, a night lost, the link to a friend, and
// the night that the link brings.
//   pnpm --filter @vektor/secondhand build && pnpm --filter @vektor/secondhand play [out/]
// Drawn are only its pictures, and those only with a folder to put them in: software rendering is slow. About a minute.
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { preview } from "vite-plus";
import { launch, mute } from "./browser.mjs";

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
  const context = await browser.newContext({
    viewport: { width, height },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const load = async (address) => {
    const page = await context.newPage();
    page.setDefaultTimeout(20_000);
    page.on("pageerror", (e) => failures.push(String(e)));
    page.on("console", (m) => m.type() === "error" && failures.push(m.text()));
    await page.addInitScript(mute);
    await page.goto(address);
    await page.waitForFunction(() => window.tour, null, { polling: 100, timeout: 120_000 });
    await page.locator(".loading").waitFor({ state: "detached" });
    return page;
  };
  const base = server.resolvedUrls.local[0];
  const query = `?tour${out ? "&tier=medium" : "&tier=low"}&texels=${process.env.TEXELS ?? 64}`;
  let page = await load(base + query);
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
  const world = (read) =>
    page.evaluate((code) => new Function("w", `return ${code}`)(window.tour.sim.world), read);
  const phase = (wanted) =>
    page.waitForFunction((p) => p.includes(window.tour.sim.world.phase), wanted, { polling: 50 });
  /** The question for a weapon is there, and its cards can be taken. */
  const asked = async () => {
    await page.getByText("What does this self carry?").waitFor();
    await page.locator(".card:not(:disabled)").first().waitFor();
  };
  const speed = (times) => page.evaluate((n) => (window.tour.sim.timeScale = n), times);
  /** Holds the keys that lead to the post before the newest gate, until the loop is over. */
  const defend = async () => {
    const held = new Set();
    while ((await world("w.phase")) === "loop") {
      const wanted = await page.evaluate(() => {
        const { world: w } = window.tour.sim;
        const s = w.selves.at(-1);
        const a = (w.parties[w.loop].hour / 12) * Math.PI * 2;
        const [x, y] = [Math.sin(a) * 4.4 - s.x, -Math.cos(a) * 4.4 - s.y];
        return [x > 0.4 && "KeyD", x < -0.4 && "KeyA", y > 0.4 && "KeyS", y < -0.4 && "KeyW"].filter(Boolean); // prettier-ignore
      });
      for (const k of held)
        if (!wanted.includes(k)) {
          await page.keyboard.up(k);
          held.delete(k);
        }
      for (const k of wanted) {
        if (!held.has(k)) await page.keyboard.down(k);
        held.add(k);
      }
      await page.waitForTimeout(30);
    }
    for (const k of held) await page.keyboard.up(k);
  };

  await picture("menu");
  await page.getByRole("button", { name: "How to play" }).click();
  await picture("how");
  await page.getByRole("button", { name: "Back" }).click();
  await page.getByRole("button", { name: "Your own night" }).click();
  await picture("own");
  check(await page.getByRole("button", { name: "Hour 2", exact: true }).isDisabled(), "hour II is closed at first"); // prettier-ignore
  await page.getByRole("button", { name: "Back" }).click();
  await page.getByRole("button", { name: "Tonight" }).click();
  await asked();
  await picture("weapons");
  await page.keyboard.press("2");
  await phase(["loop"]);
  check((await world("w.selves.length")) === 1, "the key 2 takes the second card");
  const x = await world("w.living.x");
  await page.keyboard.down("KeyD");
  await page.waitForTimeout(300);
  await page.keyboard.press("Space", { delay: 90 });
  check((await world("w.rest")) > 0, "Space dashes");
  await page.keyboard.up("KeyD");
  check((await world("w.living.x")) > x + 0.8, "D goes to the right");
  await page.keyboard.press("Escape");
  const tick = await world("w.tick");
  await page.waitForTimeout(300);
  check((await world("w.tick")) === tick, "in a break the clock stands still");
  await page.keyboard.press("Escape");
  await speed(3);
  // The bot would do it; here only the way to the first card of gears matters.
  await page.evaluate(() => {
    const { world: w } = window.tour.sim;
    w.flame = w.mostFlame = 1e6;
  });
  await page.waitForTimeout(3000);
  await picture("first-loop");
  await defend();
  await phase(["gear"]);
  await page.locator(".card:not(:disabled)").first().waitFor();
  await picture("gears");
  await page.locator(".card").nth(1).click();
  await asked();
  check((await world("w.gears.size")) === 1, "a click takes a gear");
  await page.keyboard.press("1");
  await phase(["loop"]);
  await page.waitForTimeout(2500);
  await picture("second-loop");
  const together = await world("[w.selves.length, w.selves[0].x === w.selves[0].path[(w.tick - 1) * 2]]"); // prettier-ignore
  check(together[0] === 2 && together[1], "the first self walks its way again");
  // Without anybody at the gate the flame goes out, and springs are spent until there are none.
  await speed(8);
  for (let i = 0; i < 60 && (await world("w.phase")) !== "lost"; i++) {
    await page.evaluate(() => {
      const { world: w } = window.tour.sim;
      if (w.phase === "loop") w.flame = Math.min(w.flame, 3);
      for (const s of w.selves) s.cool = 1e4;
    });
    if ((await world("w.phase")) === "arm") {
      await asked();
      await page.keyboard.press("1");
    }
    await page.waitForTimeout(400);
  }
  check((await world("w.phase")) === "lost", "without springs the night is lost");
  await page.getByRole("button", { name: "Once more" }).waitFor();
  await picture("results");
  await page.getByLabel("Your name, for the link").fill("Ada <3");
  await page.getByRole("button", { name: "Challenge a friend" }).click();
  await page.locator(".said:not(:empty)").waitFor();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  const link = text.split("\n").at(-1);
  check(text.startsWith("Second Hand, night of") && link.length < 900, "a link can be passed on");
  const made = await world("w.score");
  await page.close();

  page = await load(link.replace("#", `${query}#`));
  check(await page.getByText("Ada 3").isVisible(), "the link says who sent it");
  await picture("friend");
  await page.getByRole("button", { name: "Take it on" }).click();
  await asked();
  await page.keyboard.press("1");
  await phase(["loop"]);
  check((await world("w.selves.length")) === 2 && (await world("w.selves[0].name")) === "Ada 3", "and their self comes along"); // prettier-ignore
  check(made >= 0 && Object.keys(await page.evaluate(() => JSON.parse(localStorage.secondhand).days)).length === 1, "tonight is written down"); // prettier-ignore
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
