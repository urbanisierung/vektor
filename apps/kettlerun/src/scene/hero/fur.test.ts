import type { MaterialId } from "@vektor/engine";
import { Mesher } from "@vektor/shell";
import { describe, expect, it } from "vite-plus/test";
import { ball } from "../../look/forms";
import { type Coat, fur } from "./fur";

const [low, high, other] = [1, 2, 3] as MaterialId[] as [MaterialId, MaterialId, MaterialId];
const skin = () => {
  const m = new Mesher();
  ball(m, [0, 0, 0], [1, 1, 1], 24);
  return m.build(180);
};
const coat: Coat = {
  hairs: 500,
  long: 0.2,
  wide: 0.02,
  tone: ([, y]) => (y > 0 ? high : low),
};

describe("fur", () => {
  it("parts the skin by colour and lets every hair stand out of it", () => {
    const parts = new Map(fur(skin(), coat, 1));
    expect([...parts.keys()].toSorted()).toEqual([low, high]);
    let tips = 0;
    for (const { vertices } of parts.values())
      for (let i = 0; i < vertices.length; i += 8) {
        const r = Math.hypot(vertices[i]!, vertices[i + 1]!, vertices[i + 2]!);
        expect(Number.isFinite(r)).toBe(true);
        expect(r).toBeLessThan(1.35);
        if (r > 1.01) tips++;
      }
    expect(tips).toBe(500);
  });
  it("mixes in other colours, and is the same every time", () => {
    const mixed: Coat = { ...coat, mix: { [high]: [[other, 0.5]] } };
    const parts = new Map(fur(skin(), mixed, 1));
    const hairs = parts.get(other)!.indices.length / 6;
    expect(hairs).toBeGreaterThan(80);
    expect(hairs).toBeLessThan(180);
    expect(fur(skin(), mixed, 1)).toEqual(fur(skin(), mixed, 1));
  });
});
