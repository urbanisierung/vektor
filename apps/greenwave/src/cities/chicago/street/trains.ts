/** Trains on the elevated railway: cars of stainless steel with lit windows, blue sparks where they take their current. */
import { Mesher, type V3 } from "@vektor/shell";
import { type Part, shine, type Stage } from "../../../part";
import { LINE_COUNT, steps, TRACK } from "./rail";

const LONG = 14.6;
const HALF = 1.38;
/** From one car's middle to the next. */
const NEXT = 15.1;
const CARS = 6;
const EVERY = 2;
const SPEED = 10.5;
/** Line, direction, and where in its round it begins. */
const TRAINS = [
  [0, 1, 0.1],
  [0, 1, 0.6],
  [0, -1, 0.35],
  [0, -1, 0.85],
  [1, 1, 0.3],
  [1, -1, 0.7],
] as const;

/** Its outline over the rails, from the sill on the right over the roof to the left: x, y. */
const SHAPE = [
  [HALF, 0.95],
  [HALF, 2.95],
  [HALF - 0.16, 3.32],
  [HALF - 0.6, 3.52],
  [0, 3.6],
] as const;

/** A car with its front at +z; `end`: with a cab there. */
function car() {
  const [steel, glass, dark, board] = [new Mesher(), new Mesher(), new Mesher(), new Mesher()];
  const h = LONG / 2;
  const whole = [
    ...SHAPE,
    ...SHAPE.slice(0, -1)
      .map(([x, y]) => [-x, y] as const)
      .toReversed(),
  ];
  whole.slice(1).forEach(([bx, by], i) => {
    const [ax, ay] = whole[i]!;
    steel.face(
      [
        [ax, ay, -h],
        [bx, by, -h],
        [bx, by, h],
        [ax, ay, h],
      ],
      [by - ay, ax - bx, 0],
    );
  });
  for (const s of [-1, 1]) {
    steel.face(
      whole.map(([x, y]): V3 => [x, y, s * h]),
      [0, 0, s],
    );
    // A door in the end wall, a pane at both of its sides.
    for (const x of [-0.85, 0, 0.85])
      glass.face(
        [
          [x - 0.3, 1.9, s * (h + 0.012)],
          [x + 0.3, 1.9, s * (h + 0.012)],
          [x + 0.3, 2.85, s * (h + 0.012)],
          [x - 0.3, 2.85, s * (h + 0.012)],
        ],
        [0, 0, s],
      );
    board.face(
      [
        [-0.6, 3.0, s * (h + 0.015)],
        [0.6, 3.0, s * (h + 0.015)],
        [0.6, 3.25, s * (h + 0.015)],
        [-0.6, 3.25, s * (h + 0.015)],
      ],
      [0, 0, s],
    );
    const x = s * (HALF + 0.012);
    const pane = (from: number, to: number, low: number, m: Mesher): void =>
      m.face(
        [
          [x, low, from],
          [x, 2.72, from],
          [x, 2.72, to],
          [x, low, to],
        ],
        [s, 0, 0],
      );
    // Two double doors a side, windows between.
    for (const [from, to, n] of [
      [-6.9, -4.6, 2],
      [-2.7, 2.7, 4],
      [4.6, 6.9, 2],
    ] as const)
      for (let i = 0; i < n; i++) {
        const w = (to - from) / n;
        pane(from + w * i + 0.09, from + w * (i + 1) - 0.09, 1.78, glass);
      }
    for (const z of [-3.65, 3.65]) {
      for (const d of [-0.34, 0.34]) pane(z + d - 0.22, z + d + 0.22, 1.5, glass);
      dark.box([s * HALF, 1.85, z], [0.02, 0.9, 0.02]);
      dark.box([s * HALF, 1.85, z - 0.72], [0.015, 0.95, 0.015]);
      dark.box([s * HALF, 1.85, z + 0.72], [0.015, 0.95, 0.015]);
    }
    // Ribs along the sill.
    for (const y of [1.05, 1.2, 1.35]) steel.box([s * HALF, y, 0], [0.018, 0.025, h - 0.05]);
  }
  dark.box([0, 0.78, 0], [HALF - 0.12, 0.17, h - 0.1]);
  for (const z of [-4.9, 4.9]) {
    dark.box([0, 0.42, z], [1.05, 0.2, 1.35], 0.05);
    for (const d of [-0.95, 0.95])
      for (const s of [-1, 1]) dark.box([s * 0.74, 0.35, z + d], [0.06, 0.35, 0.35], 0.05);
  }
  steel.box([0, 3.72, 2.4], [0.75, 0.14, 1.6], 0.06);
  steel.box([0, 3.72, -2.4], [0.75, 0.14, 1.6], 0.06);
  return { steel, glass, dark, board };
}
function lights(end: 1 | -1): Mesher {
  const m = new Mesher();
  for (const x of [-0.95, 0.95])
    m.box([x, 1.35, end * (LONG / 2 + 0.03)], [0.13, 0.09, 0.03], 0.03);
  return m;
}

