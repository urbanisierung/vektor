/** The works in the hall: the dial that closes the west, and the train of wheels between it and the balance. */
import type { Engine, Transforms } from "@vektor/engine";
import { Flag, flag } from "@vektor/longshadow-wasm";
import { add, type Sim, type V3 } from "@vektor/shell";
import type { Part } from "../../game";
import { EAST } from "../kit/east";
import { material, Site } from "../kit";
import { Stock } from "../kit/stock";

const TURN = Math.PI * 2;
/** Middle of the dial above the hall's floor. */
const DIAL = 6.2;

/** Points around the x axis: 0 is up, and it grows clockwise for somebody who looks west. */
const round = (x: number, y: number, z: number, a: number, r: number): V3 => [
  x,
  y + Math.cos(a) * r,
  z - Math.sin(a) * r,
];

function ring(stock: Stock, x: number, r: number, wide: number, deep: number, parts: number): void {
  for (let i = 0; i < parts; i++)
    stock.beam(
      round(x, 0, 0, (i / parts) * TURN, r),
      round(x, 0, 0, ((i + 1) / parts) * TURN, r),
      deep,
      wide,
      1.5,
      0.02,
      round(0, 0, 0, ((i + 0.5) / parts) * TURN, 1),
    );
}

function wheel(radius: number, teeth: number, deep: number): Stock {
  const s = new Stock();
  ring(s, 0, radius * 0.93, radius * 0.1, deep, Math.max(24, teeth >> 1));
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * TURN;
    s.beam(
      round(0, 0, 0, a, radius * 0.96),
      round(0, 0, 0, a, radius * 1.04),
      deep,
      (radius * 3) / teeth,
      1.5,
      0.01,
    );
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TURN;
    s.beam(
      round(0, 0, 0, a, 0.05),
      round(0, 0, 0, a + 0.25, radius * 0.9),
      deep * 0.6,
      radius * 0.07,
      1.5,
    );
  }
  s.beam([-1.2, 0, 0], [1.2, 0, 0], radius * 0.12, radius * 0.12, 1.5, 0.02);
  return s;
}

/** Wheels: where, radius, teeth, turns per beat. */
const TRAIN: readonly { at: V3; radius: number; teeth: number; speed: number }[] = [
  { at: [-6.6, DIAL, 0], radius: 3.4, teeth: 96, speed: 1 / 96 },
  { at: [-6, DIAL + 1.2, 4.6], radius: 1.5, teeth: 42, speed: -1 / 42 },
  { at: [-6, DIAL - 2.4, -4.3], radius: 1.6, teeth: 44, speed: -1 / 44 },
  { at: [-5.3, 1.9, -6.6], radius: 1.1, teeth: 30, speed: 1 / 30 },
  { at: [4.9, 3.1, 0], radius: 1.7, teeth: 15, speed: 1 / 30 },
];

