/** Six cars: Deck 9's body in the colours of this race, wheels that turn, steer and spring, lamps, and the flame of the boost. */
import { carBody, HEAD } from "@vektor/client/car-body";
import { carWheel } from "@vektor/client/car-wheel";
import { compose, isLean, type Material, type Rgb } from "@vektor/engine";
import { Car, CAR_STRIDE, CARS, Word } from "@vektor/greenwave-wasm";
import { rotate } from "@vektor/racing";
import { Mesher } from "@vektor/client/mesh";
import { type Part, shine, type Stage } from "../part";

/** The body's own origin lies this much over the centre of mass: both have the wheels in the same place. */
const LIFT = 0.17;
/** `track`, `hub` and `axle` of STREET in crates/greenwave: front left, front right, rear left, rear right. */
const HUBS = [
  [-0.8, -0.17, -1.34],
  [0.8, -0.17, -1.34],
  [-0.8, -0.17, 1.38],
  [0.8, -0.17, 1.38],
] as const;
/** Linear, the player first. Their lightness differs as much as their hue: told apart at night. */
export const PAINT: readonly { name: string; color: Rgb; metallic: number; roughness: number }[] = [
  { name: "You", color: [0.02, 0.34, 0.13], metallic: 0.6, roughness: 0.32 },
  { name: "Marlow", color: [0.42, 0.006, 0.012], metallic: 0.5, roughness: 0.35 },
  { name: "Ines", color: [0.62, 0.62, 0.6], metallic: 0.1, roughness: 0.38 },
  { name: "Kestrel", color: [0.01, 0.06, 0.42], metallic: 0.65, roughness: 0.33 },
  { name: "Bao", color: [0.7, 0.26, 0.004], metallic: 0.3, roughness: 0.38 },
  { name: "Vesna", color: [0.16, 0.014, 0.32], metallic: 0.65, roughness: 0.33 },
];
const ONE = [1, 1, 1] as const;
const NONE = [0, 0, 0] as const;

/** The quaternion at `a[i]`, then turned about its own y by `yaw` and x by `pitch`. */
function turn(
  a: ArrayLike<number>,
  i: number,
  yaw: number,
  pitch: number,
  out: Float64Array,
): void {
  const [sy, cy] = [Math.sin(yaw / 2), Math.cos(yaw / 2)];
  const [sx, cx] = [Math.sin(pitch / 2), Math.cos(pitch / 2)];
  const [x, y, z, w] = [cy * sx, sy * cx, -sy * sx, cy * cx];
  const [ax, ay, az, aw] = [a[i]!, a[i + 1]!, a[i + 2]!, a[i + 3]!];
  out[0] = aw * x + ax * w + ay * z - az * y;
  out[1] = aw * y - ax * z + ay * w + az * x;
  out[2] = aw * z + ax * y - ay * x + az * w;
  out[3] = aw * w - ax * x - ay * y - az * z;
}

/** Matrices of a car: body, four wheels, four calipers, lamps of the brake, flame. */
const PARTS = 11;
const BRAKE = 9;
const FLAME = 10;
const EXHAUST_Z = 2.05;

