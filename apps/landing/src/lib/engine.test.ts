import { expect, test } from "vite-plus/test";
import { clock, describe, lightAt, LIGHTS, relink, slugOf } from "./engine";

test("each still shows the light of its hour", () => {
  for (const { name, hour } of LIGHTS) expect(lightAt(hour)).toBe(name);
  expect(lightAt(3)).toBe("night");
  expect(lightAt(7)).toBe("evening");
});

test("hours read like a clock", () => {
  expect(clock(17.3)).toBe("17:18");
  expect(clock(9)).toBe("9:00");
  expect(clock(11.9999)).toBe("12:00");
});

test("takes title and summary from a file", () => {
  expect(describe("# Lights\n\nLamps and\nthe sun.\n\n## More\n\nText")).toEqual({
    title: "Lights",
    summary: "Lamps and the sun.",
  });
  expect(describe("# Only a title\n\n```ts\nx\n```\n").summary).toBe("");
});

test("names the package's files", () => {
  expect(slugOf("README.md")).toBe("start");
  expect(slugOf("AGENTS.md")).toBe("agents");
  expect(slugOf("docs/first-scene.md")).toBe("first-scene");
});

test("links between the files stay on the site, other files lead to the repository", () => {
  const slugs = new Set(["start", "lights"]);
  const to = (slug: string) => `/engine/docs/${slug}/`;
  const link = (text: string, from = "docs/scene.md") => relink(text, from, slugs, to);
  expect(link("[a](./lights.md#sun)")).toBe("[a](/engine/docs/lights/#sun)");
  expect(link("[a](../README.md)")).toBe("[a](/engine/docs/start/)");
  expect(link('<a href="docs/lights.md">', "README.md")).toBe('<a href="/engine/docs/lights/">');
  expect(link("[a](../src/api.ts)")).toContain("/blob/main/packages/engine/src/api.ts");
  expect(link("[a](https://x.test/b.md) [b](#c)")).toBe("[a](https://x.test/b.md) [b](#c)");
});
