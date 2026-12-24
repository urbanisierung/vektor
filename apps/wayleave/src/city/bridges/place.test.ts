import { Form, LaidNode, LaidRoad, RoadKind, Span } from "@vektor/wayleave-wasm";
import { expect, test } from "vite-plus/test";
import { PARTS, type Placed, placeBridges } from "./place";
import { STUFFS } from "./shapes";

type End = readonly [number, number, number];
interface Road {
  a: End;
  b: End;
  kind?: number;
  form?: number;
  style?: number;
}
/** Straight roads; ends at the same place are the same node. */
function laid(list: readonly Road[]) {
  const roads = new Uint32Array(list.length * LaidRoad.words);
  const f = new Float32Array(roads.buffer);
  const names: string[] = [];
  const nodeOf = (p: End): number => {
    const name = p.join();
    if (!names.includes(name)) names.push(name);
    return names.indexOf(name);
  };
  for (const [i, { a, b, kind = 0, form = Form.bridge, style = Span.beam }] of list.entries()) {
    const at = i * LaidRoad.words;
    roads.set([i, kind | (form << 8) | (style << 16), nodeOf(a), nodeOf(b)], at);
    const [mx, my, mz] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    f.set([a[0], a[2], mx, mz, b[0], b[2], a[1], my, b[1]], at + LaidRoad.curveF);
    f[at + LaidRoad.lengthF] = Math.hypot(a[0] - b[0], a[2] - b[2]);
  }
  const nodes = new Uint32Array(names.length * LaidNode.words);
  for (let i = 0; i < names.length; i++) nodes[i * LaidNode.words] = i;
  return [roads, nodes] as const;
}
const count = (p: Placed) => Object.fromEntries(PARTS.map((name) => [name, p[name].length / 16]));
/** x of all instances. */
const xs = (list: readonly number[]) => list.filter((_, i) => i % 16 === 12);
/** A river 100 m wide around x = 0, its bed 6 m deep. */
const river = (x: number) => (Math.abs(x) < 50 ? -6 : 2);
const ramp = (style: number, kind = 0): Road[] => [
  { a: [-160, 2, 0], b: [-60, 9, 0], style, kind },
  { a: [-60, 9, 0], b: [60, 9, 0], style, kind },
  { a: [60, 9, 0], b: [160, 2, 0], style, kind },
];

test("every kind and style of bridge gives whole, right-handed boxes", () => {
  for (const kind of Object.values(RoadKind))
    for (const style of Object.values(Span)) {
      const placed = placeBridges(...laid(ramp(style, kind)), river);
      const name = `kind ${kind}, style ${style}`;
      expect(placed.stone.length, name).toBeGreaterThan(0);
      for (const part of PARTS) {
        const m = placed[part];
        expect(m.every(Number.isFinite), `${name}, ${part}`).toBe(true);
        for (let i = 0; i < m.length; i += 16) {
          const [a, b, c, , d, e, f, , g, h, k] = m.slice(i, i + 11) as number[];
          const turn =
            a! * (e! * k! - f! * h!) - b! * (d! * k! - f! * g!) + c! * (d! * h! - e! * g!);
          expect(turn, `${name}, ${part}`).toBeGreaterThan(0);
        }
      }
    }
});

test("a low bridge stands on piers, a long one hangs", () => {
  const beam = count(placeBridges(...laid(ramp(Span.beam)), river));
  expect(beam["column"]).toBeGreaterThan(4);
  expect(beam["cable"]).toBe(0);
  const arch = count(placeBridges(...laid(ramp(Span.arch)), river));
  expect(arch["cable"]).toBeGreaterThan(8);
  expect(arch["beacon"]).toBe(0);
  const hung = count(placeBridges(...laid(ramp(Span.cable)), river));
  expect(hung["beacon"]).toBe(4);
  expect(hung["cable"]).toBeGreaterThan(16);
});

test("no pier stands on the road below, and walls end before it", () => {
  const under: Road = { a: [-90, 2, -100], b: [-90, 2, 100], form: Form.ground };
  const deck: Road[] = [
    { a: [-160, 0, 0], b: [-110, 7, 0] },
    { a: [-110, 7, 0], b: [60, 7, 0] },
    { a: [60, 7, 0], b: [130, 0, 0] },
  ];
  const { column, stone } = placeBridges(...laid([...deck, under]), () => 0);
  expect(column.length).toBeGreaterThan(0);
  for (const x of [...xs(column), ...xs(stone)]) expect(Math.abs(x + 90)).toBeGreaterThan(5);
});

test("a tunnel has a mouth at each end that is seen", () => {
  const { mouth, bank } = placeBridges(
    ...laid([
      { a: [-200, 0, 0], b: [-100, 0, 0], form: Form.ground },
      { a: [-100, 0, 0], b: [0, -8, 0], form: Form.tunnel },
      { a: [0, -8, 0], b: [100, 0, 0], form: Form.tunnel },
      { a: [100, 0, 0], b: [200, 0, 0], form: Form.ground },
    ]),
    () => 0,
  );
  expect(xs(mouth).map(Math.round)).toEqual([-99, 99]);
  expect(bank).toHaveLength(32);
});

test("has whole meshes", () => {
  for (const part of PARTS) {
    const { vertices, indices } = STUFFS[part].mesh();
    expect(vertices.length % 8).toBe(0);
    expect(Math.max(...indices)).toBeLessThan(vertices.length / 8);
  }
});
