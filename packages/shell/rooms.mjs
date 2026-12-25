// End to end: the real server and headless browsers in a private room, in each game that has them.
//   cargo build --release -p server && pnpm --filter @vektor/client --filter @vektor/tag --filter @vektor/heist build
//   node packages/shell/rooms.mjs out/ [deck9|tag|heist]
// One makes a room, one comes by the link; they play, one loads the page again and keeps the seat, the match
// ends, one is removed. Pictures of the room's screen, also on a phone. Draws nothing. Needs Playwright.
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { viewportOf } from "./phone.mjs";

const out = resolve(process.env.INIT_CWD ?? ".", process.argv[2] ?? "rooms");
mkdirSync(out, { recursive: true });
const { chromium } = createRequire(import.meta.url)("playwright");
const root = (path) => fileURLToPath(new URL(`../../${path}`, import.meta.url));

const GAMES = {
  deck9: { app: "client", port: 8131, room: ".friends", modes: 3 },
  tag: { app: "tag", port: 8132, room: '.where [data-value="2"]', modes: 2 },
  heist: { app: "heist", port: 8133, room: '[data-screen="title"] .friends:visible', modes: 0 },
};
const LOOP = 60_000;
const failed = [];

/** Draws do nothing, but for what paints the surfaces before the first one. */
function muteGpu() {
  let loading = true;
  for (const [type, methods] of [
    [GPURenderPassEncoder, ["draw", "drawIndexed", "drawIndirect", "drawIndexedIndirect"]],
    [GPUComputePassEncoder, ["dispatchWorkgroups", "dispatchWorkgroupsIndirect"]],
  ]) {
    for (const name of methods) {
      const real = type.prototype[name];
      type.prototype[name] = function (...args) {
        if (name.startsWith("draw")) loading = false;
        if (loading) real.apply(this, args);
      };
    }
  }
}

const menu = (page) => page.locator("#hud .menu");
const party = (page, part) => page.locator(`.party ${part}`);
const inMatch = (page) => menu(page).waitFor({ state: "hidden", timeout: LOOP });

