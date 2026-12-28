import { expect, test } from "vite-plus/test";
import { type Drawn, graphicsLines } from "./graphics";

const CHROME = "Mozilla/5.0 (X11; Linux x86_64) Chrome/161.0.0.0 Safari/537.36";
const now: Drawn = {
  card: "nvidia lovelace",
  speed: 4.23,
  tier: "high",
  drawn: [1440, 810],
  shown: [1920, 1080],
  took: 8.24,
  simpler: false,
  agent: CHROME,
};

test("says that the graphics card draws, and at which size", () => {
  const text = graphicsLines(now).join("\n");
  expect(text).toContain("Hardware acceleration: ON");
  expect(text).toContain("(nvidia lovelace)");
  expect(text).toContain("1440 x 810 and enlarged to 1920 x 1080");
  expect(text).toContain("8.2 ms");
  expect(text).not.toContain("simpler");
});

test("without the graphics card it says how to switch it on", () => {
  const text = graphicsLines({ ...now, card: "google swiftshader" }).join("\n");
  expect(text).toContain("Hardware acceleration: OFF");
  expect(text).toContain("chrome://settings/system");
});

test("leaves out what is not known", () => {
  const text = graphicsLines({
    ...now,
    card: "",
    speed: undefined,
    took: Infinity,
    drawn: now.shown,
    simpler: true,
  }).join("\n");
  expect(text).toContain("your graphics card.");
  expect(text).toContain("full resolution, 1920 x 1080");
  expect(text).toContain("simpler graphics");
  expect(text).not.toMatch(/Speed|Infinity|undefined/);
});
