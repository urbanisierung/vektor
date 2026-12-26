// Whole evenings in a headless browser, by keys and clicks: a pasted set, its link, every kind of question, two nights, a reload.
//   pnpm --filter @vektor/keeplight build && pnpm --filter @vektor/keeplight play [out/]
// Nothing is drawn, and the way from lamp to lamp goes faster than time. With `out/` it also takes pictures, some 10 s each.
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { preview } from "vite-plus";
import { launch, mute } from "./browser.mjs";

const out = process.argv[2] && resolve(process.env.INIT_CWD ?? ".", process.argv[2]);
if (out) mkdirSync(out, { recursive: true });
const server = await preview({ root: process.cwd(), preview: { port: 0 } });
const browser = await launch();
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failures.push(what);
};
const url = server.resolvedUrls.local[0];
const listen = (page) => {
  page.setDefaultTimeout(60_000);
  page.on("pageerror", (e) => failures.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") failures.push(m.text());
  });
};
try {
  const context = await browser.newContext({
    viewport: { width: 960, height: 540 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await context.newPage();
  listen(page);
  await page.addInitScript(mute);
  const picture = async (name, frames = 4) => {
    if (!out) return;
    await page.evaluate(
      (left) =>
        new Promise((done) => {
          window.drawing = true;
          window.budget = { left, held: [], done };
        }),
      frames,
    );
    await page.screenshot({ path: `${out}/${name}.png` });
    await page.evaluate(() => {
      window.drawing = false;
      const { held } = window.budget;
      window.budget = undefined;
      for (const call of held) requestAnimationFrame(call);
    });
  };
  const load = async (hash = "") => {
    await page.goto(`${url}?tier=${out ? "medium" : "low"}&texels=${out ? 256 : 64}&tour${hash}`);
    await page.locator(".btn.go:enabled, .gift").first().waitFor();
    await page.waitForFunction(() => window.tour);
  };
  await load();
  await picture("harbour", 8);
  check((await page.locator(".sets li").count()) === 3, "three sets wait in the harbour");

  // A list with a line that is none, a rule, a day for the test.
  await page.getByRole("button", { name: "New set" }).click();
  await page.locator("#set-name").fill("French, unit 4");
  await page
    .locator("#set-paste")
    .fill(
      "la mer = the sea\nle phare = the lighthouse\nl'oiseau = the bird\nnothing\nla lampe = the lamp\nla nuit = the night",
    );
  check(
    (await page.locator(".paste").innerText()).includes("1 line without an answer: nothing"),
    "names the line that it cannot read",
  );
  await page.getByRole("button", { name: "Add 5 cards" }).click();
  await page.locator("#set-paste").fill("{2-3} × {4-5}");
  await picture("editor");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  const made = page.locator(".sets li", { hasText: "French, unit 4" });
  check((await made.innerText()).includes("9 cards"), "five words and four sums are nine cards");
  await picture("rising", 6);

  await made.getByRole("button", { name: "Share" }).click();
  const link = await page.locator(".share input").inputValue();
  check(
    link.includes("#set=") && link.length < 600,
    `the set is a link of ${link.length} characters`,
  );
  check((await page.locator(".qr svg").count()) === 1, "and a QR code");
  await picture("share");
  await page.getByRole("button", { name: "Back" }).click();

  /** On to the next lamp, faster than time, with the same steps as the game's own. False when the evening is over. */
  const fly = () =>
    page.evaluate(
      () =>
        new Promise((done) => {
          const { sim, round, chase } = window.tour;
          let steps = 0;
          const go = () => {
            for (let k = 0; k < 40; k++) {
              if (document.querySelector(".results")) return done("over");
              if (round.state === "ask") return done("ask");
              if (round.state === "read") return done("read");
              const low = sim.aim ? sim.aim.y + 4 - sim.floats[1] : 0;
              // Steers like somebody who sees where the light calls.
              const off = sim.aim
                ? Math.atan2(sim.floats[0] - sim.aim.x, sim.floats[2] - sim.aim.z) - sim.floats[3]
                : 0;
              const x = Math.max(-1, Math.min(1, -2 * Math.atan2(Math.sin(off), Math.cos(off))));
              sim.setControls({ x, y: 0, buttons: low > 0 ? 1 : 0, yaw: 0, pitch: 0 });
              for (let i = 0; i < 6; i++) sim.step();
              sim.view(1);
              chase.update(sim.floats, 0.1);
              round.update(0.1);
              steps++;
              window.flown = (window.flown ?? 0) + 0.1;
            }
            if (steps > 9000)
              return done(`lost at ${Array.from(sim.floats.slice(0, 3), Math.round)}`);
            setTimeout(go, 0);
          };
          go();
        }),
    );
  const pictured = new Set();
  const evening = async (night, wrongEvery) => {
    const seen = { learn: 0, gates: 0, say: 0, write: 0 };
    let n = 0;
    for (;;) {
      const how = await fly();
      if (how === "over") break;
      if (how === "read") {
        await page.keyboard.press("Enter");
        continue;
      }
      if (how !== "ask") {
        check(false, `night ${night}: ${how}`);
        break;
      }
      const form = await page.locator(".card").getAttribute("data-form");
      seen[form]++;
      if (form !== "learn") n++;
      const wrong = form !== "learn" && n % wrongEvery === 0;
      if (!pictured.has(form)) {
        pictured.add(form);
        if (out) {
          await page.waitForTimeout(2500);
          await picture(`card-${form}`, 5);
        }
      }
      const answer = await page.evaluate(() => {
        const { round, library } = window.tour;
        const text = document.querySelector(".card .question").textContent;
        for (const s of library.sets)
          for (const c of s.cards) {
            if (c.front === text && round.evening.waits(`${s.id}/${c.id}`)) return c.back;
            if (c.back === text && round.evening.waits(`${s.id}/${c.id}`)) return c.front;
          }
        return null;
      });
      if (form === "learn") await page.keyboard.press("Enter");
      else if (form === "say") {
        await page.keyboard.press("Enter");
        await page.keyboard.press(wrong ? "3" : "1");
      } else if (form === "write") {
        await page.keyboard.type(wrong ? "zzz" : answer);
        await page.keyboard.press("Enter");
        if (wrong) {
          check(
            (await page.locator(".card").innerText()).includes(answer),
            `shows “${answer}” after a wrong word`,
          );
          await picture("card-wrong", 2);
          await page.keyboard.press("Enter");
        }
      } else {
        const rings = await page.locator(".gate:visible span").allInnerTexts();
        const right = rings.indexOf(answer);
        if (right < 0) check(false, `no ring says ${answer}: ${rings}`);
        await page.keyboard.press(String(((wrong ? right + 1 : right) % 3) + 1));
        if (wrong) await page.keyboard.press("Enter");
      }
    }
    console.log(
      `     night ${night}: ${Math.round(await page.evaluate(() => window.flown))} s in the air so far`,
    );
    return { seen, text: await page.locator(".results").innerText() };
  };

  await page.locator(".btn.go").click();
  const first = await evening(1, 6);
  console.log("    ", JSON.stringify(first));
  check(
    first.seen.learn === 8 && first.seen.gates >= 8,
    "first night: eight new lamps are learned and asked",
  );
  check(
    /You lit 8 lamps/.test(first.text) && /8 of them are new/.test(first.text),
    "and all eight burn",
  );
  await picture("results", 4);
  await page.getByRole("button", { name: "To the harbour" }).click();

  await page.evaluate(() => window.tour.later(3));
  let last;
  for (let night = 2; night <= 5; night++) {
    await page
      .evaluate(() => window.tour.library.settings.typing)
      .then((on) => night === 2 && check(on, "typing is on"));
    await page.locator(".btn.go").click();
    last = await evening(night, 7);
    console.log("    ", JSON.stringify(last));
    await page.getByRole("button", { name: "To the harbour" }).click();
    await page.evaluate((d) => window.tour.later(d), night * 5);
  }
  check(/still knew \d+ of \d+/.test(last.text), "later nights ask again for what was learned");

  await load();
  const kept = await page.evaluate(() => window.tour.library.memories.size);
  check(kept >= 20, `after a reload ${kept} lamps are still known`);
  check((await page.locator(".sets li").count()) === 4, "and all four sets are there");

  // A friend opens the link.
  const friend = await (
    await browser.newContext({ viewport: { width: 640, height: 360 } })
  ).newPage();
  listen(friend);
  await friend.addInitScript(mute);
  await friend.goto(link.replace("#", "?tier=low&texels=64&tour#"));
  await friend.locator(".gift").waitFor();
  check(
    (await friend.locator(".gift").innerText()).includes("9 cards"),
    "a friend sees the nine cards of the link",
  );
  await friend.getByRole("button", { name: "Add it to my sea" }).click();
  check((await friend.locator(".sets li").count()) === 4, "and has the set");
  check(!(await friend.evaluate(() => location.hash)), "the link is gone from the address");
} catch (error) {
  failures.push(String(error));
  console.error(error);
} finally {
  await browser.close();
  await server.close();
}
if (failures.length) {
  console.error(`${failures.length} failures\n${failures.slice(0, 8).join("\n")}`);
  process.exit(1);
}