export function createCars({ engine, sim, view }: Stage): Part {
  const transforms = engine.createTransforms(CARS * PARTS);
  const matrices = new Float32Array(CARS * PARTS * 16);
  const each = (...parts: number[]): Uint32Array<ArrayBuffer> =>
    Uint32Array.from(
      { length: CARS * parts.length },
      (_, i) => Math.floor(i / parts.length) * PARTS + parts[i % parts.length]!,
    );
  const add = (mesh: Mesher, crease: number, material: Material, parts: number[], shadow = false) =>
    engine.addBatch({
      mesh: engine.addMesh(mesh.build(crease)),
      material: engine.addMaterial(material),
      transforms,
      instances: each(...parts),
      castsShadow: shadow,
    });
  const body = carBody();
  const painted = engine.addMesh(body.paint.build(34));
  PAINT.forEach(({ color, metallic, roughness }, car) => {
    engine.addBatch({
      mesh: painted,
      material: engine.addMaterial({ baseColor: color, metallic, roughness, clearcoat: 1 }),
      transforms,
      instances: Uint32Array.of(car * PARTS),
    });
  });
  const glow = (emissive: Rgb, baseColor: Rgb): Material => ({
    baseColor,
    roughness: 0.15,
    emissive,
  });
  add(body.trim, 0, { baseColor: [0.012, 0.012, 0.013], roughness: 0.42 }, [0], true);
  add(
    body.glass,
    40,
    { baseColor: [0.008, 0.01, 0.012], roughness: 0.04, opacity: 0.4 },
    [0],
    true,
  );
  add(body.metal, 40, { baseColor: [0.6, 0.6, 0.62], roughness: 0.22, metallic: 1 }, [0]);
  add(body.interior, 30, { baseColor: [0.03, 0.03, 0.033], roughness: 0.8 }, [0]);
  add(body.driver, 50, { baseColor: [0.2, 0.2, 0.21], roughness: 0.45, clearcoat: 0.5 }, [0]);
  add(body.gloss, 40, { baseColor: [0.006, 0.006, 0.007], roughness: 0.12, clearcoat: 1 }, [0]);
  add(body.lens, 40, { baseColor: [0.02, 0.02, 0.022], roughness: 0.04, opacity: 0.08 }, [0]);
  add(body.lampHousing, 30, { baseColor: [0.62, 0.62, 0.64], roughness: 0.16, metallic: 0.9 }, [0]);
  add(body.plate, 0, { baseColor: [0.62, 0.62, 0.58], roughness: 0.45 }, [0]);
  add(body.brakeLens, 0, glow([0.09, 0.001, 0.0005], [0.16, 0.004, 0.004]), [0]);
  add(body.headLens, 0, glow([26, 27, 30], [0.5, 0.5, 0.5]), [0]);
  add(body.tailGlow, 0, glow([5, 0.06, 0.03], [0.2, 0.01, 0.01]), [0]);
  add(body.indicator, 0, glow([0.5, 0.16, 0.01], [1, 0.35, 0.02]), [0]);
  add(body.brake, 0, glow([22, 0.35, 0.12], [0.02, 0.02, 0.02]), [BRAKE]);
  add(body.flame, 60, glow([2, 26, 9], [0.02, 0.02, 0.02]), [FLAME]);

  const wheel = carWheel();
  const mirrored = (m: Mesher): Mesher => {
    const out = new Mesher();
    out.append(m, undefined, true);
    return out;
  };
  const rubber: Material = { baseColor: [0.02, 0.02, 0.021], roughness: 0.8 };
  const alloy: Material = {
    baseColor: [0.3, 0.31, 0.33],
    roughness: 0.28,
    metallic: 0.6,
    clearcoat: 0.6,
  };
  const steel: Material = { baseColor: [0.3, 0.3, 0.31], roughness: 0.36, metallic: 0.75 };
  const lacquer: Material = { baseColor: [0.02, 0.45, 0.16], roughness: 0.35, clearcoat: 1 };
  for (const [mesh, crease, material, first] of [
    [wheel.tyre, 32, rubber, 1],
    [wheel.rim, 38, alloy, 1],
    [wheel.disc, 35, steel, 1],
    [wheel.caliper, 40, lacquer, 5],
  ] as const) {
    add(mirrored(mesh), crease, material, [first, first + 2], mesh === wheel.tyre);
    add(mesh, crease, material, [first + 1, first + 3], mesh === wheel.tyre);
  }

  const shadows = !isLean(engine.context.quality.tier);
  const turned = new Float64Array(CARS * 4);
  const flame = new Float64Array(CARS);
  const speeds = new Float64Array(CARS);
  const braking = new Float64Array(CARS);
  const [at, way, q] = [new Float64Array(3), new Float64Array(3), new Float64Array(4)];
  const long = Float64Array.of(1, 1, 1);
  const { lights } = engine;
  return {
    update({ dt, time }) {
      const { floats, words } = sim;
      const count = words[Word.count]!;
      for (let car = 0; car < CARS; car++) {
        const m = car * PARTS * 16;
        if (car >= count) {
          matrices.fill(0, m, m + PARTS * 16);
          continue;
        }
        const o = car * CAR_STRIDE;
        const place = (x: number, y: number, z: number): void => {
          rotate(floats, o + Car.rot, x, y, z, at);
          at[0] = at[0]! + floats[o]!;
          at[1] = at[1]! + floats[o + 1]!;
          at[2] = at[2]! + floats[o + 2]!;
        };
        turn(floats, o + Car.rot, 0, 0, q);
        place(0, LIFT, 0);
        compose(matrices, m, at, q, ONE);
        const speed = Math.hypot(floats[o + Car.vel]!, floats[o + Car.vel + 2]!);
        // Brake lamps: whoever loses speed faster than the air takes it.
        if (dt > 0) {
          const loss = (speeds[car]! - speed) / dt;
          speeds[car] = speed;
          braking[car] = loss > 4.5 ? 0.12 : braking[car]! - dt;
        }
        const brakes = braking[car]! > 0;
        compose(matrices, m + BRAKE * 16, at, q, brakes ? ONE : NONE);
        const burns = floats[o + Car.flow]! > 0.02 ? 1 : 0;
        flame[car] = flame[car]! + (burns - flame[car]!) * Math.min(1, dt * (burns ? 30 : 9));
        const heat = flame[car]! * (0.85 + 0.15 * Math.sin(time * 91 + car) * Math.sin(time * 57));
        // It grows out of the exhaust.
        place(0, LIFT, EXHAUST_Z * (1 - heat));
        if (heat > 0.02) {
          long[2] = heat;
          compose(matrices, m + FLAME * 16, at, q, long);
        } else matrices.fill(0, m + FLAME * 16, m + FLAME * 16 + 16);
        for (let w = 0; w < 4; w++) {
          const hub = HUBS[w]!;
          const i = car * 4 + w;
          turned[i] = (turned[i]! - floats[o + Car.spin + w]! * dt) % (Math.PI * 2);
          place(hub[0], hub[1] + floats[o + Car.press + w]!, hub[2]);
          const yaw = w < 2 ? -floats[o + Car.steer]! : 0;
          turn(floats, o + Car.rot, yaw, turned[i]!, q);
          compose(matrices, m + (1 + w) * 16, at, q, ONE);
          turn(floats, o + Car.rot, yaw, 0, q);
          compose(matrices, m + (5 + w) * 16, at, q, ONE);
        }

        const own = car === 0;
        const near =
          own || (floats[o]! - floats[0]!) ** 2 + (floats[o + 2]! - floats[2]!) ** 2 < 120 ** 2;
        if (!near) continue;
        // The player's two headlights, of the others one for both.
        for (let side = own ? -1 : 0; side <= 1; side += 2) {
          place(side * HEAD[0], HEAD[1] + LIFT, HEAD[2] - 0.12);
          rotate(floats, o + Car.rot, side * 0.05, -0.075, -0.99, way);
          const k = own ? 1 : 1.6;
          shine(
            lights,
            at[0]!,
            at[1]!,
            at[2]!,
            own ? 75 : 45,
            150 * k,
            156 * k,
            168 * k,
            way[0],
            way[1],
            way[2],
            0.88,
            0.985,
            own && shadows && !view.inside,
          );
          if (!own) break;
        }
        place(0, 0.1 + LIFT, 2.75);
        const red = brakes ? 6 : 0.8;
        const boost = heat * 5;
        shine(
          lights,
          at[0]!,
          at[1]!,
          at[2]!,
          8,
          red + boost * 0.1,
          red * 0.02 + boost,
          red * 0.01 + boost * 0.35,
        );
      }
      transforms.write(matrices);
    },
  };
}
