import { Form, Junction, LaidNode, LaidRoad, ROAD_WIDTHS, RoadKind } from "@vektor/wayleave-wasm";
import { describe, expect, it } from "vite-plus/test";
import { lightAt, placeSigns, type Placed, SHAPE } from "./signs_place";
import { lensMeshes, railMeshes, signMeshes, tiltOf } from "./signs_shapes";

interface Way {
  kind: number;
  from: [number, number];
  to: [number, number];
  /** Node ids. */
  a?: number;
  b?: number;
  middle?: [number, number];
  form?: number;
  ring?: boolean;
}

/** Roads and nodes as `city.laid()` gives them. */
function town(ways: readonly Way[], nodes: readonly [number, number, number[]?][] = []) {
  const words = new Uint32Array(ways.length * LaidRoad.words);
  const floats = new Float32Array(words.buffer);
  ways.forEach((w, i) => {
    const at = i * LaidRoad.words;
    words[at + LaidRoad.id] = i + 1;
    words[at + LaidRoad.look] = w.kind | ((w.form ?? 0) << 8) | (w.ring ? 1 << 24 : 0);
    words[at + LaidRoad.from] = w.a ?? 100 + i * 2;
    words[at + LaidRoad.to] = w.b ?? 101 + i * 2;
    const middle = w.middle ?? [(w.from[0] + w.to[0]) / 2, (w.from[1] + w.to[1]) / 2];
    floats.set([...w.from, ...middle, ...w.to], at + LaidRoad.curveF);
    floats[at + LaidRoad.lengthF] = Math.hypot(w.to[0] - w.from[0], w.to[1] - w.from[1]);
  });
  const spots = new Uint32Array(nodes.length * LaidNode.words);
  nodes.forEach(([id, junction, first], i) => {
    const at = i * LaidNode.words;
    spots[at + LaidNode.id] = id;
    spots[at + LaidNode.look] = junction;
    spots.set(first ?? [0xffffffff, 0xffffffff], at + LaidNode.first);
  });
  return { words, spots };
}
const flat = () => 0;
const place = (t: ReturnType<typeof town>) => placeSigns(t.words, t.spots, flat);
const of = (list: readonly Placed[], shape: number) => list.filter((p) => p.shape === shape);

/** Four arms of 200 m into node 0: the first two east to west, the others north to south. */
const cross = (kind: number, other: number, junction: number) =>
  town(
    [
      { kind, from: [-200, 0], to: [0, 0], b: 0 },
      { kind, from: [200, 0], to: [0, 0], b: 0 },
      { kind: other, from: [0, -200], to: [0, 0], b: 0 },
      { kind: other, from: [0, 200], to: [0, 0], b: 0 },
    ],
    [[0, junction, [1, 2]]],
  );

/** Whether `p` comes to the node at the origin with itself on the right. */
const onTheRight = (p: Placed) => {
  // It faces who comes: out of the node. His right is the way it faces, turned.
  const [fx, fz] = [Math.cos(p.heading), Math.sin(p.heading)];
  return p.x * fz - p.z * fx > 0;
};

/** Distance from a place to the straight carriageways of a town. */
function clear(t: ReturnType<typeof town>, p: Placed): boolean {
  const f = new Float32Array(t.words.buffer);
  for (let at = 0; at < t.words.length; at += LaidRoad.words) {
    const c = f.subarray(at + LaidRoad.curveF, at + LaidRoad.curveF + 6);
    const half = ROAD_WIDTHS[t.words[at + LaidRoad.look]! & 0xff]! / 2;
    const [dx, dz] = [c[4]! - c[0]!, c[5]! - c[1]!];
    const s = Math.min(
      1,
      Math.max(0, ((p.x - c[0]!) * dx + (p.z - c[1]!) * dz) / (dx * dx + dz * dz)),
    );
    const d = Math.hypot(p.x - c[0]! - dx * s, p.z - c[1]! - dz * s);
    // On its median a highway has its rail.
    const median = d < 0.1 && half > 10;
    if (d < half && !median) return false;
  }
  return true;
}

