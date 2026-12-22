import {
  type Engine,
  LightKind,
  type MaterialId,
  type MeshId,
  type Rgb,
  setLight,
  type Transforms,
} from "@vektor/engine";
import { MAX_CARS, PARTS, Tel, TELEMETRY_STRIDE } from "@vektor/sim-wasm";
import type { GameFrame, Part } from "../frame";
import { carBody, type CarParts, HEAD } from "./car-body";
import { WHEEL_Y } from "./car-shape";
import { carWheel } from "./car-wheel";
import type { Materials } from "./materials";
import { Mesher, type Place, type V3 } from "./mesh";

interface Paint {
  color: Rgb;
  metallic: number;
  roughness: number;
}
/** By slot. Different in lightness as well as hue, so they read apart in the dark. */
const PAINTS: readonly Paint[] = [
  { color: [0.62, 0.012, 0.02], metallic: 0.35, roughness: 0.32 }, // pearl red
  { color: [0.02, 0.11, 0.62], metallic: 0.5, roughness: 0.3 }, // electric blue
  { color: [0.9, 0.42, 0.01], metallic: 0.05, roughness: 0.4 }, // signal amber
  { color: [0.24, 0.62, 0.05], metallic: 0.15, roughness: 0.36 }, // acid green
  { color: [0.82, 0.82, 0.8], metallic: 0.05, roughness: 0.38 }, // chalk white
  { color: [0.26, 0.03, 0.5], metallic: 0.5, roughness: 0.3 }, // midnight purple
  { color: [0.02, 0.45, 0.46], metallic: 0.4, roughness: 0.32 }, // teal
  { color: [0.035, 0.037, 0.042], metallic: 0.6, roughness: 0.28 }, // black
];
const PARKED: readonly Paint[] = [
  { color: [0.32, 0.33, 0.34], metallic: 0.7, roughness: 0.35 },
  { color: [0.05, 0.07, 0.12], metallic: 0.5, roughness: 0.35 },
  { color: [0.3, 0.05, 0.04], metallic: 0.3, roughness: 0.4 },
];

type Shared = Exclude<keyof CarParts, "paint" | "brake" | "reverse" | "flame">;
const SHARED: readonly Shared[] = [
  "glass",
  "trim",
  "metal",
  "interior",
  "lampHousing",
  "headLens",
  "tailGlow",
  "indicator",
  "plate",
];
const CREASE: Partial<Record<keyof CarParts, number>> = {
  paint: 34,
  glass: 40,
  metal: 40,
  lampHousing: 30,
  interior: 30,
  flame: 60,
};

const AMBER: Rgb = [1, 0.35, 0.02];
/** Per car: two headlights, tail, reverse, flame. */
const RANGES = [42, 42, 7, 7, 4] as const;
const LIGHTS_PER_CAR = RANGES.length;
/** Lamp matrices per car: brake, reverse, flame. */
const LAMPS = 3;
const EXHAUST_Z = 2.05;

interface CarMeshes {
  body: Record<keyof CarParts, MeshId>;
  /** Left and right. */
  wheels: Record<"tyre" | "rim" | "disc", readonly [MeshId, MeshId]>;
}

function mirrored(m: Mesher): Mesher {
  const out = new Mesher();
  out.append(m, undefined, true);
  return out;
}

function upload(engine: Engine): CarMeshes {
  const parts = carBody();
  const body = {} as Record<keyof CarParts, MeshId>;
  for (const key of Object.keys(parts) as (keyof CarParts)[]) {
    body[key] = engine.addMesh(parts[key].build(CREASE[key] ?? 0));
  }
  const wheel = carWheel();
  const pair = (m: Mesher, crease: number): readonly [MeshId, MeshId] => [
    engine.addMesh(mirrored(m).build(crease)),
    engine.addMesh(m.build(crease)),
  ];
  return {
    body,
    wheels: { tyre: pair(wheel.tyre, 32), rim: pair(wheel.rim, 38), disc: pair(wheel.disc, 35) },
  };
}

function carMaterials(engine: Engine, shared: Materials, lit: boolean) {
  const make = engine.addMaterial.bind(engine);
  const glow = (color: Rgb, dark: Rgb): MaterialId =>
    make({ baseColor: dark, roughness: 0.15, ...(lit && { emissive: color }) });
  const trim = make({ baseColor: [0.012, 0.012, 0.013], roughness: 0.42 });
  const body: Record<Shared, MaterialId> = {
    glass: make({ baseColor: [0.008, 0.01, 0.012], roughness: 0.05, opacity: 0.62 }),
    trim,
    metal: make({ baseColor: [0.6, 0.6, 0.62], roughness: 0.22, metallic: 1 }),
    interior: make({ baseColor: [0.03, 0.03, 0.033], roughness: 0.8 }),
    lampHousing: make({ baseColor: [0.35, 0.35, 0.37], roughness: 0.18, metallic: 1 }),
    headLens: glow([26, 27, 30], [0.5, 0.5, 0.5]),
    tailGlow: glow([5, 0.06, 0.03], [0.2, 0.01, 0.01]),
    indicator: glow([0.5, 0.16, 0.01], AMBER),
    plate: make({ baseColor: [0.62, 0.62, 0.58], roughness: 0.45 }),
  };
  const wheels = {
    tyre: shared.rubber,
    rim: make({ baseColor: [0.38, 0.39, 0.41], roughness: 0.26, metallic: 1 }),
    disc: make({ baseColor: [0.16, 0.16, 0.17], roughness: 0.4, metallic: 1 }),
  };
  return { body, wheels };
}

