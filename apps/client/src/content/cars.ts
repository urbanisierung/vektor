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
/**
 * By slot. Different in lightness as well as hue, so they read apart in the dark. The colours are
 * deep: at night the shape of a car is told by what its coat mirrors, not by its own brightness.
 */
const PAINTS: readonly Paint[] = [
  { color: [0.34, 0.004, 0.009], metallic: 0.55, roughness: 0.36 }, // pearl red
  { color: [0.008, 0.05, 0.36], metallic: 0.65, roughness: 0.34 }, // electric blue
  { color: [0.66, 0.24, 0.004], metallic: 0.3, roughness: 0.4 }, // signal amber
  { color: [0.12, 0.38, 0.02], metallic: 0.4, roughness: 0.38 }, // acid green
  { color: [0.6, 0.6, 0.58], metallic: 0.1, roughness: 0.4 }, // chalk white
  { color: [0.13, 0.012, 0.28], metallic: 0.65, roughness: 0.34 }, // midnight purple
  { color: [0.008, 0.24, 0.25], metallic: 0.55, roughness: 0.36 }, // teal
  { color: [0.022, 0.023, 0.027], metallic: 0.6, roughness: 0.32 }, // black
];
const PARKED: readonly Paint[] = [
  { color: [0.24, 0.25, 0.26], metallic: 0.75, roughness: 0.38 },
  { color: [0.03, 0.045, 0.08], metallic: 0.6, roughness: 0.36 },
  { color: [0.17, 0.02, 0.016], metallic: 0.4, roughness: 0.4 },
];

type Shared = Exclude<keyof CarParts, "paint" | "brake" | "reverse" | "flame">;
const SHARED: readonly Shared[] = [
  "glass",
  "trim",
  "metal",
  "interior",
  "driver",
  "gloss",
  "lens",
  "brakeLens",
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
  driver: 50,
  gloss: 40,
  lens: 40,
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
  wheels: Record<"tyre" | "rim" | "disc" | "caliper", readonly [MeshId, MeshId]>;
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
    wheels: {
      tyre: pair(wheel.tyre, 32),
      rim: pair(wheel.rim, 38),
      disc: pair(wheel.disc, 35),
      caliper: pair(wheel.caliper, 40),
    },
  };
}

function carMaterials(engine: Engine, shared: Materials, lit: boolean) {
  const make = engine.addMaterial.bind(engine);
  const glow = (color: Rgb, dark: Rgb): MaterialId =>
    make({ baseColor: dark, roughness: 0.15, ...(lit && { emissive: color }) });
  const trim = make({ baseColor: [0.012, 0.012, 0.013], roughness: 0.42 });
  const body: Record<Shared, MaterialId> = {
    glass: make({ baseColor: [0.008, 0.01, 0.012], roughness: 0.04, opacity: 0.4 }),
    trim,
    metal: make({ baseColor: [0.6, 0.6, 0.62], roughness: 0.22, metallic: 1 }),
    interior: make({ baseColor: [0.03, 0.03, 0.033], roughness: 0.8 }),
    driver: make({ baseColor: [0.2, 0.2, 0.21], roughness: 0.45, clearcoat: 0.5 }),
    gloss: make({ baseColor: [0.006, 0.006, 0.007], roughness: 0.12, clearcoat: 1 }),
    lens: make({ baseColor: [0.02, 0.02, 0.022], roughness: 0.04, opacity: 0.08 }),
    brakeLens: glow([0.09, 0.001, 0.0005], [0.16, 0.004, 0.004]),
    lampHousing: make({ baseColor: [0.62, 0.62, 0.64], roughness: 0.16, metallic: 0.9 }),
    headLens: glow([26, 27, 30], [0.5, 0.5, 0.5]),
    tailGlow: glow([5, 0.06, 0.03], [0.2, 0.01, 0.01]),
    indicator: glow([0.5, 0.16, 0.01], AMBER),
    plate: make({ baseColor: [0.62, 0.62, 0.58], roughness: 0.45 }),
  };
  const wheels = {
    tyre: shared.rubber,
    // Lacquered alloy: the part that is not metallic keeps it visible where there is little to mirror.
    rim: make({ baseColor: [0.46, 0.47, 0.49], roughness: 0.28, metallic: 0.6, clearcoat: 0.6 }),
    disc: make({ baseColor: [0.3, 0.3, 0.31], roughness: 0.36, metallic: 0.75 }),
    caliper: make({ baseColor: [0.62, 0.33, 0.01], roughness: 0.35, clearcoat: 1 }),
  };
  return { body, wheels };
}

