import { describe, expect, test } from "vite-plus/test";
import type { Page } from "@vektor/incidents";
import { listing, matches } from "./library";

const page = (id: string, book: string, title: string, text = "", skills: string[] = []): Page => ({
  id,
  book,
  title,
  tier: 1,
  place: "desk",
  skills,
  text,
});
const pages = [
  page("a", "Kubectl", "Look", "read the logs", ["logs"]),
  page("b", "Secrets", "Barely", "base64 is a hat", ["secret"]),
  page("c", "Kubectl", "Restart", "off and on", ["rollout-restart"]),
];
const ids = (list: readonly Page[]) => list.map((p) => p.id);

describe("matches", () => {
  test("all words, anywhere in title, book, skills or text", () => {
    expect(matches(pages[1]!, "  HAT secrets ")).toBe(true);
    expect(matches(pages[1]!, "secret barely base64")).toBe(true);
    expect(matches(pages[1]!, "hat logs")).toBe(false);
    expect(matches(pages[0]!, "")).toBe(true);
  });
});

describe("listing", () => {
  test("groups by book, keeping the order of collecting", () => {
    expect(ids(listing(pages, {}))).toEqual(["a", "c", "b"]);
  });
  test("suggested pages come first", () => {
    expect(ids(listing(pages, { suggested: new Set(["b"]) }))).toEqual(["b", "a", "c"]);
  });
  test("filters by tab and search", () => {
    expect(ids(listing(pages, { tab: "Kubectl" }))).toEqual(["a", "c"]);
    expect(ids(listing(pages, { tab: "Kubectl", query: "off" }))).toEqual(["c"]);
  });
});
