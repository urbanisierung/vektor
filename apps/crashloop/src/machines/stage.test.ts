import type { BatchDesc, MeshData } from "@vektor/engine";
import { expect, test, vi } from "vite-plus/test";
import { fit, Label } from "./lettering";
import { Pose, Stage } from "./stage";

const mesh: MeshData = { vertices: new Float32Array(24), indices: new Uint32Array([0, 1, 2]) };
const look = { baseColor: [1, 1, 1] } as const;

function setup() {
  const batches: BatchDesc[] = [];
  const writes: Float32Array[] = [];
  const stage = new Stage({
    addMesh: vi.fn(() => 0 as never),
    addMaterial: vi.fn(() => 0 as never),
    addBatch: (desc) => (batches.push(desc), { visible: true }),
    createTransforms: () => ({ buffer: null as never, write: (m) => void writes.push(m.slice()) }),
  });
  return { stage, batches, writes };
}
/** The matrix of the only piece on the GPU, applied to a point. */
const apply = (all: Float32Array, [x, y, z]: readonly number[]): number[] => {
  const at = [...Array(all.length / 16).keys()].find((i) => all[i * 16 + 15] === 1)! * 16;
  const m = all.subarray(at, at + 16);
  return [0, 1, 2].map(
    (r) => Math.round((m[r]! * x! + m[4 + r]! * y! + m[8 + r]! * z! + m[12 + r]!) * 1e4) / 1e4 + 0,
  );
};

test("pieces of a room share batches; only what moved is written", () => {
  const { stage, batches, writes } = setup();
  const part = stage.part(mesh, look);
  expect(stage.part(mesh, look)).toBe(part);
  const pieces = Array.from({ length: 9 }, () => part.add(3));
  part.add(4);
  expect(batches.map((b) => b.room)).toEqual([3, 3, 4]);
  stage.flush();
  expect(writes).toHaveLength(3);
  stage.flush();
  expect(writes).toHaveLength(3);
  pieces[0]!.set(new Pose(0, 0, 0), 1, 2, 3);
  stage.flush();
  expect(writes).toHaveLength(4);
  pieces[0]!.remove();
  part.add(3);
  expect(batches).toHaveLength(3);
});

test("a piece is turned and moved as seen from its pose", () => {
  const { stage, writes } = setup();
  const piece = stage.part(mesh, look).add(-1);
  const east = new Pose(10, 0, 0, Math.PI / 2); // looks along +X
  const point = (p: number[]): number[] => {
    stage.flush();
    return apply(writes.at(-1)!, p);
  };
  piece.set(east, 0, 1, 2);
  expect(point([0, 0, 0])).toEqual([12, 1, 0]);
  expect(point([1, 0, 0])).toEqual([12, 1, -1]);
  expect(east.point(1, 0, 2).map((v) => Math.round(v))).toEqual([12, 0, -1]);
  piece.set(new Pose(0, 0, 0), 0, 0, 0, 1, 1, 1, 0, Math.PI / 2);
  expect(point([0, 1, 0])).toEqual([0, 0, 1]);
  piece.set(new Pose(0, 0, 0), 0, 0, 0, 1, 1, 1, 0, 0, Math.PI / 2);
  expect(point([1, 0, 0])).toEqual([0, 1, 0]);
});

test("a span goes from one end to the other, right side out", () => {
  const { stage, writes } = setup();
  const piece = stage.part(mesh, look).add(-1);
  for (const [a, b] of [
    [
      [1, 2, 3],
      [4, 0, -1],
    ],
    [
      [0, 0, 0],
      [0, 3, 0],
    ],
    [
      [0, 3, 0],
      [0, 0, 0],
    ],
    [
      [0, 0, 0],
      [-2, 0, 0],
    ],
  ] as [number[], number[]][]) {
    piece.span(a[0]!, a[1]!, a[2]!, b[0]!, b[1]!, b[2]!, 0.5);
    stage.flush();
    const all = writes.at(-1)!;
    expect(apply(all, [0, 0, 0])).toEqual(a);
    expect(apply(all, [0, 1, 0])).toEqual(b);
    const [x, y, z] = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ].map((p) => apply(all, p).map((v, k) => v - a[k]!)) as [number[], number[], number[]];
    expect(Math.hypot(...x)).toBeCloseTo(0.5, 3);
    expect(Math.hypot(...z)).toBeCloseTo(0.5, 3);
    const det =
      x[0]! * (y[1]! * z[2]! - y[2]! * z[1]!) -
      x[1]! * (y[0]! * z[2]! - y[2]! * z[0]!) +
      x[2]! * (y[0]! * z[1]! - y[1]! * z[0]!);
    expect(det).toBeGreaterThan(0);
  }
});

test("a label shows its text, and gives the letters back", () => {
  const { stage } = setup();
  const label = new Label(stage, 0, look, new Pose(0, 0, 0), [0, 0, 0], 0.1);
  const used = (): number =>
    stage.chunks.reduce((n, c) => n + c.data.length / 16 - c.free.length, 0);
  label.write("redis-0");
  expect(used()).toBe(7);
  label.write("ok");
  expect(used()).toBe(2);
  label.remove();
  expect(used()).toBe(0);
  expect(fit("ingress-nginx-controller", 0.1, 1)).toMatch(/^ingre.*\.\..*r$/);
  expect(fit("redis", 0.1, 1)).toBe("redis");
});
