/** Twenty cars: bodies in ten colours, wheels that turn, steer and spring, the wing that opens. */
import { compose, type MeshId, type Rgb } from "@vektor/engine";
import { Car, CAR_STRIDE, CARS, Word } from "@vektor/formula-wasm";
import { rotate } from "@vektor/racing";
import type { Part, Stage } from "../part";
import { bodyShape, flapShape, WHEELS, wheelShape } from "./shape";

/** Linear. The teams' final colours come with their names. */
const PAINT: readonly Rgb[] = [
  [0.35, 0.02, 0.5],
  [0.02, 0.09, 0.42],
  [0.62, 0.05, 0.02],
  [0.02, 0.3, 0.28],
  [0.75, 0.3, 0.01],
  [0.7, 0.7, 0.68],
  [0.02, 0.16, 0.05],
  [0.05, 0.4, 0.75],
  [0.72, 0.55, 0.02],
  [0.08, 0.08, 0.09],
];
const ONE = [1, 1, 1] as const;

/** Quaternions: `a` at `i`, then turned about its own y by `yaw` and x by `pitch`. */
const turn = (a: Float32Array, i: number, yaw: number, pitch: number, out: Float64Array): void => {
  const [sy, cy] = [Math.sin(yaw / 2), Math.cos(yaw / 2)];
  const [sx, cx] = [Math.sin(pitch / 2), Math.cos(pitch / 2)];
  const [x, y, z, w] = [cy * sx, sy * cx, -sy * sx, cy * cx];
  const [ax, ay, az, aw] = [a[i]!, a[i + 1]!, a[i + 2]!, a[i + 3]!];
  out[0] = aw * x + ax * w + ay * z - az * y;
  out[1] = aw * y - ax * z + ay * w + az * x;
  out[2] = aw * z + ax * y - ay * x + az * w;
  out[3] = aw * w - ax * x - ay * y - az * z;
};

export function createCars({ engine, sim }: Stage): Part {
  const all = Uint32Array.from({ length: CARS }, (_, i) => i);
  const bodies = engine.createTransforms(CARS);
  const flaps = engine.createTransforms(CARS);
  const wheels = engine.createTransforms(CARS * 4);
  const carbon = engine.addMaterial({ baseColor: [0.02, 0.02, 0.022], roughness: 0.35 });
  const rubber = engine.addMaterial({ baseColor: [0.018, 0.018, 0.019], roughness: 0.75 });
  const metal = engine.addMaterial({
    baseColor: [0.12, 0.12, 0.13],
    roughness: 0.35,
    metallic: 0.9,
  });
  const { paint, dark } = bodyShape();
  const { tyre, rim } = wheelShape();
  const painted: MeshId = engine.addMesh(paint.build(35));
  PAINT.forEach((baseColor, team) => {
    const material = engine.addMaterial({ baseColor, roughness: 0.35, clearcoat: 1 });
    const instances = all.filter((car) => car % PAINT.length === team);
    engine.addBatch({ mesh: painted, material, transforms: bodies, instances });
  });
  engine.addBatch({
    mesh: engine.addMesh(dark.build(35)),
    material: carbon,
    transforms: bodies,
    instances: all,
  });
  engine.addBatch({
    mesh: engine.addMesh(flapShape().build(35)),
    material: carbon,
    transforms: flaps,
    instances: all,
  });
  const each = Uint32Array.from({ length: CARS * 4 }, (_, i) => i);
  engine.addBatch({
    mesh: engine.addMesh(tyre.build(40)),
    material: rubber,
    transforms: wheels,
    instances: each,
  });
  engine.addBatch({
    mesh: engine.addMesh(rim.build(40)),
    material: metal,
    transforms: wheels,
    instances: each,
  });

  const body = new Float32Array(CARS * 16);
  const flap = new Float32Array(CARS * 16);
  const wheel = new Float32Array(CARS * 64);
  const turned = new Float64Array(CARS * 4);
  const [at, q, r] = [new Float64Array(3), new Float64Array(4), new Float64Array(4)];
  return {
    update(dt) {
      const { floats, words } = sim;
      const count = words[Word.count]!;
      body.fill(0);
      flap.fill(0);
      wheel.fill(0);
      for (let car = 0; car < count; car++) {
        const o = car * CAR_STRIDE;
        const [x, y, z] = [floats[o]!, floats[o + 1]!, floats[o + 2]!];
        const place = (px: number, py: number, pz: number): void => {
          rotate(floats, o + Car.rot, px, py, pz, at);
          at[0] = at[0]! + x;
          at[1] = at[1]! + y;
          at[2] = at[2]! + z;
        };
        place(0, 0, 0);
        turn(floats, o + Car.rot, 0, 0, q);
        compose(body, car * 16, at, q, ONE);
        place(0, 0.63, 2.24);
        // Closed it stands steep, open it lies in the wind.
        turn(floats, o + Car.rot, 0, 0.95 - 0.85 * floats[o + Car.wings]!, r);
        compose(flap, car * 16, at, r, ONE);
        for (let w = 0; w < 4; w++) {
          const hub = WHEELS[w]!;
          const i = car * 4 + w;
          turned[i] = (turned[i]! - floats[o + Car.spin + w]! * dt) % (Math.PI * 2);
          place(hub[0], hub[1] + floats[o + Car.press + w]!, hub[2]);
          turn(floats, o + Car.rot, w < 2 ? -floats[o + Car.steer]! : 0, turned[i]!, r);
          compose(wheel, i * 16, at, r, ONE);
        }
      }
      bodies.write(body);
      flaps.write(flap);
      wheels.write(wheel);
    },
  };
}
