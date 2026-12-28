import { describe, expect, test } from "vite-plus/test";
import { boxDirection, createSchedule, faceViewProj, probeWeight } from "./probes";
import { mat4 } from "../math";

type V3 = [number, number, number];

/** WebGPU's cube face selection, inverted: the direction of texel (u, v) on a face. */
const direction = (face: number, u: number, v: number): V3 => {
  const s = 2 * u - 1;
  const t = 2 * v - 1;
  const table: V3[] = [
    [1, -t, -s],
    [-1, -t, s],
    [s, 1, t],
    [s, -1, -t],
    [s, -t, 1],
    [-s, -t, -1],
  ];
  return table[face]!;
};

describe("cube faces", () => {
  test("each texel is drawn where WebGPU samples it", () => {
    const eye: V3 = [3, -2, 5];
    const m = mat4();
    for (let face = 0; face < 6; face++) {
      faceViewProj(m, face, eye, 0.1);
      for (const [u, v] of [
        [0.5, 0.5],
        [0.1, 0.2],
        [0.9, 0.3],
        [0.3, 0.85],
      ] as const) {
        const d = direction(face, u, v);
        const p = [eye[0] + 4 * d[0], eye[1] + 4 * d[1], eye[2] + 4 * d[2], 1];
        const clip = [0, 1, 2, 3].map((r) => p.reduce((sum, x, c) => sum + m[c * 4 + r]! * x, 0));
        const [x, y, z, w] = clip as [number, number, number, number];
        expect(w).toBeCloseTo(4);
        expect(x / w / 2 + 0.5).toBeCloseTo(u);
        expect(0.5 - y / w / 2).toBeCloseTo(v);
        expect(z / w).toBeCloseTo(0.1 / 4);
      }
    }
  });
});

describe("box projection", () => {
  const box = { position: [0, 1, 0], min: [-4, 0, -2], max: [4, 3, 2] } as const;

  test("aims at where the ray leaves the box, seen from the probe", () => {
    const out: V3 = [0, 0, 0];
    boxDirection(out, [2, 0, 0], [0, 1, 0], box);
    expect(out).toEqual([2, 2, 0]);
    boxDirection(out, [2, 1, 0], [-1, 0, 0], box);
    expect(out).toEqual([-4, 0, 0]);
  });

  test("a point outside is moved onto the box first", () => {
    const out: V3 = [0, 0, 0];
    boxDirection(out, [5, 1, 0], [0, 0, 1], box);
    expect(out).toEqual([4, 0, 2]);
  });

  test("weight is full inside and on the faces, and fades outside", () => {
    expect(probeWeight([4, 0, 2], box)).toBe(1);
    expect(probeWeight([4.75, 1, 0], box)).toBeCloseTo(0.5);
    expect(probeWeight([5.5, 1, 0], box)).toBe(0);
    // A slab's thickness up or down is another storey.
    expect(probeWeight([0, 3.3, 0], box)).toBeCloseTo(0);
  });
});

describe("capture schedule", () => {
  const probes = [{ position: [0, 0, 0] }, { position: [10, 0, 0] }, { position: [20, 0, 0] }];

  test("whole probes first, nearest to the camera first", () => {
    const s = createSchedule();
    const order = [0, 1, 2].map(() => {
      const step = s.next(probes, [19, 0, 0]);
      expect([step.face, step.faces, step.filter]).toEqual([0, 6, true]);
      return step.probe;
    });
    expect(order).toEqual([2, 1, 0]);
  });

  test("a slow GPU gets a probe face by face, and finishes it even if everything starts again", () => {
    const s = createSchedule();
    const step = () => ({ ...s.next(probes, [19, 0, 0], 1) });
    const first = [step(), step()];
    s.restart();
    first.push(step(), step(), step(), step());
    expect(first.map((x) => [x.probe, x.face, x.faces])).toEqual(
      [0, 1, 2, 3, 4, 5].map((face) => [2, face, 1]),
    );
    expect(first.map((x) => x.filter)).toEqual([false, false, false, false, false, true]);
    // Half of it showed what was before: once more.
    const again = Array.from({ length: 7 }, step);
    expect(again.map((x) => x.probe)).toEqual([2, 2, 2, 2, 2, 2, 1]);
    expect(s.whole(3)).toBe(false);
    for (let i = 0; i < 11; i++) step();
    expect(s.whole(3)).toBe(true);
  });

  test("then one face per frame, filtering after the sixth", () => {
    const s = createSchedule();
    for (let i = 0; i < 3; i++) s.next(probes, [0, 0, 0]);
    const steps = Array.from({ length: 19 }, () => ({ ...s.next(probes, [0, 0, 0]) }));
    expect(steps.map((x) => x.probe)).toEqual([
      0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 0,
    ]);
    expect(steps.slice(0, 7).map((x) => x.face)).toEqual([0, 1, 2, 3, 4, 5, 0]);
    expect(steps.slice(0, 7).map((x) => x.filter)).toEqual([
      false,
      false,
      false,
      false,
      false,
      true,
      false,
    ]);
    expect(steps.every((x) => x.faces === 1)).toBe(true);
  });

  test("restart captures everything again", () => {
    const s = createSchedule();
    for (let i = 0; i < 5; i++) s.next(probes, [0, 0, 0]);
    s.restart();
    const step = s.next(probes, [0, 0, 0]);
    expect([step.probe, step.faces]).toEqual([0, 6]);
  });
});
