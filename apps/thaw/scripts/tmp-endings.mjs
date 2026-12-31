import { preview } from "vite-plus";
import { launch, mute } from "./browser.mjs";
const T = "/tmp/claude-0/s/491181853661/scratchpad/thaw/";
const server = await preview({ root: process.cwd(), preview: { port: 0 } });
const browser = await launch();
const list = [["two",0,false],["two+",0,true],["sleigh",15,false],["sleigh+",15,true],["feast",4095,false],["feast+",4095,true],["flood",3,false]];
for (const [i,[name,guests,spared]] of list.entries()) {
  const page = await browser.newPage({ viewport: { width: i % 2 ? 640 : 960, height: i % 2 ? 360 : 540 } });
  page.setDefaultTimeout(120000);
  page.on("pageerror", (e) => console.log("ERR", String(e)));
  await page.addInitScript(mute);
  await page.goto(`${server.resolvedUrls.local[0]}?tour&tier=low&texels=64`);
  await page.waitForFunction(() => window.tour && !document.querySelector(":is(#start, #loading):not([hidden])"), null, { polling: 100 });
  await page.getByRole("button", { name: "Set out" }).click();
  await page.waitForFunction(() => { document.querySelector(".frost:not([hidden])")?.click(); return !window.tour.session.paused; }, null, { polling: 100 });
  await page.evaluate(([name, guests, spared]) => {
    const w = window.tour.sim.world;
    Object.assign(w.run, { guests, spared, falls: 4, birds: 77 });
    if (name === "flood") { w.run.time = 3599.9; return; }
    w.run.time = 41 * 60;
    w.hall.things[0].kind = "eskil"; w.left = 0;
  }, [name, guests, spared]);
  await page.locator(".frost:not([hidden])").waitFor();
  await page.waitForTimeout(5500);
  await page.screenshot({ path: `${T}e-${i}a.png` });
  for (let k = 0; k < 3 && !(await page.getByRole("button", { name: "To the door" }).isVisible()); k++) { await page.locator(".frost").click({ position: { x: 90, y: 60 } }).catch(() => {}); await page.waitForTimeout(1200); if (k === 0 && spared) { await page.waitForTimeout(4500); await page.screenshot({ path: `${T}e-${i}b.png` }); } }
  await page.getByRole("button", { name: "To the door" }).waitFor();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${T}e-${i}c.png` });
  console.log("seen", name, (await page.locator("main, #hud, body").first().innerText()).replace(/\s+/g, " ").slice(0, 260));
  await page.close();
}
await browser.close(); await server.close();
