import { Form, LaidRoad, ROAD_WIDTHS } from "@vektor/wayleave-wasm";
import { describe, expect, it } from "vite-plus/test";
import { glowMesh, placeLamps, postMesh } from "./lamps_place";

/** Straight roads as `city.laid()` gives them. */
function table(
  roads: readonly {
    kind: number;
    from: [number, number];
    to: [number, number];
    form?: number;
    high?: number;
  }[],
) {
  const words = new Uint32Array(roads.length * LaidRoad.words);
  const floats = new Float32Array(words.buffer);
  roads.forEach(({ kind, from, to, form = Form.ground, high = 0 }, i) => {
    const at = i * LaidRoad.words;
    words[at + LaidRoad.id] = i + 1;
    words[at + LaidRoad.look] = kind | (form << 8);
    const middle = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
    floats.set([...from, ...middle, ...to], at + LaidRoad.curveF);
    floats.set([high, high, high], at + LaidRoad.heightsF);
    floats[at + LaidRoad.lengthF] = Math.hypot(to[0] - from[0], to[1] - from[1]);
  });
  return words;
}
const flat = () => 0;

describe("street lamps", () => {
  it("stands beside the carriageway, alternating along a street, the head over it", () => {
    const lamps = placeLamps(table([{ kind: 0, from: [0, 0], to: [320, 0] }]), flat);
    expect(lamps).toHaveLength(10);
    for (const [i, l] of lamps.entries()) {
      expect(Math.abs(l.z)).toBeGreaterThan(ROAD_WIDTHS[0] / 2);
      expect(Math.sign(l.z)).toBe(i % 2 ? -1 : 1);
      expect(Math.abs(l.hz)).toBeLessThan(ROAD_WIDTHS[0] / 2);
      expect(l.y).toBeCloseTo(0.4);
    }
  });
  it("lines both sides of an avenue", () => {
    const lamps = placeLamps(table([{ kind: 1, from: [0, 0], to: [320, 0] }]), flat);
    expect(lamps).toHaveLength(20);
  });
  it("leaves the crossing road free", () => {
    const lamps = placeLamps(
      table([
        { kind: 1, from: [-200, 0], to: [200, 0] },
        { kind: 1, from: [0, -200], to: [0, 200] },
      ]),
      flat,
    );
    const half = ROAD_WIDTHS[1] / 2;
    for (const l of lamps) expect(Math.min(Math.abs(l.x), Math.abs(l.z))).toBeGreaterThan(half);
  });
  it("stands on the deck of a bridge, also over another road", () => {
    const over = { kind: 0, from: [0, 0], to: [320, 0], form: Form.bridge, high: 12 } as const;
    const alone = placeLamps(table([{ ...over, from: [0, 0], to: [320, 0] }]), flat);
    const lamps = placeLamps(
      table([
        { ...over, from: [0, 0], to: [320, 0] },
        { kind: 1, from: [16, -200], to: [16, 200] },
      ]),
      flat,
    );
    const up = lamps.filter((l) => l.y > 1);
    expect(up).toHaveLength(alone.length);
    for (const l of up) expect(l.y).toBeCloseTo(12);
  });
  it("has none over a tunnel", () => {
    const road = { kind: 0, from: [0, 0], to: [320, 0], form: Form.tunnel } as const;
    expect(placeLamps(table([{ ...road, from: [0, 0], to: [320, 0] }]), flat)).toHaveLength(0);
  });
  it("has whole meshes", () => {
    for (const { vertices, indices } of [postMesh(), glowMesh()])
      expect(Math.max(...indices)).toBe(vertices.length / 8 - 1);
  });
});
