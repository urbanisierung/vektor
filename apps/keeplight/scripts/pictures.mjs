// Pictures of the real page, menus and cards included, some 15 s each:
//   pnpm --filter @vektor/keeplight build && node scripts/pictures.mjs out/ [names] [1280x720]
// Names: harbour, editor, share, rising, gates, say, write, wrong, learn, fly, results, letter. Default: all.
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { preview } from "vite-plus";
import { launch, mute } from "./browser.mjs";

const [dir = "pictures", names = "", size = "960x540"] = process.argv.slice(2);
const out = resolve(process.env.INIT_CWD ?? ".", dir);
mkdirSync(out, { recursive: true });
const [width, height] = size.split("x").map(Number);
const wanted = names.split(",").filter(Boolean);
const server = await preview({ root: process.cwd(), preview: { port: 0 } });
const browser = await launch();
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(180_000);
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.addInitScript(mute);
  // Drawn from the start, but only when asked: the first frame compiles for a minute.
  await page.addInitScript(() => {
    window.drawing = true;
    window.budget = { left: 1, held: [], done() {} };
  });
  await page.goto(
    `${server.resolvedUrls.local[0]}?tier=${process.env.TIER ?? "medium"}&texels=${process.env.TEXELS ?? 256}&scale=1&tour`,
  );
  await page.waitForFunction(() => window.tour, null, { polling: 200 });
  /** Draws so many frames, then stands still. */
  const draw = (frames) =>
    page.evaluate(
      (left) =>
        new Promise((done) => {
          const held = window.budget?.held ?? [];
          window.budget = { left: left + held.length - 1, held: [], done };
          for (const call of held) requestAnimationFrame(call);
        }),
      frames,
    );
  const shoot = async (name, frames = 6) => {
    await draw(2);
    const start = Date.now();
    await draw(frames - 2);
    const each = (Date.now() - start) / Math.max(1, frames - 2) / 1000;
    await page.screenshot({ path: `${out}/${name}.png` });
    console.log(`${name}: ${each.toFixed(1)} s a frame`);
  };
  const want = (name) => !wanted.length || wanted.includes(name);
  // Some weeks in: two islands well known, one half, some lamps due.
  await page.evaluate(() => {
    const { library, chart } = window.tour;
    const day = 86_400_000;
    const now = Date.now();
    library.sets.forEach((set, s) => {
      set.cards.forEach((c, i) => {
        if (s === 2 && i > 11) return;
        const stability = [30, 12, 5][s] * (0.4 + ((i * 7) % 10) / 6);
        const last = now - day * (1 + ((i * 5 + s) % 9));
        library.memories.set(`${set.id}/${c.id}`, {
          due: last + stability * day,
          last,
          stability,
          difficulty: 5,
          reps: 3 + (i % 4),
          lapses: 0,
          held: true,
        });
      });
    });
    library.taught = true;
    chart.sync(now, false);
  });
  /** To a lamp that asks in this way. */
  const ask = async (form) => {
    const found = await page.evaluate((f) => {
      const { round, sim, chart, chase, world } = window.tour;
      if (!round.evening) return false;
      round.start(round.evening);
      for (let k = 0; k < 400; k++) {
        const open = round.evening.open();
        const key = open.find((o) => round.evening.ask(o).form === f) ?? open[0];
        if (!key) return false;
        const hit = round.evening.ask(key).form === f;
        if (!hit) {
          round.evening.answer(key, "good", Date.now());
          continue;
        }
        const s = chart.spot(key);
        const { x: hx, z: hz } = world.sea.land(chart.isles[0].site);
        const away = Math.atan2(s.x - hx, s.z - hz);
        sim.place(s.x + Math.sin(away) * 6, s.y + 5, s.z + Math.cos(away) * 6, away);
        for (let i = 0; i < 9; i++) round.update(0.2);
        for (let i = 0; i < 300; i++) sim.step();
        sim.view(1);
        for (let i = 0; i < 60; i++) chase.update(sim.floats, 0.1);
        return true;
      }
      return false;
    }, form);
    if (!found) console.log(`no card asks in the form ${form}`);
    return found;
  };
  if (want("harbour")) await shoot("harbour", 8);
  if (want("editor")) {
    await page.getByRole("button", { name: "New set" }).click();
    await page.locator("#set-name").fill("French, unit 4");
    await page
      .locator("#set-paste")
      .fill(
        "la mer = the sea\nle phare = the lighthouse\nl'oiseau = the bird\nla lampe = the lamp\nla nuit = the night",
      );
    await shoot("editor", 3);
    await page.getByRole("button", { name: "Cancel" }).click();
  }
  if (want("share")) {
    await page.getByRole("button", { name: "Share" }).first().click();
    await page.locator(".qr").waitFor();
    await shoot("share", 3);
    await page.getByRole("button", { name: "Back" }).click();
  }
  await page.locator(".btn.go").click();
  if (want("fly")) {
    await page.evaluate(() => {
      const { sim, chase } = window.tour;
      sim.place(-60, 44, 120, 0.1);
      sim.setControls({ x: 0.5, y: 0, buttons: 1, yaw: 0, pitch: 0 });
      for (let i = 0; i < 40; i++) sim.step();
      sim.view(1);
      chase.cut();
      chase.update(sim.floats, 0.1);
    });
    await shoot("fly", 6);
  }
  for (const form of ["write", "gates", "say", "learn"])
    if (want(form) && (await ask(form))) await shoot(form, 7);
  if (want("letter")) {
    await page.evaluate(() => {
      const { sim, chase, world, chart, round, library } = window.tour;
      library.finds.clear();
      if (round.state === "ask") round.start(null);
      const f = world.sea.land(chart.isles[0].site).find;
      sim.place(f.x + 2, f.y + 3, f.z + 2, 0.7);
      round.update(0.2);
      for (let i = 0; i < 200; i++) sim.step();
      sim.view(1);
      chase.cut();
      chase.update(sim.floats, 0.1);
    });
    await shoot("letter", 6);
  }
} catch (error) {
  errors.push(String(error));
} finally {
  await browser.close();
  await server.close();
}
if (errors.length) {
  console.error(errors.slice(0, 6).join("\n"));
  process.exit(1);
}
