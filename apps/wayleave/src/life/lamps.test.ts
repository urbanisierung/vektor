import { Road, ROAD_WIDTHS } from "@vektor/wayleave-wasm";
import { describe, expect, it } from "vite-plus/test";
import { glowMesh, LAMP_STYLE, placeLamps, postMesh } from "./lamps_place";

/** Straight roads as `city.roads()` gives them. */
function table(roads: readonly { kind: number; from: [number, number]; to: [number, number] }[]) {
  const words = new Uint32Array(roads.length * Road.words);
  const floats = new Float32Array(words.buffer);
  roads.forEach(({ kind, from, to }, i) => {
    const at = i * Road.words;
    words[at + Road.id] = i + 1;
    words[at + Road.kind] = kind;
    const middle = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
    floats.set([...from, ...middle, ...to], at + Road.curveF);
    floats[at + Road.lengthF] = Math.hypot(to[0] - from[0], to[1] - from[1]);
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
  it("knows a style for every kind of road, and leaves tracks dark", () => {
    ROAD_WIDTHS.forEach((_, kind) => {
      const lamps = placeLamps(table([{ kind, from: [0, 0], to: [320, 0] }]), flat);
      for (const l of lamps) expect(LAMP_STYLE[l.kind]).toBeDefined();
      expect(lamps.length > 0).toBe(kind !== 8);
    });
  });
  it("has whole meshes", () => {
    for (const { vertices, indices } of [postMesh(), glowMesh()])
      expect(Math.max(...indices)).toBe(vertices.length / 8 - 1);
  });
});
it("every kind of road has a style", () => {
  expect(LAMP_STYLE).toHaveLength(ROAD_WIDTHS.length);
});
