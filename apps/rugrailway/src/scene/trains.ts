/** Two wooden trains: an engine and wagons of painted beech, wheels in the grooves, brass hooks. */
import type { MaterialId } from "@vektor/engine";
import { Mesher, type V3 } from "@vektor/shell";
import type { World } from "../core/world";
import { type Kit, Model } from "../look/kit";
import { ball, turned } from "./forms";
import { GROOVE, RAIL } from "./track";

const WHEEL = 0.2;
const AXLES = 0.47;
/** Height of the floor in a wagon above the track's ground. */
const FLOOR = 0.52;

function chassis(kit: Kit, model: Model): void {
  const { m } = kit;
  model.round(m.birch).box([0, 0.42, 0], [0.27, 0.075, 0.78], 0.04);
  for (const s of [-1, 1]) {
    ball(model.round(m.steel), [0, 0.42, s * 0.8], [0.085, 0.085, 0.06], 14);
    model.round(m.brass).box([0, 0.42, s * 0.76], [0.13, 0.1, 0.025], 0.02);
    model.round(m.birch).box([0, 0.33, s * AXLES], [0.13, 0.07, 0.09], 0.03);
  }
}
function along(profile: readonly (readonly [number, number])[], sides: number): Mesher {
  const m = new Mesher();
  m.lathe(profile, sides, [0, 0, 0], "x");
  return m;
}
/** Turned around the way ahead. */
function barrel(
  model: Model,
  material: MaterialId,
  at: V3,
  profile: readonly (readonly [number, number])[],
  sides = 32,
): void {
  model.round(material).append(along(profile, sides), { at, yaw: -Math.PI / 2 });
}

function engineModel(kit: Kit, body: MaterialId, cab: MaterialId, stripe: MaterialId): Model {
  const { m } = kit;
  const model = new Model();
  chassis(kit, model);
  model.round(body).box([0, 0.55, 0.02], [0.32, 0.07, 0.82], 0.05);
  const y = 0.9;
  barrel(
    model,
    body,
    [0, y, 0],
    [
      [-0.25, 0],
      [-0.25, 0.31],
      [0.68, 0.31],
      [0.72, 0.27],
      [0.72, 0],
    ],
  );
  for (const z of [0.02, 0.36])
    barrel(
      model,
      stripe,
      [0, y, z],
      [
        [-0.035, 0.3],
        [-0.035, 0.322],
        [0.035, 0.322],
        [0.035, 0.3],
      ],
    );
  barrel(
    model,
    m.black,
    [0, y, 0.7],
    [
      [0, 0],
      [0, 0.265],
      [0.045, 0.25],
      [0.07, 0.2],
      [0.07, 0],
    ],
  );
  barrel(
    model,
    m.brass,
    [0, y, 0.74],
    [
      [0, 0],
      [0, 0.07],
      [0.05, 0.05],
      [0.05, 0],
    ],
    16,
  );
  // Lamp over the smokebox.
  barrel(
    model,
    m.brass,
    [0, y + 0.36, 0.6],
    [
      [-0.09, 0],
      [-0.09, 0.08],
      [0.09, 0.1],
      [0.1, 0.085],
      [0.09, 0],
    ],
    18,
  );
  turned(
    model.round(m.black),
    [0, y + 0.24, 0.38],
    [
      [0, 0],
      [0, 0.12],
      [0.2, 0.1],
      [0.34, 0.12],
      [0.42, 0.17],
      [0.5, 0.17],
      [0.5, 0.11],
      [0.4, 0.1],
      [0.4, 0],
    ],
    24,
  );
  turned(
    model.round(m.brass),
    [0, y + 0.26, -0.02],
    [
      [0, 0],
      [0, 0.13],
      [0.08, 0.13],
      [0.15, 0.1],
      [0.19, 0.05],
      [0.2, 0],
    ],
    20,
  );
  // The driver's cab.
  const c = model.round(cab);
  const z = -0.52;
  c.box([0, 0.78, z], [0.34, 0.18, 0.3], 0.03);
  for (const a of [-1, 1])
    for (const b of [-1, 1]) c.box([a * 0.3, 1.14, z + b * 0.26], [0.045, 0.22, 0.045], 0.02);
  c.box([0, 1.12, z + 0.27], [0.28, 0.06, 0.02], 0.01);
  const roof: [number, number][] = [];
  for (let i = 0; i <= 10; i++) roof.push([-0.42 + 0.084 * i, 0.1 * Math.sin((Math.PI * i) / 10)]);
  for (let i = 10; i >= 0; i--)
    roof.push([-0.42 + 0.084 * i, 0.1 * Math.sin((Math.PI * i) / 10) - 0.06]);
  for (let i = 0; i < 10; i++) {
    const quad = [roof[i]!, roof[i + 1]!, roof[20 - i]!, roof[21 - i]!];
    model.round(body).prism(quad, [0, 1.4, z], [1, 0, 0], [0, 1, 0], 0.38);
  }
  return model;
}

