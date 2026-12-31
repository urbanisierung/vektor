import { preview } from "vite-plus";
import { launch } from "./browser.mjs";
const out = "/tmp/claude-0/s/491181853661/scratchpad/lostproperty/r";
const server = await preview({ root: process.cwd(), preview: { port: 0 } });
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(`${server.resolvedUrls.local[0]}?tour&texels=64`);
await page.waitForFunction(() => window.tour, null, { timeout: 200000 });
await page.getByRole("button", { name: "Begin", exact: true }).click();
await page.waitForFunction(() => window.tour.play.playing && window.tour.play.director.speaking, null, { timeout: 200000 });
for (const [at, who] of [["far", ""], ["tomorrow", ""], ["platform", "halt"], ["shelves", ""], ["bank", "dunn"], ["forgood", ""]]) {
  await page.evaluate(async ([at]) => {
    const { kept, begin, play } = window.tour;
    const s = play.real.state;
    s.at = at;
    kept.games[kept.slot].state = s;
    begin(kept.slot, false);
  }, [at]);
  await page.waitForFunction((at) => window.tour.play.real.state.at === at && !window.tour.world.loading && window.tour.play.playing, at, { timeout: 200000 });
  await page.waitForTimeout(9000);
  if (who) {
    await page.evaluate(async (who) => {
      const p = window.tour.play;
      while (p.busy) { p.since = 1; p.skip(); await new Promise((g) => setTimeout(g, 100)); }
      p.perform({ verb: "talk", target: who });
    }, who).catch((e) => console.log(e.message));
    await page.locator(".talk button").first().waitFor({ timeout: 60000 }).catch(() => console.log("no talk"));
    await page.waitForTimeout(15000);
  }
  await page.screenshot({ path: `${out}-${at}.png`, timeout: 120000 });
  console.log(at);
}
await browser.close();
await server.close();
