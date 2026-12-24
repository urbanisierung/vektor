// Plays the built game in headless Chromium with the pilot of src/whole:
//   pnpm --filter @vektor/longshadow build
//   pnpm --filter @vektor/longshadow play out/ [route]
// Routes are `ROUTES` of src/whole/routes.ts. A route that is a list of parts has the page saved and reloaded between them.
// Time is virtual: a frame runs when the pilot asks for one, a sixtieth of a second after the last. Drawing is off but for
// the pictures. `PLAY_UNPAINTED=1` does not paint the surfaces: loads much faster, and turns the
// hour without baking the sky, for runs that need no pictures. `PLAY_TEXELS=64` paints them coarser, `PLAY_ONE_GO=1` never reloads. `PLAY_FROM=4` goes on where an earlier run into the same folder had finished four parts. Exits 1 on any page or console error. Needs Playwright, like shot.mjs.
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build, preview } from "vite-plus";
import { prepare } from "./prepare.mjs";

const [dir = "play", wanted] = process.argv.slice(2);
const out = resolve(process.env.INIT_CWD ?? ".", dir);
mkdirSync(out, { recursive: true });
const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("..", import.meta.url));
const at = (path) => join(root, path);

/** Without routes.ts: out of the door to Bram, who has the tools. */
const SMOKE = `
import { Flag } from "@vektor/longshadow-wasm";
import { WHERE } from ${JSON.stringify(at("src/story/where.ts"))};
export const ROUTES = {
  smoke: [
    async (p) => {
      await p.walk(...WHERE.bram.at, 2);
      await p.meet("Bram");
      p.need("Bram gave the tools", Flag.TOOLS);
      await p.host.shot?.("bram");
    },
    async (p) => p.need("still has them after the reload", Flag.TOOLS),
  ],
};`;

async function bundle() {
  const routes = at("src/whole/routes.ts");
  const real = existsSync(routes);
  const result = await build({
    root,
    configFile: false,
    logLevel: "warn",
    plugins: [
      {
        name: "play",
        // The library's entry comes with the root before it.
        resolveId: (id) => {
          const name = /play:(entry|smoke)$/.exec(id)?.[0];
          return name && `\0${name}`;
        },
        load(id) {
          if (id === "\0play:smoke") return SMOKE;
          if (id !== "\0play:entry") return undefined;
          return `import { ROUTES } from ${JSON.stringify(real ? routes : "play:smoke")};
import { install } from ${JSON.stringify(at("src/whole/page.ts"))};
install(ROUTES);`;
        },
      },
    ],
    build: {
      write: false,
      minify: false,
      target: "es2023",
      lib: { entry: "play:entry", formats: ["iife"], name: "play" },
    },
  });
  const { output } = [result].flat()[0];
  return output.find((o) => o.type === "chunk").code;
}

const started = Date.now();
const code = await bundle();
const server = await preview({ root, preview: { port: 0 } });
const browser = await chromium.launch({
  args: [
    "--enable-unsafe-webgpu",
    "--enable-features=Vulkan",
    "--use-vulkan=swiftshader",
    "--use-angle=swiftshader",
    "--mute-audio",
  ],
});
const errors = [];
const total = { steps: 0, frames: 0, playing: 0 };
let page;
const seconds = (since) => ((Date.now() - since) / 1000).toFixed(1);

/** Loads or reloads, and waits for the title. */
async function open(reload) {
  const since = Date.now();
  if (reload) await page.reload({ timeout: 300_000 });
  else
    await page.goto(
      `${server.resolvedUrls.local[0]}?offline&scale=1${process.env.PLAY_TEXELS ? `&texels=${process.env.PLAY_TEXELS}` : ""}`,
      { timeout: 300_000 },
    );
  await page
    .locator(".ls-menu button, #fatal:not([hidden])")
    .first()
    .waitFor({ timeout: 1_800_000 });
  console.log(`title after ${seconds(since)} s`);
  await page.locator("#loading").waitFor({ state: "detached", timeout: 1_800_000 });
  console.log(`loaded in ${seconds(since)} s`);
}
/** Where she is, and every flag. */
const state = () =>
  page.evaluate(() => {
    const x = window.play.exports;
    const [, , , floats, words] = new Uint32Array(x.memory.buffer, x.layout(), 7);
    const all = new Uint32Array(x.memory.buffer, x.words(), words);
    return {
      pos: [...new Float32Array(x.memory.buffer, x.floats(), floats).slice(0, 3)],
      // The flags are the last 512 bits of the words.
      flags: all.slice(-16).join(),
      hour: all[1],
    };
  });
