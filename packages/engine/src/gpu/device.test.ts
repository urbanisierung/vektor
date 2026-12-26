import { expect, test } from "vite-plus/test";
import { isWebKit, usable } from "./device";

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit";

test("every browser on an iPhone is WebKit, also one inside an app; Chrome on a Mac is not", () => {
  expect(isWebKit(`${IPHONE} Version/27.2 Mobile/15E148 Safari/604.1`)).toBe(true);
  expect(isWebKit(`${IPHONE} Mobile/15E148`)).toBe(true);
  expect(isWebKit(`${IPHONE} CriOS/143.0.0.0 Mobile/15E148 Safari/604.1`)).toBe(true);
  expect(isWebKit(`${MAC}/605.1.15 (KHTML, like Gecko) Version/27.2 Safari/605.1.15`)).toBe(true);
  expect(isWebKit(`${MAC}/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36`)).toBe(false);
});

test("WebKit is not asked for clip distances, which its Metal code cannot write", () => {
  const all = new Set(["clip-distances", "texture-compression-etc2", "shader-f16", "unknown"]);
  expect(usable(all, false, false)).toContain("clip-distances");
  expect(usable(all, false, true)).toEqual(["shader-f16", "texture-compression-etc2"]);
  expect(usable(all, true, false)).toEqual(["shader-f16"]);
});
