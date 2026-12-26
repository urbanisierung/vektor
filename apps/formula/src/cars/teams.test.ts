import { describe, expect, it } from "vite-plus/test";
import { CARS } from "@vektor/formula-wasm";
import { COMPOUNDS, dressed, TEAMS } from "./teams";

const linear = (hex: string): number[] =>
  [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
/** What people without red, or without green cones see (Viénot 1999), linear RGB. */
const EYES: Record<string, (c: number[]) => number[]> = {
  usual: (c) => c,
  protan: ([r, g, b]) => [
    0.1124 * r! + 0.8876 * g!,
    0.1124 * r! + 0.8876 * g!,
    0.004 * r! - 0.004 * g! + b!,
  ],
  deutan: ([r, g, b]) => [
    0.2927 * r! + 0.7073 * g!,
    0.2927 * r! + 0.7073 * g!,
    -0.0223 * r! + 0.0223 * g! + b!,
  ],
};
/** Oklab, times 100. */
const lab = ([r, g, b]: number[]): number[] => {
  const l = Math.cbrt(0.4122 * r! + 0.5363 * g! + 0.0515 * b!);
  const m = Math.cbrt(0.2119 * r! + 0.6807 * g! + 0.1074 * b!);
  const s = Math.cbrt(0.0883 * r! + 0.2817 * g! + 0.63 * b!);
  return [
    0.2105 * l + 0.7936 * m - 0.0041 * s,
    1.978 * l - 2.4286 * m + 0.4506 * s,
    0.0259 * l + 0.7828 * m - 0.8087 * s,
  ].map((v) => v * 100);
};
const apart = (a: number[], b: number[]): number => Math.hypot(...a.map((v, i) => v - b[i]!));

describe("teams", () => {
  it("can be told apart, by the colour-blind too: main and second colour together", () => {
    const close: string[] = [];
    for (const [eyes, see] of Object.entries(EYES))
      TEAMS.forEach((a, i) =>
        TEAMS.slice(i + 1).forEach((b) => {
          const d = [0, 1].map((k) =>
            apart(lab(see(linear(a.colors[k]!))), lab(see(linear(b.colors[k]!)))),
          );
          if (Math.hypot(...d) < 18)
            close.push(`${eyes}: ${a.name} ${b.name} ${Math.hypot(...d).toFixed(0)}`);
        }),
      );
    expect(close).toEqual([]);
  });
  it("have a number of their own for every car, and a pattern of their own", () => {
    expect(new Set(TEAMS.flatMap((team) => team.numbers)).size).toBe(CARS);
    expect(new Set(TEAMS.map((t) => t.pattern)).size).toBe(TEAMS.length);
  });
  it("compounds differ in shape, not only in colour", () => {
    expect(new Set(COMPOUNDS.map((c) => c.strokes)).size).toBe(COMPOUNDS.length);
  });
});

describe("the player's car", () => {
  it("has the number and the helmet of the garage", () => {
    const { numbers, helmets, colors } = dressed(3, 44, 2);
    expect(numbers).toEqual([44, 44]);
    expect(helmets[0].colors[0]).toBe("#ffd23f");
    expect(colors).toBe(TEAMS[3]!.colors);
  });
  it("is the team's own without a choice", () => {
    expect(dressed(3, 0, -1)).toEqual(TEAMS[3]);
  });
});
