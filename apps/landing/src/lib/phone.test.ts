import { expect, test } from "vite-plus/test";
import { GAMES } from "./game";
import { HANDHELD, homeHint, injectHome, isHandheld, manifest } from "./phone";

const media =
  (...yes: string[]) =>
  (query: string) => ({ matches: yes.includes(query) });
const iphone = { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)", maxTouchPoints: 5 };

test("a phone or tablet is a coarse pointer without hover", () => {
  expect(isHandheld(media(HANDHELD))).toBe(true);
  expect(isHandheld(media())).toBe(false);
});

test("the home screen hint is for iPhone and iPad that are not standalone yet", () => {
  expect(homeHint(iphone, media())).toBe(true);
  const ipad = { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X)", maxTouchPoints: 5 };
  expect(homeHint(ipad, media())).toBe(true);
  expect(homeHint({ ...ipad, maxTouchPoints: 0 }, media())).toBe(false);
  expect(homeHint({ userAgent: "Android", maxTouchPoints: 5 }, media())).toBe(false);
  expect(homeHint({ ...iphone, standalone: true }, media())).toBe(false);
  expect(homeHint(iphone, media("(display-mode: standalone)"))).toBe(false);
  expect(homeHint(iphone, media("(display-mode: fullscreen)"))).toBe(false);
});

test("a game on the home screen starts full screen, sideways, without a server", () => {
  const made = manifest("tag", GAMES.tag.name);
  expect(made).toMatchObject({
    name: "Parkour Tag",
    start_url: "./index.html?offline",
    display: "fullscreen",
    orientation: "landscape",
  });
  expect(made.background_color).toMatch(/^#/);
  expect(made.icons.map((icon) => icon.sizes)).toEqual(["180x180", "512x512"]);
  expect(manifest("crashloop", "CrashLoopBackOff").orientation).toBe("any");
  expect(manifest("happypath", "Happy Path").orientation).toBe("any");
});

test("the copied page gets the manifest and Apple's tags, once", () => {
  const html = injectHome("<head><title>x</title></head><body></body>", "A & B");
  for (const part of [
    '<link rel="manifest" href="./manifest.webmanifest"',
    '<link rel="apple-touch-icon" href="./icon-180.png"',
    'name="apple-mobile-web-app-capable" content="yes"',
    'name="mobile-web-app-capable" content="yes"',
    'name="apple-mobile-web-app-title" content="A &amp; B"',
    'name="apple-mobile-web-app-status-bar-style" content="black-translucent"',
  ])
    expect(html.split(part)).toHaveLength(2);
  expect(html.indexOf("manifest")).toBeLessThan(html.indexOf("</head>"));
  expect(() => injectHome("<body></body>", "x")).toThrow();
});
