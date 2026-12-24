import { expect, test } from "vite-plus/test";
import { PHONES, viewportOf } from "./phone.mjs";

test("portrait is the screen, landscape is turned and loses the browser bar", () => {
  expect(viewportOf("iphone-18-pro", false)).toEqual({ width: 402, height: 874 });
  expect(viewportOf("iphone-18-pro")).toEqual({ width: 874, height: 352 });
  expect(viewportOf("iphone-se")).toEqual({ width: 667, height: 325 });
});

test("an unknown phone is refused by name", () => {
  expect(Object.keys(PHONES)).toHaveLength(4);
  expect(() => viewportOf("nokia")).toThrow(/nokia.*iphone-16/);
});