async function play(game, browser) {
  const { app, port, room, modes } = GAMES[game];
  const check = (ok, what) => {
    console.log(`${ok ? "ok  " : "FAIL"} ${game}: ${what}`);
    if (!ok) failed.push(`${game}: ${what}`);
  };
  const server = spawn(root("target/release/server"), {
    env: { PORT: String(port), STATIC_DIR: root(`apps/${app}/dist`), LOG_LEVEL: "warn" },
    stdio: "inherit",
  });
  const url = `http://127.0.0.1:${port}/`;
  const open = async (who, address, viewport = { width: 960, height: 540 }) => {
    const context = await browser.newContext({ viewport });
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const page = await context.newPage();
    page.on("pageerror", (e) => failed.push(`${game} ${who}: ${e}`));
    page.on("console", (m) => m.type() === "error" && failed.push(`${game} ${who}: ${m.text()}`));
    await page.addInitScript(muteGpu);
    await page.goto(address);
    await page.locator("#hud .menu").waitFor({ timeout: LOOP });
    return page;
  };
  /** Opens the menu at the room's screen; which key does it depends on who holds the mouse. */
  const pause = async (page) => {
    for (const key of ["Escape", "KeyP", "Escape", "KeyP"]) {
      if (await menu(page).isVisible()) break;
      await page.keyboard.press(key);
      await menu(page)
        .waitFor({ timeout: 8000 })
        .catch(() => undefined);
    }
    if (game === "heist") await page.locator(".friends:visible").click();
    await party(page, ".party-list li").first().waitFor({ timeout: LOOP });
  };
  try {
    for (let i = 0; ; i++) {
      const ok = await fetch(`${url}healthz`).then(
        (r) => r.ok,
        () => false,
      );
      if (ok) break;
      if (i > 50) throw new Error("the server does not answer");
      await new Promise((done) => setTimeout(done, 200));
    }
    const a = await open("host", `${url}?scale=0.25&tier=low`);
    await a.locator(room).click();
    await party(a, ".party-name").fill('Ada <b>"');
    await a.screenshot({ path: join(out, `${game}-before.png`) });
    await party(a, ".party-create").click();
    await party(a, ".party-list li").waitFor({ timeout: LOOP });
    await party(a, ".party-share").click();
    const link = await a.evaluate(() => navigator.clipboard.readText());
    check(
      /^http:\/\/127\.0\.0\.1:\d+\/\?room=[2-9A-Z]{6}$/.test(link),
      `the link is short: ${link}`,
    );
    check(
      (await party(a, ".party-modes button").count()) === modes,
      `${modes} modes to choose from`,
    );

    const b = await open(
      "guest",
      `${link}&scale=0.25&tier=low`,
      viewportOf("iphone-18-pro", false),
    );
    await party(b, ".party-list li").nth(1).waitFor({ timeout: LOOP });
    await party(b, ".party-name").fill("Grace");
    await party(a, ".party-list li", { hasText: "Grace" }).first().waitFor({ timeout: LOOP });
    await a.getByText("Grace").waitFor({ timeout: LOOP });
    check((await party(b, ".party-list").innerText()).includes('Ada <b>"'), "names are text");
    check(await party(b, ".party-start").isHidden(), "only the host starts");
    if (modes > 1) {
      await party(a, ".party-modes button").nth(1).click();
      await party(b, '.party-modes button[aria-pressed="true"]').waitFor({ timeout: LOOP });
      const chosen = await party(b, '.party-modes button[aria-pressed="true"]').innerText();
      check(
        chosen === (await party(a, ".party-modes button").nth(1).innerText()),
        `mode: ${chosen}`,
      );
    }
    await a.screenshot({ path: join(out, `${game}-host.png`) });
    await b.screenshot({ path: join(out, `${game}-phone.png`) });
    await b.setViewportSize(viewportOf("iphone-18-pro"));
    await b.screenshot({ path: join(out, `${game}-phone-wide.png`) });

    await party(a, ".party-start").click();
    await Promise.all([inMatch(a), inMatch(b)]);
    check(true, "both are in the match");
    // The page loads again, as a phone does with a page it has dropped.
    await b.reload();
    // Who has touched the page is back in the match at once, the others get a button first. Playwright's calls
    // count as touching, now and then.
    await menu(b).waitFor({ state: "attached", timeout: LOOP });
    const rejoin = party(b, ".party-start").filter({ hasText: "Join the match" });
    void rejoin.click({ timeout: LOOP }).catch(() => undefined);
    await inMatch(b);
    await pause(b);
    check((await party(b, ".party-list li").count()) === 2, "back after a reload, no second Grace");
    check(
      (await party(b, ".party-list li").nth(1).innerText()).includes("you"),
      "in the same seat",
    );
    await pause(a);
    await a.screenshot({ path: join(out, `${game}-pause.png`) });
    await party(a, ".party-stop").click();
    await party(b, ".party-status")
      .filter({ hasText: "starts the match" })
      .waitFor({ timeout: LOOP });
    check(true, "the host ends the match and all are back in the room");
    await party(a, ".party-start").click();
    await inMatch(b);
    check(true, "and it starts again");
    await pause(a);
    await party(a, ".party-list button").click();
    await party(b, ".party-status").filter({ hasText: "removed" }).waitFor({ timeout: LOOP });
    check(!b.url().includes("room="), "the removed are out, and the page forgets the room");
  } catch (error) {
    failed.push(`${game}: ${error}`);
    for (const context of browser.contexts())
      for (const [i, page] of context.pages().entries())
        if (page.url().includes(String(port)))
          await page
            .screenshot({
              path: join(out, `${game}-failed-${browser.contexts().indexOf(context)}-${i}.png`),
            })
            .catch(() => undefined);
  } finally {
    server.kill();
  }
}

const names = process.argv[3] ? [process.argv[3]] : Object.keys(GAMES);
const browser = await chromium.launch({
  args: [
    "--enable-unsafe-webgpu",
    "--enable-features=Vulkan",
    "--use-vulkan=swiftshader",
    "--use-angle=swiftshader",
  ],
});
for (const name of names) await play(name, browser);
await browser.close();
if (failed.length > 0) {
  console.error(failed.slice(0, 12).join("\n"));
  process.exit(1);
}
