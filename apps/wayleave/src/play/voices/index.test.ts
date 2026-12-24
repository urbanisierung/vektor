import { describe, expect, test } from "vite-plus/test";
import { NEWS, type NewsCode } from "../ports";
import { createVoices } from "./index";
import { TEXTS } from "./texts";

const URGENT: NewsCode[] = ["noPower", "noWater", "fire", "broke", "storm", "flood"];
const of = (code: NewsCode): string[] => Object.values(TEXTS[code]).flat();
const all = NEWS.flatMap(of);

function seeded(seed = 1): () => number {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

describe("texts", () => {
  test("every code has at least 8 sentences", () => {
    for (const code of NEWS) expect(of(code).length, code).toBeGreaterThanOrEqual(8);
  });
  test("at least 300 sentences, none twice", () => {
    expect(all.length).toBeGreaterThanOrEqual(300);
    expect(new Set(all).size).toBe(all.length);
  });
  test("every code can speak without a count", () => {
    for (const code of NEWS)
      expect(of(code).filter((s) => !s.includes("{n}")).length, code).toBeGreaterThanOrEqual(8);
  });
});

describe("voices", () => {
  test("never the same sentence within an hour, then again", () => {
    const voices = createVoices(seeded());
    const count = of("fire").length;
    const said = new Set<string>();
    for (let i = 0; i < count; i++) said.add(voices.say({ code: "fire", n: 3 }, i)!.text);
    expect(said.size).toBe(count);
    expect(voices.say({ code: "fire", n: 3 }, 3599)).toBeNull();
    expect(voices.say({ code: "fire", n: 3 }, 3600 + count)).not.toBeNull();
  });
  test("a changed count does not make a sentence new", () => {
    const voices = createVoices(() => 0);
    const seen: string[] = [];
    for (let n = 1; n <= of("newcomers").length; n++)
      seen.push(voices.say({ code: "newcomers", n: n * 1000 }, 0)!.text.replace(/[\d,]+/g, "#"));
    expect(new Set(seen).size).toBe(seen.length);
    expect(voices.say({ code: "newcomers", n: 5 }, 0)).toBeNull();
  });
  test("fills the count, keeps code and place, names the speaker", () => {
    const voices = createVoices(seeded());
    const texts: string[] = [];
    for (let i = 0; i < of("newcomers").length; i++) {
      const line = voices.say({ code: "newcomers", n: 12345, x: 4, z: 5 }, 0)!;
      expect(line).toMatchObject({ code: "newcomers", x: 4, z: 5 });
      expect(line.name.length).toBeGreaterThan(0);
      texts.push(line.text);
    }
    expect(texts.join()).toContain("12,345");
    expect(texts.join()).not.toContain("{n}");
  });
  test("no sentence with a count when the count is 0", () => {
    const voices = createVoices(seeded());
    for (const code of NEWS) {
      let line;
      while ((line = voices.say({ code, n: 0 }, 0))) expect(line.text).not.toMatch(/\{n\}|\b0\b/);
    }
  });
  test("quiet mode speaks only of urgent things", () => {
    const voices = createVoices(seeded());
    voices.quiet = true;
    for (const code of NEWS)
      expect(voices.say({ code, n: 1 }, 0) !== null, code).toBe(URGENT.includes(code));
  });
});