export function createTrains({ engine }: Stage): Part {
  const paths = Array.from({ length: LINE_COUNT }, (_, line) => {
    const all = steps(line, EVERY);
    return {
      long: (all.length - 2) * EVERY,
      at: Float32Array.from(all.flatMap(({ at, ahead }) => [...at, ...ahead])),
    };
  });
  const count = TRAINS.length * CARS;
  const matrices = new Float32Array(count * 16);
  const transforms = engine.createTransforms(count);
  const { steel, glass, dark, board } = car();
  const every = Uint32Array.from({ length: count }, (_, i) => i);
  const add = (
    m: Mesher,
    material: Parameters<typeof engine.addMaterial>[0],
    instances = every,
  ): void => {
    engine.addBatch({
      mesh: engine.addMesh(m.build(30)),
      material: engine.addMaterial(material),
      transforms,
      instances,
      castsShadow: false,
    });
  };
  add(steel, { baseColor: [0.5, 0.51, 0.52], roughness: 0.34, metallic: 0.85 });
  add(glass, { baseColor: [0.1, 0.1, 0.1], emissive: [3.4, 3.2, 2.7], atNight: true });
  add(dark, { baseColor: [0.02, 0.02, 0.02], roughness: 0.7 });
  add(board, { baseColor: [0.02, 0.02, 0.02], emissive: [7, 3, 0.4], atNight: true });
  const first = Uint32Array.from(TRAINS, (_, t) => t * CARS);
  const last = Uint32Array.from(TRAINS, (_, t) => t * CARS + CARS - 1);
  add(lights(1), { baseColor: [0.4, 0.4, 0.4], emissive: [26, 25, 21] }, first);
  add(lights(-1), { baseColor: [0.2, 0.01, 0.01], emissive: [9, 0.2, 0.1] }, last);

  let time = 0;
  const { camera } = engine;
  return {
    update({ dt }) {
      time += dt;
      for (let t = 0; t < TRAINS.length; t++) {
        const [line, way, begin] = TRAINS[t]!;
        const { long, at } = paths[line]!;
        const nose = (begin * long + time * SPEED) % long;
        for (let c = 0; c < CARS; c++) {
          const m = (t * CARS + c) * 16;
          const done = nose - c * NEXT - LONG / 2;
          const s = way > 0 ? done : long - done;
          // Not there yet, or gone: no size.
          const on = s > 0 && s < long ? 1 : 0;
          const u = Math.max(0, Math.min(long, s)) / EVERY;
          const i = Math.floor(u);
          const f = u - i;
          const o = i * 5;
          const ax = (at[o + 3]! + (at[o + 8]! - at[o + 3]!) * f) * way;
          const az = (at[o + 4]! + (at[o + 9]! - at[o + 4]!) * f) * way;
          // Each way has the track on its right.
          const x = at[o]! + (at[o + 5]! - at[o]!) * f - az * TRACK;
          const y = at[o + 1]! + (at[o + 6]! - at[o + 1]!) * f;
          const z = at[o + 2]! + (at[o + 7]! - at[o + 2]!) * f + ax * TRACK;
          matrices[m] = az * on;
          matrices[m + 2] = -ax * on;
          matrices[m + 5] = on;
          matrices[m + 8] = ax * on;
          matrices[m + 10] = az * on;
          matrices[m + 12] = x;
          matrices[m + 13] = y;
          matrices[m + 14] = z;
          matrices[m + 15] = 1;
          if (!on) continue;
          const [dx, dz] = [x - camera.position[0]!, z - camera.position[2]!];
          if (dx * dx + dz * dz > 110 * 110) continue;
          // Light of its windows between the ties, and now and then a spark at the third rail.
          if (c % 2 === 0) shine(engine.lights, x, y + 0.6, z, 15, 26, 24, 20);
          const beat =
            Math.sin(Math.floor(time * 11) * 12.9898 + (t * CARS + c) * 78.233) * 43758.5;
          if (beat - Math.floor(beat) > 0.965)
            shine(engine.lights, x - az * 1.5, y + 0.15, z + ax * 1.5, 38, 120, 190, 420);
        }
      }
      transforms.write(matrices);
    },
  };
}