function addCars(
  engine: Engine,
  meshes: CarMeshes,
  mats: ReturnType<typeof carMaterials>,
  paints: readonly Paint[],
  transforms: Transforms,
  count: number,
): void {
  const bodies = Uint32Array.from({ length: count }, (_, i) => i * PARTS);
  paints.forEach((p, i) => {
    const instances = bodies.filter((_, car) => car % paints.length === i);
    if (instances.length === 0) return;
    const material = engine.addMaterial({
      baseColor: p.color,
      metallic: p.metallic,
      roughness: p.roughness,
      clearcoat: 1,
    });
    engine.addBatch({ mesh: meshes.body.paint, material, transforms, instances });
  });
  for (const key of SHARED) {
    const castsShadow = key === "glass" || key === "trim";
    engine.addBatch({
      mesh: meshes.body[key],
      material: mats.body[key],
      transforms,
      instances: bodies,
      castsShadow,
    });
  }
  for (const key of ["tyre", "rim", "disc"] as const) {
    for (const right of [0, 1] as const) {
      const instances = Uint32Array.from(
        { length: count * 2 },
        (_, i) => (i >> 1) * PARTS + 1 + right + (i & 1) * 2,
      );
      engine.addBatch({
        mesh: meshes.wheels[key][right],
        material: mats.wheels[key],
        transforms,
        instances,
        castsShadow: key === "tyre",
      });
    }
  }
}