export function createWorks(
  engine: Engine,
  sim: Sim,
  { base, hall, ceiling }: { base: V3; hall: number; ceiling: number },
): Part {
  const floor = add(base, [0, hall, 0]);
  const site = new Site(engine, add(floor, [0, 6, 0]), EAST, 200);
  const x = -7.9;
  for (const level of ["near", "far"] as const) {
    const near = level === "near";
    const bronze = site.stock("bronze", level).stand(add(floor, [0, DIAL, 0]), 0);
    // The dial is a rose of bronze; between its ribs milky glass, so the west light comes through as a glow.
    for (const [r, wide] of [
      [6, 0.5],
      [4.7, 0.16],
      [2.2, 0.3],
    ] as const)
      ring(bronze, x, r, wide, 0.4, near ? 48 : 16);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TURN;
      const hour = i % 2 === 0;
      bronze.beam(
        round(x, 0, 0, a, hour ? 2.2 : 4.7),
        round(x, 0, 0, a, 6),
        hour ? 0.3 : 0.16,
        hour ? 0.2 : 0.1,
        1.5,
      );
    }
    // The wall around the rose.
    const frame = site.stock("ashlar", level).stand(floor, 0);
    const high = ceiling - hall;
    for (const z of [-1, 1])
      for (let k = 0; k < 5; k++) {
        const w = 0.9;
        frame.box([x, high / 2, z * (6.6 + k * w)], [0.4, high, w - 0.02], 4, 0.02);
      }
    frame.box([x, high - 0.15, 0], [0.5, 0.4, 13], 1.5, 0.03);
    frame.box([x, 0.12, 0], [0.5, 0.3, 13], 1.5, 0.03);
  }
  const gold = site.stock("gold", "both").stand(add(floor, [0, DIAL, 0]), 0);
  // Twenty to five, seen from inside and outside: it stands at the hour that was held.
  const hand = (a: number, long: number, wide: number): void => {
    gold.beam(round(x + 0.3, 0, 0, a, -0.8), round(x + 0.3, 0, 0, a, long * 0.7), 0.08, wide, 1);
    gold.beam(
      round(x + 0.3, 0, 0, a, long * 0.7),
      round(x + 0.3, 0, 0, a, long),
      0.06,
      wide * 0.5,
      1,
    );
  };
  hand((4 + 40 / 60) * (TURN / 12), 3.4, 0.36);
  hand((40 / 60) * TURN, 5.2, 0.24);
  site.finish();

  // Milk glass behind the ribs. It glows with the light behind it, inside by day and over the valley by night, and lets no
  // sun through: the end of the Needle's shadow lies on Sallow.
  const pane = new Stock(add(floor, [0, DIAL, 0]));
  pane.stand(add(floor, [0, DIAL, 0]), 0);
  for (const s of [-1, 1]) {
    const rim = Array.from({ length: 48 }, (_, i) =>
      round(x - 0.08, 0, 0, (s * i * TURN) / 48, 5.9),
    );
    pane.sheet(rim, [0, 0, 1], [0, 1, 0], 1);
  }
  const still = engine.createTransforms(1);
  const [px, py, pz] = add(floor, [0, DIAL, 0]);
  still.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, px, py, pz, 1]));
  engine.addBatch({
    mesh: engine.addMesh(pane.build()),
    material: material(engine, "milk glass", {
      baseColor: [0.75, 0.66, 0.46],
      emissive: [0.34, 0.24, 0.11],
      roughness: 0.35,
    }),
    transforms: still,
    instances: new Uint32Array([0]),
  });

  // The wheels, one mesh for each.
  const turning: Transforms = engine.createTransforms(TRAIN.length);
  const matrices = new Float32Array(TRAIN.length * 16);
  TRAIN.forEach(({ radius, teeth }, i) => {
    engine.addBatch({
      mesh: engine.addMesh(wheel(radius, teeth, 0.24).build()),
      material: material(
        engine,
        i === 4 ? "east gold" : "east bronze",
        i === 4 ? EAST.gold! : EAST.bronze!,
      ),
      transforms: turning,
      instances: new Uint32Array([i]),
      far: 160,
    });
  });
  let ran = 0;
  return {
    update(dt) {
      // The works stand until the hour strikes. Then they beat once a second, with a jerk and a rest.
      if (flag(sim, Flag.HOUR_STRUCK)) ran += dt;
      const beat = Math.floor(ran) + Math.min(1, (ran % 1) * 6);
      TRAIN.forEach(({ at, speed }, i) => {
        const a = beat * speed * TURN;
        const [s, c] = [Math.sin(a), Math.cos(a)];
        const o = i * 16;
        matrices.fill(0, o, o + 16);
        matrices[o] = 1;
        matrices[o + 5] = c;
        matrices[o + 6] = s;
        matrices[o + 9] = -s;
        matrices[o + 10] = c;
        for (let k = 0; k < 3; k++) matrices[o + 12 + k] = floor[k]! + at[k]!;
        matrices[o + 15] = 1;
      });
      turning.write(matrices);
    },
  };
}