describe("what stands at junctions", () => {
  it("puts signals at a crossing with lights, right of who comes, two groups", () => {
    const t = cross(0, 0, Junction.lights);
    const all = place(t);
    expect(of(all, SHAPE.post)).toHaveLength(4);
    expect(of(all, SHAPE.head)).toHaveLength(4);
    expect(of(all, SHAPE.walk)).toHaveLength(4);
    expect(of(all, SHAPE.mast)).toHaveLength(0);
    for (const p of of(all, SHAPE.post)) expect(onTheRight(p)).toBe(true);
    const groups = of(all, SHAPE.head).map((p) => [p.group, Math.abs(p.x) > Math.abs(p.z)]);
    expect(new Set(groups.map((g) => g.join())).size).toBe(2);
    expect(of(all, SHAPE.stop).length + of(all, SHAPE.crossing).length).toBe(0);
    for (const p of all) expect(clear(t, p), `${p.shape} at ${p.x} ${p.z}`).toBe(true);
  });
  it("reaches over the lanes of an avenue with a mast", () => {
    const t = cross(RoadKind.avenue, RoadKind.boulevard, Junction.lights);
    const all = place(t);
    expect(of(all, SHAPE.mast)).toHaveLength(2);
    expect(of(all, SHAPE.mastWide)).toHaveLength(2);
    expect(of(all, SHAPE.head)).toHaveLength(8);
    const over = of(all, SHAPE.head).filter((p) => p.y > 4);
    expect(over).toHaveLength(4);
    for (const p of over)
      expect(Math.min(Math.abs(p.x), Math.abs(p.z))).toBeLessThan(ROAD_WIDTHS[5] / 2);
  });
  it("signs a major crossing: those who wait and those who go first", () => {
    const t = cross(RoadKind.avenue, RoadKind.street, Junction.major);
    const all = place(t);
    expect(of(all, SHAPE.giveWay)).toHaveLength(2);
    expect(of(all, SHAPE.priority)).toHaveLength(2);
    expect(of(all, SHAPE.crossing)).toHaveLength(2);
    // Across from the give-way sign, so that neither hides the other.
    for (const p of of(all, SHAPE.crossing)) expect(onTheRight(p)).toBe(false);
    for (const p of of(all, SHAPE.giveWay)) {
      expect(onTheRight(p)).toBe(true);
      expect(Math.abs(p.x)).toBeLessThan(ROAD_WIDTHS[0] / 2 + 1);
    }
    for (const p of of(all, SHAPE.priority))
      expect(Math.abs(p.z)).toBeLessThan(ROAD_WIDTHS[1] / 2 + 1);
    for (const p of all) expect(clear(t, p), `${p.shape} at ${p.x} ${p.z}`).toBe(true);
  });
  it("stops everybody where everybody stops", () => {
    const all = place(cross(0, 0, Junction.stop));
    expect(of(all, SHAPE.stop)).toHaveLength(4);
    expect(of(all, SHAPE.head)).toHaveLength(0);
    expect(of(all, SHAPE.crossing)).toHaveLength(4);
  });
  it("signs a roundabout at every entry and marks its island", () => {
    const R = 22;
    const ways: Way[] = [];
    const nodes: [number, number][] = [];
    const corner = R * Math.SQRT2;
    for (let i = 0; i < 4; i++) {
      const [a, b] = [(i * Math.PI) / 2, ((i + 1) * Math.PI) / 2];
      const mid = (a + b) / 2;
      ways.push({
        kind: RoadKind.oneWay,
        from: [R * Math.cos(a), R * Math.sin(a)],
        middle: [corner * Math.cos(mid), corner * Math.sin(mid)],
        to: [R * Math.cos(b), R * Math.sin(b)],
        a: i,
        b: (i + 1) % 4,
        ring: true,
      });
      ways.push({
        kind: 0,
        from: [200 * Math.cos(a), 200 * Math.sin(a)],
        to: [R * Math.cos(a), R * Math.sin(a)],
        b: i,
      });
      nodes.push([i, Junction.round]);
    }
    const all = place(town(ways, nodes));
    expect(of(all, SHAPE.round)).toHaveLength(4);
    expect(of(all, SHAPE.crossing)).toHaveLength(4);
    expect(of(all, SHAPE.oneWay)).toHaveLength(0);
    const boards = of(all, SHAPE.chevrons);
    expect(boards).toHaveLength(4);
    for (const p of boards) {
      expect(Math.hypot(p.x, p.z)).toBeLessThan(R - ROAD_WIDTHS[RoadKind.oneWay] / 2 - 1);
      // Towards its entry.
      expect(p.x * Math.cos(p.heading) + p.z * Math.sin(p.heading)).toBeGreaterThan(0);
    }
  });
  it("shows the way of a one-way street where it begins", () => {
    const t = town(
      [
        { kind: RoadKind.oneWay, from: [0, 0], to: [200, 0], a: 0 },
        { kind: 0, from: [0, -200], to: [0, 0], b: 0 },
        { kind: 0, from: [0, 200], to: [0, 0], b: 0 },
      ],
      [[0, Junction.equal]],
    );
    const signs = of(place(t), SHAPE.oneWay);
    expect(signs).toHaveLength(1);
    expect(signs[0]!.z).toBeGreaterThan(0);
  });
  it("rails a highway, with gantries, and on a bridge only in the middle", () => {
    const long = town([{ kind: RoadKind.highway, from: [0, 0], to: [1200, 0] }]);
    const all = place(long);
    const rails = of(all, SHAPE.rail);
    const half = ROAD_WIDTHS[2] / 2;
    for (const side of [-half - 0.5, 0, half + 0.5])
      expect(rails.filter((p) => Math.abs(p.z - side) < 0.1)).toHaveLength(300);
    expect(of(all, SHAPE.gantry)).toHaveLength(2);
    expect(of(all, SHAPE.marker).length).toBe(48);
    for (const p of all) if (p.shape === SHAPE.marker) expect(clear(long, p)).toBe(true);
    const over = town([{ kind: RoadKind.highway, from: [0, 0], to: [400, 0], form: Form.bridge }]);
    new Float32Array(over.words.buffer).fill(9, LaidRoad.heightsF, LaidRoad.heightsF + 3);
    const deck = place(over);
    expect(of(deck, SHAPE.rail)).toHaveLength(100);
    for (const p of deck) expect(p.y).toBeCloseTo(9);
    const under = town([{ kind: RoadKind.highway, from: [0, 0], to: [400, 0], form: Form.tunnel }]);
    expect(place(under)).toHaveLength(0);
  });
  it("lays the rail along the slope of the ground", () => {
    const t = town([{ kind: RoadKind.ramp, from: [0, 0], to: [200, 0] }]);
    const all = placeSigns(t.words, t.spots, (x) => 10 + x * 0.05);
    for (const p of of(all, SHAPE.rail)) {
      expect(p.rise).toBeCloseTo(0.05);
      expect(p.y).toBeCloseTo(10 + p.x * 0.05);
    }
    expect(railMeshes()[tiltOf(0.05)]!.vertices).not.toEqual(signMeshes()[SHAPE.rail]!.vertices);
    expect(tiltOf(0)).toBe((railMeshes().length - 1) / 2);
    expect(tiltOf(9)).toBe(railMeshes().length - 1);
  });
  it("breaks the rail where another road crosses", () => {
    const t = town([
      { kind: RoadKind.highway, from: [-100, 0], to: [100, 0] },
      { kind: 0, from: [0, -100], to: [0, 100] },
    ]);
    for (const p of of(place(t), SHAPE.rail))
      expect(Math.abs(p.x)).toBeGreaterThan(ROAD_WIDTHS[0] / 2);
  });
  it("copes with every kind of road under every junction", () => {
    for (const kind of Object.values(RoadKind))
      for (const junction of Object.values(Junction))
        for (const p of place(cross(kind, 0, junction)))
          for (const v of [p.x, p.y, p.z, p.heading]) expect(Number.isFinite(v)).toBe(true);
  });
  it("alternates the two groups, with amber between", () => {
    for (let time = 0; time < 80; time += 0.5) {
      const [a, b] = [lightAt(time, 0), lightAt(time, 1)];
      expect(a === 0 || b === 0, `at ${time}`).toBe(true);
    }
    expect([lightAt(1, 0), lightAt(16, 0), lightAt(19, 0), lightAt(19, 1)]).toEqual([2, 1, 0, 2]);
  });
  it("has whole meshes, one for every shape", () => {
    const meshes = signMeshes();
    expect(meshes).toHaveLength(Object.keys(SHAPE).length);
    for (const { vertices, indices } of [...meshes, ...lensMeshes()]) {
      expect(Math.max(...indices)).toBe(vertices.length / 8 - 1);
      expect(vertices.length).toBeGreaterThan(0);
    }
  });
});