/** The eight players' cars with every lamp, and parked ones at `parking`. */
export function createCars(engine: Engine, shared: Materials, parking: readonly Place[]): Part {
  const meshes = upload(engine);
  const transforms = engine.createTransforms(MAX_CARS * PARTS);
  addCars(engine, meshes, carMaterials(engine, shared, true), PAINTS, transforms, MAX_CARS);

  const still = engine.createTransforms(parking.length * PARTS);
  still.write(parkedMatrices(parking));
  addCars(engine, meshes, carMaterials(engine, shared, false), PARKED, still, parking.length);

  const lampMatrices = new Float32Array(MAX_CARS * LAMPS * 16);
  const lamps = engine.createTransforms(MAX_CARS * LAMPS);
  const lampBatch = (mesh: MeshId, offset: number, emissive: Rgb): void => {
    engine.addBatch({
      mesh,
      material: engine.addMaterial({ baseColor: [0.02, 0.02, 0.02], emissive }),
      transforms: lamps,
      instances: Uint32Array.from({ length: MAX_CARS }, (_, i) => i * LAMPS + offset),
      castsShadow: false,
    });
  };
  lampBatch(meshes.body.brake, 0, [22, 0.35, 0.12]);
  lampBatch(meshes.body.reverse, 1, [12, 12, 11]);
  lampBatch(meshes.body.flame, 2, [3, 8, 26]);

  const first = engine.lights.count;
  for (let car = 0; car < MAX_CARS; car++) {
    for (let i = 0; i < LIGHTS_PER_CAR; i++) {
      const spot = i < 2;
      setLight(engine.lights, first + car * LIGHTS_PER_CAR + i, {
        kind: spot ? LightKind.spot : i === 2 ? LightKind.tube : LightKind.point,
        position: [0, 0, 0],
        direction: [0, 0, -1],
        color: [0, 0, 0],
        range: RANGES[i] ?? 0,
        inner: 0.12,
        outer: 0.44,
        halfLength: 0.6,
        castsShadow: spot,
      });
    }
  }

  const boostBefore = new Float32Array(MAX_CARS);
  const burnUntil = new Float64Array(MAX_CARS);
  const flame = new Float32Array(MAX_CARS);
  const data = engine.lights.data;

  /** Places light `at` from a point and a direction in the space of matrix `from`. */
  const put = (
    at: number,
    m: Float32Array,
    from: number,
    p: V3,
    d: V3,
    r: number,
    g: number,
    b: number,
  ): void => {
    for (let i = 0; i < 3; i++) {
      const x = m[from + i] ?? 0;
      const y = m[from + 4 + i] ?? 0;
      const z = m[from + 8 + i] ?? 0;
      data[at + i] = (m[from + 12 + i] ?? 0) + x * p[0] + y * p[1] + z * p[2];
      data[at + 8 + i] = x * d[0] + y * d[1] + z * d[2];
    }
    data[at + 4] = r;
    data[at + 5] = g;
    data[at + 6] = b;
  };
  const show = (m: Float32Array, from: number, slot: number, on: boolean): void => {
    for (let i = 0; i < 16; i++) lampMatrices[slot * 16 + i] = on ? (m[from + i] ?? 0) : 0;
  };

  return {
    update({ sim, dt, time }: GameFrame): void {
      const m = sim.transforms;
      transforms.write(m);
      for (let car = 0; car < MAX_CARS; car++) {
        const t = car * TELEMETRY_STRIDE;
        const from = car * PARTS * 16;
        const at = (first + car * LIGHTS_PER_CAR) * 16;
        const on = (sim.telemetry[t + Tel.active] ?? 0) > 0 ? 1 : 0;
        const gear = sim.telemetry[t + Tel.gear] ?? 0;
        // In reverse the throttle is the brake.
        const pedal = sim.telemetry[t + (gear < 0 ? Tel.throttle : Tel.brake)] ?? 0;
        const handbrake = sim.telemetry[t + Tel.handbrake] ?? 0;
        const braking = on === 1 && (pedal > 0.05 || handbrake > 0.5);
        const reversing = on === 1 && gear < 0;
        // The meter only falls while boost burns, and only on frames with a sim tick.
        const boost = sim.telemetry[t + Tel.boost] ?? 0;
        if (boost < (boostBefore[car] ?? 0) - 1e-5) burnUntil[car] = time + 0.05;
        const burning = time < (burnUntil[car] ?? 0);
        boostBefore[car] = boost;
        const before = flame[car] ?? 0;
        const rate = Math.min(1, dt * (burning ? 30 : 9));
        const heat = on * (before + ((burning ? 1 : 0) - before) * rate);
        flame[car] = heat;
        const pulse = heat * (0.8 + 0.2 * Math.sin(time * 91 + car) * Math.sin(time * 57));

        put(at, m, from, LEFT_HEAD, LEFT_BEAM, on * 88, on * 91, on * 98);
        put(at + 16, m, from, RIGHT_HEAD, RIGHT_BEAM, on * 88, on * 91, on * 98);
        const red = on * (braking ? 5.5 : 0.7);
        put(at + 32, m, from, TAIL_LAMP, ACROSS, red, red * 0.025, red * 0.012);
        const white = reversing ? 2.2 : 0;
        put(at + 48, m, from, REVERSE_LAMP, ACROSS, white, white, white * 0.92);
        put(at + 64, m, from, FLAME, ACROSS, pulse * 0.4, pulse * 1, pulse * 3);

        // A tiny range keeps empty slots out of light culling and shadows.
        for (let i = 0; i < LIGHTS_PER_CAR; i++)
          data[at + i * 16 + 3] = on * (RANGES[i] ?? 0) || 0.001;

        const slot = car * LAMPS;
        show(m, from, slot, braking);
        show(m, from, slot + 1, reversing);
        show(m, from, slot + 2, heat > 0.02);
        if (heat > 0.02) {
          // Stretch along Z from the exhaust tip.
          const o = (slot + 2) * 16;
          for (let i = 0; i < 3; i++) {
            const z = lampMatrices[o + 8 + i] ?? 0;
            lampMatrices[o + 12 + i] =
              (lampMatrices[o + 12 + i] ?? 0) + z * EXHAUST_Z * (1 - pulse);
            lampMatrices[o + 8 + i] = z * pulse;
          }
        }
      }
      lamps.write(lampMatrices);
    },
  };
}

const TILT = -0.055;
const LEFT_HEAD: V3 = [-HEAD[0], HEAD[1], HEAD[2]];
const RIGHT_HEAD: V3 = HEAD;
const LEFT_BEAM: V3 = [-0.05, TILT, -Math.sqrt(1 - 0.05 ** 2 - TILT ** 2)];
const RIGHT_BEAM: V3 = [0.05, TILT, LEFT_BEAM[2]];
const ACROSS: V3 = [1, 0, 0];
const TAIL_LAMP: V3 = [0, 0.1, 2.8];
const REVERSE_LAMP: V3 = [0, 0.1, 2.75];
const FLAME: V3 = [0, -0.35, 2.75];

function parkedMatrices(parking: readonly Place[]): Float32Array<ArrayBuffer> {
  const out = new Float32Array(parking.length * PARTS * 16);
  parking.forEach(({ at, yaw = 0 }, car) => {
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    for (let part = 0; part < PARTS; part++) {
      const x = part === 0 ? 0 : part % 2 === 1 ? -0.8 : 0.8;
      const z = part === 0 ? 0 : part < 3 ? -1.36 : 1.36;
      const y = part === 0 ? 0 : WHEEL_Y;
      out.set(
        [
          c,
          0,
          -s,
          0,
          0,
          1,
          0,
          0,
          s,
          0,
          c,
          0,
          at[0] + c * x + s * z,
          at[1] + y,
          at[2] + c * z - s * x,
          1,
        ],
        (car * PARTS + part) * 16,
      );
    }
  });
  return out;
}
