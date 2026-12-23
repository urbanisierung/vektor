// The real building in a headless browser: an errand to its end, a handbook page, a closed door, a long hint.
//   pnpm --filter @vektor/crashloop build && pnpm --filter @vektor/crashloop errand out/
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { preview } from "vite-plus";
import { launch, mute } from "./browser.mjs";

const out = resolve(process.env.INIT_CWD ?? ".", process.argv[2] ?? "errand");
mkdirSync(out, { recursive: true });
const server = await preview({ root: process.cwd(), preview: { port: 0 } });
const browser = await launch();
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failures.push(what);
};
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultTimeout(30_000);
  page.on("pageerror", (e) => failures.push(String(e)));
  page.on("console", (m) => m.type() === "error" && failures.push(m.text()));
  await page.addInitScript(mute);
  await page.goto(`${server.resolvedUrls.local[0]}?tier=low&tex=64&fixed&drive`);
  await page.locator("#hud .menu .play").waitFor({ timeout: 90_000 });
  await page.locator("#hud .menu .play").press("Enter");

  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("crashloop.save")));
  const prompt = () => page.locator(".quest-prompt").textContent();
  /** Walks round the point until the prompt says what is wanted. */
  const reach = async ([x, y, z], floor, words, id) => {
    for (const far of [1.1, 1.5, 0.8, 1.9])
      for (let i = 0; i < 8; i++) {
        const yaw = (i * Math.PI) / 4;
        const eye = floor + 1.65;
        const stand = [x + Math.sin(yaw) * far, floor, z + Math.cos(yaw) * far];
        const pitch = Math.atan2(y - eye, far);
        await page.evaluate((pose) => drive.stand(...pose), [stand, yaw, pitch]);
        await page.waitForTimeout(450);
        if (words.test(await prompt()) && (!id || (await page.evaluate(() => drive.seen())) === id))
          return true;
      }
    return false;
  };
  const find = async (id) => {
    const { at, floor } = await page.evaluate((wanted) => {
      const p = drive.placed.find((q) => q.id === wanted);
      return { at: p.min.map((v, k) => (v + p.max[k]) / 2), floor: p.min[1] > 4 ? 4 : 0 };
    }, id);
    check(await reach(at, floor, /look closer/, id), `can look at ${id}`);
    await page.keyboard.press("KeyE");
    await page.waitForTimeout(1500);
  };
  const step = async (n) => check((await saved()).story?.errands["donut-1"] === n, `step ${n}`);

  await find("kitchen-donut-note");
  await step(1);
  await find("kitchen-donut-box");
  await step(2);
  const ask = async (who, words) => {
    if (await page.locator(".side").isHidden()) await page.keyboard.press("KeyF");
    await page.locator(".phone").getByText(who).first().click();
    await page.getByRole("button", { name: words }).click();
  };
  await page.keyboard.press("KeyF");
  await page.locator(".phone-tab").first().click();
  await ask("Dana", /what happened to the last donut/);
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem("crashloop.save")).story.errands["donut-1"] === 3,
    null,
    { timeout: 60_000 },
  );
  check(true, "the errand is finished");
  await page.keyboard.press("Escape");

  // Any page that lies about.
  const stands = await page.evaluate(() =>
    drive.things.filter((t) => /handbook page/.test(t.prompt() ?? "")).map((t) => [...t.at]),
  );
  check(stands.length > 0, `${stands.length} places have pages`);
  for (const at of stands) {
    const before = (await saved()).pages.length;
    check(await reach(at, at[1] > 4 ? 4 : 0, /take/), `can take pages at ${at.map(Math.round)}`);
    await page.keyboard.press("KeyE");
    await page.waitForTimeout(600);
    check((await saved()).pages.length > before, "they are in the binder");
  }

  // The door to the vault.
  const door = await page.evaluate(() => {
    const { at } = drive.states.find((s) => s.opening.needs === "vault").opening;
    return [...at];
  });
  check(await reach([door[0], 1.4, door[2]], 0, /ask Bob/), "the vault is closed");
  await page.keyboard.press("KeyE");
  await page.getByRole("button", { name: /badge for the vault/ }).click();
  await page.waitForFunction(
    () => !drive.states.find((s) => s.opening.needs === "vault").locked,
    null,
    { timeout: 60_000 },
  );
  check((await saved()).story.badges.includes("vault"), "Bob has opened it");
  await page.keyboard.press("Escape");

  // Three hints, the last one as long as they get.
  await page.keyboard.press("KeyF");
  await page.locator(".phone-tab").nth(1).click();
  await page
    .getByRole("button", { name: /take it/i })
    .first()
    .click({ timeout: 120_000 });
  await page.locator(".quest-hint").waitFor({ timeout: 60_000 });
  await page.keyboard.press("Escape");
  for (let i = 1; i <= 3; i++) {
    await page.waitForTimeout(4000);
    await page.keyboard.press("KeyH");
  }
  await page.waitForTimeout(1000);
  const notes = page.locator(".quest-note");
  check((await notes.count()) === 3, "three hints");
  const inside = await page.evaluate(() => {
    const last = [...document.querySelectorAll(".quest-note")].at(-1);
    const box = document.querySelector(".quest-notes");
    last.lastChild.textContent = "wide loaves of bread ".repeat(15);
    box.scrollTop = box.scrollHeight;
    const [a, b] = [last.getBoundingClientRect(), box.getBoundingClientRect()];
    return a.top >= b.top - 2 && a.bottom <= b.bottom + 2 && b.bottom <= innerHeight;
  });
  check(inside, "a hint of 315 characters is seen in full");
  await page.screenshot({ path: join(out, "hints.png"), timeout: 60_000 });
} finally {
  await browser.close();
  await server.close();
}
if (failures.length > 0) {
  console.error(failures.slice(0, 10).join("\n"));
  process.exit(1);
}
