/** Street lamps: twin globes along Michigan Avenue, short arms with amber light under the railway, tall arms along the lake. */
import { Mesher, type V3 } from "@vektor/shell";
import { SPACING, type Course } from "../../../course/course";
import type { Part, Stage } from "../../../part";
import { createLamps, type LampLook } from "../../../street/lamps";

function globe(m: Mesher, [x, y, z]: V3, r: number): void {
  const ball = new Mesher();
  ball.lathe(
    [0, 0.2, 0.4, 0.6, 0.8, 1].map((t): [number, number] => [
      -Math.cos(t * Math.PI) * r,
      Math.sin(t * Math.PI) * r,
    ]),
    10,
    [0, 0, 0],
    "y",
  );
  m.append(ball, { at: [x, y, z] });
}
const GLOBES: LampLook = {
  every: 23,
  light: [0.6, 5.5],
  colour: [128, 92, 54],
  post() {
    const m = new Mesher();
    m.box([0, 0.45, 0], [0.24, 0.45, 0.24], 0.08);
    m.box([0, 1, 0], [0.15, 0.12, 0.15], 0.05);
    m.pipe(
      [
        [0, 0.9, 0],
        [0, 5.1, 0],
      ],
      0.085,
      10,
    );
    m.pipe(
      [
        [-0.62, 5.05, 0],
        [-0.45, 4.85, 0],
        [0, 4.8, 0],
        [0.45, 4.85, 0],
        [0.62, 5.05, 0],
      ],
      0.045,
      6,
    );
    for (const x of [-0.62, 0, 0.62]) m.box([x, x ? 5.1 : 5.5, 0], [0.13, 0.05, 0.13], 0.03);
    m.pipe(
      [
        [0, 5, 0],
        [0, 5.5, 0],
      ],
      0.05,
      6,
    );
    return m;
  },
  metal: { baseColor: [0.025, 0.035, 0.03], roughness: 0.45, metallic: 0.4 },
  glass() {
    const m = new Mesher();
    globe(m, [-0.62, 5.4, 0], 0.25);
    globe(m, [0.62, 5.4, 0], 0.25);
    globe(m, [0, 5.82, 0], 0.28);
    return m;
  },
  glow: { baseColor: [0.5, 0.45, 0.4], emissive: [15, 10.6, 6], atNight: true },
};
const LOW: LampLook = {
  every: 26,
  light: [1.1, 4.35],
  colour: [88, 50, 19],
  post() {
    const m = new Mesher();
    m.pipe(
      [
        [0, 0, 0],
        [0, 4.2, 0],
        [0.2, 4.55, 0],
        [0.95, 4.6, 0],
      ],
      0.06,
      7,
    );
    m.box([1.1, 4.56, 0], [0.3, 0.06, 0.13], 0.04);
    return m;
  },
  metal: { baseColor: [0.06, 0.065, 0.06], roughness: 0.55, metallic: 0.4 },
  glass() {
    const m = new Mesher();
    m.box([1.1, 4.49, 0], [0.25, 0.022, 0.1]);
    return m;
  },
  glow: { baseColor: [0.4, 0.35, 0.3], emissive: [30, 15, 5], atNight: true },
};

/** Metres of the course and what stands along them; nothing told: tall arms. */
const STRETCHES: readonly (readonly [from: number, to: number, look?: LampLook])[] = [
  [0, 1800],
  [1800, 3800, GLOBES],
  [3820, 4860],
  [4900, 6960, LOW],
  [7000, 10_020],
];
function part(course: Course, from: number, to: number): Course {
  const points = course.points.slice(from / SPACING, to / SPACING + 1);
  return {
    points,
    length: (points.length - 1) * SPACING,
    signals: course.signals.map((q) => ({ ...q, s: q.s - from })),
  };
}
export function createStreetLamps(stage: Stage): Part {
  const parts = STRETCHES.map(([from, to, look]) =>
    createLamps({ ...stage, course: part(stage.course, from, to) }, look),
  );
  return {
    update(frame) {
      for (const p of parts) p.update(frame);
    },
  };
}
