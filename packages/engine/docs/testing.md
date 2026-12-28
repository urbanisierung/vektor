# Testing

Pictures from a headless browser, also on a machine without a graphics card.

Chromium draws WebGPU in software. That takes seconds per frame, so keep the picture small and wait for a sign of your page instead of a fixed
time. These flags matter: with others the graphics process may die as soon as a canvas is shown.

```js
// shot.mjs: node shot.mjs http://localhost:5173 out.png
import { chromium } from "playwright";

const [url, out] = process.argv.slice(2);
const browser = await chromium.launch({
  args: [
    "--enable-unsafe-webgpu",
    "--enable-features=Vulkan",
    "--use-vulkan=swiftshader",
    "--use-angle=swiftshader",
  ],
});
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
await page.goto(url);
await page.waitForSelector("html[data-ready]", { timeout: 300_000, state: "attached" });
await page.screenshot({ path: out });
await browser.close();
if (errors.length > 0) throw new Error(errors.join("\n"));
```

In the page, draw a fixed number of frames without the loop, then give the sign. The picture gets sharp over some ten frames, and exposure needs a
moment to settle:

```ts
engine.resize(640, 360);
await engine.ready();
for (let i = 0; i < 12; i++) {
  engine.render(1 / 30);
  await engine.context.device.queue.onSubmittedWorkDone();
  await new Promise(requestAnimationFrame);
}
document.documentElement.dataset.ready = "";
```

- An error in the console counts as a failure: a refused shader leaves the picture black, and only the console says so.
- `meshProblem(mesh)` checks a mesh in a unit test without any GPU.
- Chromium proves nothing about Safari. Look there too, on a real device.