const where = (s) => `${s.pos.map((v) => v.toFixed(1)).join(", ")}, hour ${s.hour}`;

try {
  const from = Number(process.env.PLAY_FROM ?? 0);
  const saved = (part) => join(out, `part-${part}.json`);
  /** The port is another one in every run. */
  const moved = (file) => {
    const kept = JSON.parse(readFileSync(file, "utf8"));
    const { origin } = new URL(server.resolvedUrls.local[0]);
    return { ...kept, origins: kept.origins.map((o) => ({ ...o, origin })) };
  };
  const context = await browser.newContext({
    viewport: { width: 640, height: 360 },
    storageState: from > 0 ? moved(saved(from)) : undefined,
  });
  page = await context.newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
    else if (m.text().startsWith("pilot: ")) console.log(m.text().slice(7));
  });
  await page.exposeFunction("saveShot", async (name) => {
    const path = join(out, `${name.replace(/[^\w-]+/g, "_")}.png`);
    await page.screenshot({ path, timeout: 300_000 });
    console.log(`picture ${path}`);
  });
  // Painting the surfaces takes ten minutes in software. Without it the pictures are blank of them.
  await page.addInitScript(prepare, !process.env.PLAY_UNPAINTED);
  await page.addInitScript(() =>
    localStorage.setItem("longshadow.settings", JSON.stringify({ tier: "low" })),
  );
  await open(false);
  if (from > 0) await page.getByRole("button", { name: "Continue" }).click({ timeout: 120_000 });
  else {
    await page.getByRole("button", { name: "New game" }).click({ timeout: 120_000 });
    await page.locator(".ls-menu button").first().click({ timeout: 120_000 });
  }

  let memory = { said: [], heard: [] };
  let name = wanted;
  for (let part = from, parts = from + 1; part < parts; part++) {
    if (part > from && !process.env.PLAY_ONE_GO) {
      const before = await state();
      await open(true);
      await page.getByRole("button", { name: "Continue" }).click({ timeout: 120_000 });
      await page.locator(".ls-menu").waitFor({ state: "hidden", timeout: 120_000 });
      const after = await state();
      console.log(`reload: at ${where(before)} before, at ${where(after)} after`);
      if (before.flags !== after.flags) errors.push(`reload: the flags differ after part ${part}`);
    }
    if (part === from || !process.env.PLAY_ONE_GO) await page.addScriptTag({ content: code });
    name ??= existsSync(at("src/whole/routes.ts")) ? "" : "smoke";
    const since = Date.now();
    try {
      const done = await page.evaluate(([n, i, m]) => window.route(n, i, m), [name, part, memory]);
      ({ parts, ...memory } = done);
      await context.storageState({ path: saved(part + 1) });
    } finally {
      const { steps, frames } = await page.evaluate(() => window.play);
      total.steps += steps;
      total.frames += frames;
      total.playing += (Date.now() - since) / 1000;
    }
  }
} catch (error) {
  errors.push(String(error));
  await page
    ?.evaluate(async () => {
      if (!window.play.device) return;
      window.play.drawing = true;
      window.play.take();
      for (let i = 0; i < 8; i++) window.play.frame(0);
      await window.play.flush();
      await window.play.painted();
    })
    .then(() => page.screenshot({ path: join(out, "failure.png"), timeout: 120_000 }))
    .catch(() => {});
} finally {
  await browser.close();
  await server.close();
}
const rate = total.playing > 0 ? (total.steps / total.playing).toFixed(0) : "0";
console.log(
  `${(total.steps / 3600).toFixed(1)} virtual minutes in ${seconds(started)} real seconds, ` +
    `${total.frames} frames, ${rate} ticks/s`,
);
if (errors.length > 0) {
  console.error(errors.slice(0, 10).join("\n"));
  process.exit(1);
}