function addCars(
  engine: Engine,
  meshes: CarMeshes,
  mats: ReturnType<typeof carMaterials>,
  paints: readonly Paint[],
  transforms: Transforms,
  /** One matrix per wheel, see `caliperMatrices`. */
  calipers: Transforms,
  count: number,
  driven: boolean,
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
    if (key === "driver" && !driven) continue;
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
  for (const right of [0, 1] as const) {
    engine.addBatch({
      mesh: meshes.wheels.caliper[right],
      material: mats.wheels.caliper,
      transforms: calipers,
      instances: Uint32Array.from({ length: count * 2 }, (_, i) => i * 2 + right),
      castsShadow: false,
    });
  }
}

/** Calipers steer with their wheel but do not turn: its axle, with the body's up. Zero stays zero. */
function caliperMatrices(m: Float32Array, out: Float32Array, cars: number): void {
  for (let car = 0; car < cars; car++) {
    const body = car * PARTS * 16;
    for (let w = 0; w < 4; w++) {
      const from = body + (1 + w) * 16;
      const to = (car * 4 + w) * 16;
      const [ax, ay, az] = [m[from]!, m[from + 1]!, m[from + 2]!];
      let [ux, uy, uz] = [m[body + 4]!, m[body + 5]!, m[body + 6]!];
      const along = ax * ux + ay * uy + az * uz;
      ux -= along * ax;
      uy -= along * ay;
      uz -= along * az;
      const scale = 1 / (Math.sqrt(ux * ux + uy * uy + uz * uz) || 1);
      ux *= scale;
      uy *= scale;
      uz *= scale;
      out[to] = ax;
      out[to + 1] = ay;
      out[to + 2] = az;
      out[to + 4] = ux;
      out[to + 5] = uy;
      out[to + 6] = uz;
      out[to + 8] = ay * uz - az * uy;
      out[to + 9] = az * ux - ax * uz;
      out[to + 10] = ax * uy - ay * ux;
      for (let i = 12; i < 16; i++) out[to + i] = m[from + i]!;
    }
  }
}

/** The eight players' cars with every lamp, and parked ones at `parking`. */
export function createCars(engine: Engine, shared: Materials, parking: readonly Place[]): Part {
  const meshes = upload(engine);
  const transforms = engine.createTransforms(MAX_CARS * PARTS);
  const caliperData = new Float32Array(MAX_CARS * 4 * 16);
  const calipers = engine.createTransforms(MAX_CARS * 4);
  const lit = carMaterials(engine, shared, true);
  addCars(engine, meshes, lit, PAINTS, transforms, calipers, MAX_CARS, true);

  const still = engine.createTransforms(parking.length * PARTS);
  const parked = parkedMatrices(parking);
  still.write(parked);
  const stillData = new Float32Array(parking.length * 4 * 16);
  caliperMatrices(parked, stillData, parking.length);
  const stillCalipers = engine.createTransforms(parking.length * 4);
  stillCalipers.write(stillData);
  const dark = carMaterials(engine, shared, false);
  addCars(engine, meshes, dark, PARKED, still, stillCalipers, parking.length, false);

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
      caliperMatrices(m, caliperData, MAX_CARS);
      calipers.write(caliperData);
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