function wagonModel(kit: Kit, side: MaterialId, edge: MaterialId): Model {
  const { m } = kit;
  const model = new Model();
  chassis(kit, model);
  model.round(m.birch).box([0, FLOOR - 0.01, 0], [0.34, 0.045, 0.76], 0.03);
  const s = model.round(side);
  for (const a of [-1, 1]) {
    s.box([a * 0.32, FLOOR + 0.14, 0], [0.035, 0.14, 0.75], 0.02);
    s.box([0, FLOOR + 0.14, a * 0.72], [0.3, 0.14, 0.035], 0.02);
    model.round(edge).box([a * 0.32, FLOOR + 0.29, 0], [0.05, 0.03, 0.77], 0.02);
    model.round(edge).box([0, FLOOR + 0.29, a * 0.72], [0.3, 0.03, 0.05], 0.02);
  }
  return model;
}

function axle(kit: Kit, colour: MaterialId): Model {
  const { m } = kit;
  const model = new Model();
  model.round(m.steel).lathe(
    [
      [-GROOVE, 0.035],
      [GROOVE, 0.035],
    ],
    10,
    [0, 0, 0],
    "x",
  );
  for (const s of [-1, 1]) {
    const x = s * GROOVE;
    model.round(colour).lathe(
      [
        [x - 0.045, 0],
        [x - 0.045, WHEEL - 0.015],
        [x - 0.03, WHEEL],
        [x + 0.03, WHEEL],
        [x + 0.045, WHEEL - 0.015],
        [x + 0.045, 0],
      ],
      28,
      [0, 0, 0],
      "x",
    );
    for (let k = 0; k < 4; k++) {
      const a = k * 1.571 + 0.4;
      ball(
        model.round(m.birch),
        [x + s * 0.045, Math.cos(a) * 0.11, Math.sin(a) * 0.11],
        [0.012, 0.03, 0.03],
        8,
      );
    }
    ball(model.round(m.brass), [x + s * 0.045, 0, 0], [0.022, 0.04, 0.04], 10);
  }
  return model;
}

export interface TrainsView {
  /** Where the lamp of a train is, and its way: xyz, xyz. */
  readonly lamps: readonly Float32Array[];
  update(dt: number): void;
}

export function createTrains(kit: Kit, world: World): TrainsView {
  const { m } = kit;
  const bodies = [
    [
      kit.mover(engineModel(kit, m.red, m.blue, m.yellow)),
      kit.mover(wagonModel(kit, m.yellow, m.birch)),
      kit.mover(wagonModel(kit, m.green, m.birch)),
    ],
    [
      kit.mover(engineModel(kit, m.green, m.cream, m.red)),
      kit.mover(wagonModel(kit, m.red, m.cream)),
    ],
  ];
  const wheels = [kit.mover(axle(kit, m.red), 6), kit.mover(axle(kit, m.yellow), 4)];
  // Two lenses that glow: small balls.
  const lens = new Model();
  ball(lens.round(kit.glow(9, 7, 4)), [0, 0, 0], [0.075, 0.075, 0.03], 14);
  const lenses = kit.mover(lens, 2, false);
  const lamps = [new Float32Array(6), new Float32Array(6)];
  /** Falls from a hand when it is put down. */
  const drop = [0, 0];
  let time = 0;
  return {
    lamps,
    update(dt) {
      time += dt;
      for (let i = 0; i < 2; i++) {
        const train = world.trains[i];
        const slots = bodies[i]!;
        if (!train) {
          drop[i] = 1;
          for (let k = 0; k < slots.length; k++) {
            kit.hide(slots[k]!);
            kit.hide(wheels[i]! + k * 2);
            kit.hide(wheels[i]! + k * 2 + 1);
          }
          kit.hide(lenses + i);
          continue;
        }
        drop[i] = Math.max(0, drop[i]! - dt * 2.4);
        const lift = drop[i]! ** 2 * 5;
        for (let k = 0; k < slots.length; k++) {
          const { pos, way } = train.bodies[k]!;
          const yaw = Math.atan2(way[0]!, way[2]!);
          const pitch = -Math.asin(way[1]!);
          // Wood on wood: it rattles a little.
          const rattle = Math.min(1, train.speed / 3) * 0.006;
          const roll = rattle * 1.4 * Math.sin(time * 23 + k * 2 + i);
          const y = pos[1]! + lift + rattle * Math.sin(time * 31 + k * 1.7);
          kit.put(slots[k]!, pos[0]!, y, pos[2]!, yaw, pitch, roll);
          for (let a = 0; a < 2; a++) {
            const d = a ? -AXLES : AXLES;
            kit.put(
              wheels[i]! + k * 2 + a,
              pos[0]! + way[0]! * d,
              pos[1]! + lift + way[1]! * d + RAIL + WHEEL,
              pos[2]! + way[2]! * d,
              yaw,
              (train.gone / WHEEL) % (Math.PI * 2),
            );
          }
          if (k > 0) continue;
          const lamp = lamps[i]!;
          const [up, on] = [1.26, 0.72];
          lamp[0] = pos[0]! + way[0]! * on;
          lamp[1] = y + way[1]! * on + up;
          lamp[2] = pos[2]! + way[2]! * on;
          lamp.set(way as unknown as number[], 3);
          kit.put(
            lenses + i,
            lamp[0]! - way[0]! * 0.02,
            lamp[1]!,
            lamp[2]! - way[2]! * 0.02,
            yaw,
            pitch,
          );
        }
      }
    },
  };
}
