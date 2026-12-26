// An evening by fingers only on the emulated phone, nothing drawn: a pasted set, the first lamp by thumb, every tap.
//   pnpm --filter @vektor/keeplight build && pnpm --filter @vektor/keeplight touch [out/] [iphone-18-pro|iphone-se|...]
// Also measures on every screen, sideways and upright, that nothing is cut off and every button fits a finger.
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { preview } from "vite-plus";
import { fingers, phonePage, viewportOf } from "../../../packages/shell/phone.mjs";
import { launch } from "./browser.mjs";

const [dir, phone = "iphone-18-pro"] = process.argv.slice(2);
const out = dir && resolve(process.env.INIT_CWD ?? ".", dir);
if (out) mkdirSync(out, { recursive: true });
const server = await preview({ root: process.cwd(), preview: { port: 0 } });
const browser = await launch();
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failures.push(what);
};
const open = async () => {
  const page = await phonePage(browser, { phone, dry: true });
  page.setDefaultTimeout(40_000);
  page.on("pageerror", (e) => failures.push(String(e)));
  page.on("console", (m) => m.type() === "error" && failures.push(m.text()));
  await page.goto(`${server.resolvedUrls.local[0]}?texels=64&tour`);
  // The browser compiles the shaders on the processor here.
  await page.waitForFunction(() => window.tour, null, { polling: 200, timeout: 90_000 });
  return page;
};
/** What a finger or an eye would miss on this screen. */
const look = async (page, name) => {
  await page.waitForTimeout(250);
  const wrong = await page.evaluate(() => {
    const found = [];
    for (const node of document.querySelectorAll(
      "button, input, textarea, a, .card, .results, .top",
    )) {
      if (!node.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      if (node.closest(".sticks")) continue;
      const box = node.getBoundingClientRect();
      if (!box.width) continue;
      const label = `${node.className || node.tagName} “${(node.textContent || node.id).trim().slice(0, 24)}”`;
      if (box.left < -1 || box.right > innerWidth + 1) found.push(`${label} is cut off`);
      if (/BUTTON|INPUT|TEXTAREA/.test(node.tagName) && !/checkbox|file/.test(node.type)) {
        if (box.height < 43.5) found.push(`${label} is ${box.height.toFixed(0)} px high`);
        if (/INPUT|TEXTAREA/.test(node.tagName) && parseFloat(getComputedStyle(node).fontSize) < 16)
          found.push(`${label} makes the phone zoom`);
      }
    }
    if (document.scrollingElement.scrollWidth > innerWidth)
      found.push("the page is wider than the phone");
    return found;
  });
  check(!wrong.length, `${name} fits${wrong.length ? `: ${wrong.join("; ")}` : ""}`);
  if (out) await page.screenshot({ path: `${out}/${name}.png` });
};

const menus = async (page, landscape) => {
  await page.setViewportSize(viewportOf(phone, landscape));
  const at = landscape ? "sideways" : "upright";
  if (!landscape) await page.getByRole("button", { name: "Play upright anyway" }).tap();
  await look(page, `harbour-${at}`);
  await page.getByRole("button", { name: "New set" }).tap();
  await page.locator("#set-name").fill("French, unit 4");
  await page.locator("#set-paste").fill("la mer = the sea\nle phare = the lighthouse");
  await look(page, `editor-${at}`);
  await page.getByRole("button", { name: "Add 2 cards" }).tap();
  await page.getByRole("button", { name: "Save", exact: true }).tap();
  const made = page.locator(".sets li", { hasText: "French, unit 4" });
  check((await made.innerText()).includes("2 cards"), `a set is typed and saved ${at}`);
  await made.getByRole("button", { name: "Share" }).tap();
  await look(page, `share-${at}`);
  await page.getByRole("button", { name: "Back" }).tap();
  await made.getByRole("button", { name: "Delete" }).tap();
  await page
    .getByRole("button", { name: /^Delete/ })
    .last()
    .tap();
};

const evening = async () => {
  const page = await open();
  const hand = await fingers(page);
  await page.locator(".btn.go").tap();
  await look(page, "flight");
  const { width, height } = page.viewportSize();
  const [sx, sy] = [width * 0.17, height * 0.66];
  const button = page.locator(".sticks button", { hasText: "Wings" });
  await button.waitFor();
  const wings = await button.boundingBox();
  check(wings && wings.width >= 44, "the Wings button fits a thumb");
  // By thumbs, as somebody would who looks where the light calls.
  await hand.down(1, sx, sy);
  let flapping = false;
  const end = Date.now() + 45_000;
  let state;
  while (Date.now() < end) {
    const seen = await page.evaluate(() => {
      const { sim, round } = window.tour;
      const [x, y, z] = sim.floats;
      const { aim } = sim;
      return {
        state: round.state,
        x,
        y,
        z,
        yaw: window.tour.yaw?.() ?? sim.floats[3],
        aim: aim && { ...aim },
      };
    });
    state = seen.state;
    if (state !== "fly") break;
    const { aim } = seen;
    if (aim) {
      let turn = Math.atan2(-(aim.x - seen.x), -(aim.z - seen.z)) - seen.yaw;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      await hand.move(1, sx - Math.max(-1, Math.min(1, turn * 1.5)) * 50, sy);
      const low = aim.y + 5 > seen.y;
      if (low !== flapping) {
        if (low) await hand.down(2, wings.x + wings.width / 2, wings.y + wings.height / 2);
        else await hand.up(2);
        flapping = low;
      }
    }
    await page.waitForTimeout(80);
  }
  await hand.up(1);
  await hand.up(2);
  check(state === "ask", "two thumbs reach the first lamp");

  const shown = new Set();
  for (let n = 0; n < 80; n++) {
    const how = await page.evaluate(
      () =>
        new Promise((done) => {
          const { sim, round, chase } = window.tour;
          let steps = 0;
          const go = () => {
            for (let k = 0; k < 40; k++) {
              if (document.querySelector(".results")) return done("over");
              if (round.state === "ask" || round.state === "read") return done(round.state);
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
              if (++steps > 9000) return done("lost");
            }
            setTimeout(go, 0);
          };
          go();
        }),
    );
    if (how === "over") break;
    if (how === "lost") {
      check(false, "the way to the next lamp");
      break;
    }
    if (how === "read") {
      await page.locator(".letter button:visible, .card button:visible").first().tap();
      continue;
    }
    const form = await page.locator(".card").getAttribute("data-form");
    if (!shown.has(form)) {
      shown.add(form);
      await page.waitForTimeout(1500);
      await look(page, `card-${form}`);
    }
    if (form === "gates") {
      const answer = await page.evaluate(() => {
        const { round, library } = window.tour;
        const text = document.querySelector(".card .question").textContent;
        for (const s of library.sets)
          for (const c of s.cards)
            if (round.evening.waits(`${s.id}/${c.id}`)) {
              if (c.front === text) return c.back;
              if (c.back === text) return c.front;
            }
        return null;
      });
      const rings = await page.locator(".gate:visible span").allInnerTexts();
      await page
        .locator(".gate:visible")
        .nth(Math.max(0, rings.indexOf(answer)))
        .tap();
    } else await page.locator(".card .btn:visible").first().tap();
  }
  check((await page.locator(".results").count()) === 1, "the evening is over, by taps alone");
  await look(page, "results");
  await page.context().close();
};
try {
  // Apart from each other: they share nothing but the server.
  await Promise.all([
    evening(),
    open().then(async (page) => {
      await menus(page, true);
      await menus(page, false);
    }),
  ]);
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
