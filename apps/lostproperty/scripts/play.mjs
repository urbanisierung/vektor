// Plays in a headless browser by real keys and clicks: the title, the first day up to the thaw, talks, the ring, the bag, a hint, the
// journal, a break, a reload, copies of a game, the lost item of the day and its archive, and the end with the way back.
//   pnpm --filter @vektor/lostproperty build && pnpm --filter @vektor/lostproperty play [out/]
// Drawn are only its pictures, and those only with a folder to put them in: software rendering is slow. `WHOLE=1`: clicks its way through
// the whole story by the hints, some minutes.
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
let page;
let shots = 0;
const picture = async (name) => {
  if (!out) return;
  await page.evaluate(async () => {
    window.drawing = true;
    for (let k = 0; k < 4; k++) await new Promise(requestAnimationFrame);
  });
  await page.screenshot({
    timeout: 120_000,
    path: `${out}/${String(++shots).padStart(2, "0")}-${name}.png`,
  });
  await page.evaluate(() => (window.drawing = false));
};
try {
  const context = await browser.newContext({ viewport: { width, height } });
  page = await context.newPage();
  page.setDefaultTimeout(30_000);
  page.on("pageerror", (e) => failures.push(String(e)));
  page.on("console", (m) => m.type() === "error" && failures.push(m.text()));
  await page.addInitScript(mute);
  const address = `${server.resolvedUrls.local[0]}?tour&tier=${out ? "medium" : "low"}&texels=${process.env.TEXELS ?? 64}`;
  const load = async () => {
    await page.goto(address);
    await page.waitForFunction(() => window.tour, null, { polling: 100, timeout: 120_000 });
    await page.locator(".menu").waitFor();
  };
  await load();
  const button = (name) => page.getByRole("button", { name, exact: true });
  const read = (code) => page.evaluate((c) => new Function("p", `return ${c}`)(window.tour.play), code); // prettier-ignore
  const until = (code, what) =>
    page
      .waitForFunction((c) => new Function("p", `return ${c}`)(window.tour.play), code, {
        polling: 50,
      }) // prettier-ignore
      .catch(() => {
        throw new Error(`waited in vain: ${what ?? code}`);
      });
  /** Presses Space until everybody has finished. */
  const listen = async () => {
    for (let i = 0; i < 900 && (await read("p.busy")); i++) {
      await page.keyboard.press("Space");
      await page.waitForTimeout(110);
    }
    if (await read("p.busy")) check(false, "everybody has finished speaking");
  };
  /** Clicks, there where the thing is. */
  const click = async (id, options) => {
    await until(`p.spot("${id}") && !p.busy`, `${id} to be there`);
    const { x, y } = await read(`(({ x, y }) => ({ x, y }))(p.spot("${id}"))`);
    await page.mouse.click(x, y, options);
    // Again: that hurries.
    if (process.env.WHOLE && !options && (await read("p.pending !== null")))
      await page.mouse.click(x, y);
  };

  await picture("title");
  await button("Keys").click();
  await picture("keys");
  await button("Close").click();
  await button("Settings").click();
  await button("large").click();
  check((await page.locator("#hud").getAttribute("data-size")) === "1", "the text grows");
  await button("normal").click();
  await picture("settings");
  await button("Back").click();
  await button("Begin").click();
  await until("p.playing && p.director.speaking");
  await picture("first-words");
  await listen();
  check(await read("p.real.state.facts.has('second')"), "the first day has begun, with a voice in a jar"); // prettier-ignore
  const x = await read("p.world.me.pose.x");
  await page.keyboard.down("KeyD");
  await until(`Math.abs(p.world.me.pose.x - ${x}) > 0.8`, "the clerk to walk");
  await page.keyboard.up("KeyD");
  check(true, "D walks");
  await page.keyboard.press("ArrowRight");
  check((await read("p.cursor")) !== "", "the arrows choose a thing");
  await page.keyboard.down("KeyR");
  await page.locator(".marks i:not([hidden])").first().waitFor();
  await picture("everything");
  check((await page.locator(".marks i:not([hidden])").count()) > 8, "R shows everything that can be used"); // prettier-ignore
  await page.keyboard.up("KeyR");
  await click("halt", { button: "right" });
  await page.locator(".ring button").first().waitFor();
  await picture("ring");
  await page.keyboard.press("Escape");
  check(!(await read("p.hud.ringOpen")), "the ring opens and closes");
  await click("halt");
  await until("p.talker === 'halt'");
  await listen();
  await picture("talk");
  const asked = await read("p.counts.topic");
  await page.keyboard.press("1");
  await listen();
  check((await read("p.counts.topic")) > asked, "1 asks the first question");
  await page.keyboard.press("Escape");
  await listen();
  check((await read("p.talker")) === "", "Escape says goodbye");
  await page.keyboard.press("KeyH");
  await page.locator(".second button").first().waitFor();
  await picture("hint");
  await page.getByRole("button", { name: "Go on" }).click();
  await page.getByRole("button", { name: "Just tell me" }).click();
  check(!(await page.getByRole("button", { name: "Just tell me" }).isVisible()), "a hint has three steps"); // prettier-ignore
  await page.keyboard.press("Escape");

  /** Does by mouse what the first hint is about, or the hint for `target`. */
  const step = async (wanted) => {
    const next = await read(`(() => {
      const steps = p.real.steps();
      const hints = p.real.hints(steps);
      const words = (hints.find((h) => ${wanted ? `h.words[1] === "${wanted}"` : "true"}) ?? hints[0])?.words;
      if (!words) return null;
      const [v, target, item = ""] = words;
      const verb = v === "ask" ? "topic" : v;
      const s = steps.find((s) => s.act.verb === verb && s.act.target === target && s.act.item === item);
      return { scene: s.scene, way: p.real.near().get(s.scene), verb, target, item };
    })()`);
    if (!next) return null;
    while ((await read("p.real.state.at")) !== next.scene) {
      const [door] = await read(`p.real.near().get("${next.scene}")`);
      const from = await read("p.real.state.at");
      await click(door);
      await until(`p.real.state.at !== "${from}"`, `the door ${door}`);
      await quick();
    }
    const { verb, target, item } = next;
    const inBag = await read(`p.real.entry("${target}").sort === "item"`);
    if (verb === "topic") {
      if ((await read("p.talker")) !== target) {
        await click(target);
        await until(`p.talker === "${target}"`, `${target} to talk`);
        await quick();
      }
      for (let i = 0; i < 40; i++) {
        const n = await read(`(() => {
          const t = p.real.topics("${target}");
          if (!t.length || p.talker !== "${target}") return -1;
          if (p.real.state.node === "") return ${i} > 0 ? -1 : t.findIndex((x) => x.block.what === "${item}");
          const k = t.findLastIndex((x) => !x.old);
          return k < 0 ? t.length - 1 : k;
        })()`);
        if (n < 0) break;
        await page.locator(".talk button").nth(n).click();
        await quick();
      }
      if ((await read("p.talker")) !== "") await page.keyboard.press("Escape");
      await quick();
      return next;
    }
    const usual = inBag ? "" : await read(`p.real.usual("${target}")`);
    if (verb === "with") {
      await page.locator(`.item[data-id="${item}"]`).click();
      await until(`p.held === "${item}"`);
      if (inBag) await page.locator(`.item[data-id="${target}"]`).click();
      else await click(target);
    } else if (inBag) {
      await page.locator(`.item[data-id="${target}"]`).click();
      await page.locator(".tools button", { hasText: verb === "look" ? "Look" : "Use" }).click();
    } else if (usual === verb) await click(target);
    else {
      await click(target, { button: "right" });
      const name = { look: "Look", take: "Take", use: "Use", talk: "Talk" }[verb];
      await page.locator(".ring button", { hasText: new RegExp(`^${name}$|^Go$`) }).first().click(); // prettier-ignore
    }
    await until("p.busy || !p.pending", "the clerk to get there");
    await until("p.pending === null", "the clerk to get there");
    await quick();
    if ((await read("p.talker")) !== "") {
      await page.keyboard.press("Escape");
      await quick();
    }
    return next;
  };
  /** Listens without checking each time, in one go. */
  const quick = async () => {
    await page.evaluate(async () => {
      const { play } = window.tour;
      for (let i = 0; i < 4000 && (play.busy || play.pending); i++) {
        play.since = 1;
        if (play.director.speaking) play.skip();
        await new Promise((go) => setTimeout(go, 4));
      }
    });
  };
  const facts = () => read("p.real.state.facts.size");
  for (let i = 0; i < 30 && !(await read("p.real.state.facts.has('boiler')")); i++) await step("temperjar"); // prettier-ignore
  check(await read("p.real.state.facts.has('boiler')"), "the boiler gets its temper back, by clicks only"); // prettier-ignore
  await picture("thaw");
  await page.keyboard.press("KeyJ");
  await page.getByText("What happened").waitFor();
  check((await page.locator(".pages section").count()) >= 2, "the journal has written along");
  await picture("journal");
  await page.keyboard.press("Escape");
  await until("p.hud.element.hidden === false");
  await page.keyboard.press("Escape");
  await page.getByRole("heading", { name: "Back in five minutes" }).waitFor();
  await picture("pause");
  const before = await facts();
  await load();
  await button("Games").click();
  await button("Copy").click();
  check((await page.locator(".games li:not(.empty)").count()) === 2, "a game can be copied into another drawer"); // prettier-ignore
  await picture("drawers");
  await button("Back").click();
  await button("Go on").click();
  await until("p.playing && !p.busy");
  check((await facts()) === before, "after a reload everything is as it was");

  if (process.env.WHOLE) {
    const from = Date.now();
    // Sheets of paper turn faster: there are more than a hundred of them.
    await page.evaluate(() => {
      const wait = window.setTimeout.bind(window);
      window.setTimeout = (run, ms, ...more) => wait(run, (ms ?? 0) / 8, ...more);
    });
    let n = 0;
    let act = "";
    while (!(await read("p.real.state.facts.has('tomorrow.home')")) && n < 400) {
      const did = await step();
      if (!did) throw new Error("no hint any more");
      n++;
      const now = await read("p.real.state.at");
      if (now !== act) await picture(`at-${(act = now)}`);
      if (process.env.TRACE) console.log(n, now, did.verb, did.target, did.item);
    }
    check(await read("p.real.state.facts.has('tomorrow.home')"), `the whole story, ${n} steps by clicks, ${Math.round((Date.now() - from) / 1000)} s`); // prettier-ignore
  } else {
    await page.evaluate(async () => {
      const { kept, play, begin } = window.tour;
      const s = play.real.state;
      s.at = "tomorrow";
      s.facts.add("finished");
      kept.games[kept.slot].state = s;
      begin(kept.slot, false);
    });
    await until("p.playing && p.director.speaking");
    await picture("tomorrow");
    await quick();
  }
  await page.getByText("It is the first of January").waitFor();
  await picture("end");
  await button("Back to the office").click();
  await until("p.real.state.at === 'office' && p.playing");
  await quick();
  check(await read("p.real.state.facts.has('x.home')"), "after the end one is back in the office");
  await page.keyboard.press("Escape");
  await button("To the title").click();
  await button("Today's lost item").click();
  await page.locator(".jar").first().waitFor();
  await picture("day");
  const jars = await page.locator(".jar").count();
  for (let i = 0; i < jars; i++) {
    await page.locator(".jar").nth(i).click();
    await button("Hand it over").click();
    if (await button("Close the counter").first().isVisible() && (await page.locator(".jar.right").count())) break; // prettier-ignore
  }
  check((await page.locator(".jar.right").count()) === 1, "one of the jars is the right one");
  await picture("solved");
  await page.getByRole("button", { name: "Older cases" }).click();
  check((await page.locator(".days .done").count()) === 1, "the case stands in the ledger");
  await picture("ledger");
} catch (e) {
  failures.push(String(e));
  if (out) await page?.screenshot({ path: `${out}/failed.png` }).catch(() => {});
} finally {
  await browser.close();
  await server.close();
}
if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}
