import { type MaterialId, ParticleKind } from "@vektor/engine";
import { Turret, TURRET_STRIDE, TURRETS, TURRETS_AT } from "@vektor/heist-wasm";
import { type GameFrame, Mesher, type Sim, type V3 } from "@vektor/shell";
import { attach, loft, obox, torus, zero } from "./drones";
import { IDENTITY, type Kit, NO_ROOM, type Part } from "./kit";

/** Length along a ray until it hits something, at most `max`. */
export type Ray = (
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  max: number,
) => number;

const RANGE = 25;
const SHOT = 0.08;
/** From the pivot along the aim. */
const MUZZLE = 0.375;

/** Ceiling plate, cable box and conduit, around a pivot 0.3 m below the ceiling. */
function mount(kit: Kit, x: number, y: number, z: number): void {
  const steel = kit.mesh(kit.materials.darkSteel, NO_ROOM);
  const black = kit.mesh(kit.materials.black, NO_ROOM);
  obox(steel, [x, y + 0.29, z], [0.15, 0.01, 0.15], 0.006);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      black.pipe(
        [
          [x + sx * 0.12, y + 0.281, z + sz * 0.12],
          [x + sx * 0.12, y + 0.27, z + sz * 0.12],
        ],
        0.012,
        6,
      );
    }
  steel.lathe(
    [
      [0.135, 0.001],
      [0.135, 0.085],
      [0.15, 0.092],
      [0.175, 0.092],
      [0.185, 0.06],
      [0.28, 0.055],
    ],
    24,
    [x, y, z],
    "y",
  );
  for (let i = 0; i < 4; i++) torus(black, [x, y + 0.195 + i * 0.022, z], 0.062, 0.008, 24, 6);
  // Cable box with a lid, two glands and a conduit into the ceiling.
  obox(steel, [x + 0.2, y + 0.225, z], [0.055, 0.052, 0.075], 0.008);
  obox(black, [x + 0.2, y + 0.17, z], [0.045, 0.004, 0.062], 0.002);
  obox(black, [x + 0.257, y + 0.225, z], [0.003, 0.03, 0.05], 0.002);
  steel.pipe(
    [
      [x + 0.2, y + 0.27, z - 0.035],
      [x + 0.2, y + 0.3, z - 0.035],
    ],
    0.022,
    12,
  );
  black.pipe(
    [
      [x + 0.19, y + 0.17, z + 0.035],
      [x + 0.175, y + 0.12, z + 0.05],
      [x + 0.11, y + 0.11, z + 0.045],
      [x + 0.06, y + 0.14, z + 0.03],
    ],
    0.011,
    8,
  );
  black.pipe(
    [
      [x + 0.215, y + 0.17, z - 0.02],
      [x + 0.19, y + 0.135, z - 0.055],
      [x + 0.05, y + 0.155, z - 0.05],
    ],
    0.007,
    6,
  );
}

/** Turns with the yaw: bearing and two arms down to the pitch axis. */
function fork(): { grey: Mesher; dark: Mesher } {
  const [grey, dark] = [new Mesher(), new Mesher()];
  grey.lathe(
    [
      [0.088, 0.001],
      [0.088, 0.09],
      [0.1, 0.11],
      [0.128, 0.11],
      [0.135, 0.095],
    ],
    32,
    [0, 0, 0],
    "y",
  );
  torus(dark, [0, 0.131, 0], 0.097, 0.007, 32, 6);
  for (const s of [-1, 1]) {
    obox(grey, [s * 0.112, 0.06, 0], [0.016, 0.052, 0.045], 0.012);
    obox(grey, [s * 0.112, 0.005, 0], [0.016, 0.03, 0.034], 0.01);
    dark.pipe(
      [
        [s * 0.12, 0, 0],
        [s * 0.14, 0, 0],
      ],
      0.033,
      20,
    );
    grey.pipe(
      [
        [s * 0.138, 0, 0],
        [s * 0.147, 0, 0],
      ],
      0.016,
      8,
    );
    for (const y of [0.04, 0.085])
      dark.pipe(
        [
          [s * 0.127, y, 0.022],
          [s * 0.132, y, 0.022],
        ],
        0.006,
        6,
      );
  }
  return { grey, dark };
}

/** Turns with yaw and pitch around the origin, the barrel towards -Z. */
function head(): { grey: Mesher; dark: Mesher; lens: Mesher; ring: Mesher } {
  const [grey, dark, lens, ring] = [new Mesher(), new Mesher(), new Mesher(), new Mesher()];
  loft(
    grey,
    [
      [-0.125, 0.06, -0.05, 0.05],
      [-0.1, 0.092, -0.072, 0.07],
      [0.03, 0.094, -0.075, 0.072],
    ],
    4,
    28,
  );
  loft(dark, [
    [0.03, 0.088, -0.068, 0.066],
    [0.045, 0.088, -0.068, 0.066],
  ]);
  loft(
    grey,
    [
      [0.045, 0.094, -0.075, 0.072],
      [0.11, 0.085, -0.065, 0.065],
      [0.135, 0.06, -0.045, 0.048],
    ],
    4,
    28,
  );
  // Armoured face plate with its bolts, and a black band down each side.
  obox(dark, [0, -0.008, -0.126], [0.056, 0.05, 0.006], 0.004);
  for (const x of [-0.043, 0.043])
    for (const y of [-0.043, 0.027])
      grey.pipe(
        [
          [x, y, -0.131],
          [x, y, -0.136],
        ],
        0.0055,
        6,
      );
  for (const s of [-1, 1]) {
    obox(dark, [s * 0.0935, -0.012, -0.03], [0.003, 0.036, 0.055], 0.002);
    for (let i = 0; i < 4; i++)
      obox(grey, [s * 0.097, -0.012, -0.063 + i * 0.022], [0.0015, 0.027, 0.0035], 0.001);
  }
  // Cooling fins on the back and vents on top.
  for (let i = 0; i < 7; i++)
    obox(dark, [-0.051 + i * 0.017, 0, 0.14], [0.0032, 0.042, 0.022], 0.0015);
  for (let i = 0; i < 4; i++)
    obox(dark, [0, 0.0725, -0.07 + i * 0.022], [0.045, 0.0016, 0.005], 0.001);
  // Laser barrel: sleeve, stack of fins, muzzle with three prongs.
  dark.pipe(
    [
      [0, -0.012, -0.12],
      [0, -0.012, -0.16],
    ],
    0.044,
    24,
  );
  grey.pipe(
    [
      [0, -0.012, -0.155],
      [0, -0.012, -0.33],
    ],
    0.019,
    16,
  );
  for (let i = 0; i < 9; i++) {
    const z = -0.17 - i * 0.0135;
    dark.pipe(
      [
        [0, -0.012, z],
        [0, -0.012, z - 0.005],
      ],
      0.036 - i * 0.0007,
      20,
    );
  }
  dark.pipe(
    [
      [0, -0.012, -0.305],
      [0, -0.012, -0.355],
    ],
    0.026,
    20,
  );
  torus(grey, [0, -0.012, -0.356], 0.02, 0.0045, 20, 6, [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  lens.pipe(
    [
      [0, -0.012, -0.352],
      [0, -0.012, -0.357],
    ],
    0.0165,
    20,
  );
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    obox(
      dark,
      [c * 0.026, -0.012 + s * 0.026, -0.362],
      [0.004, 0.004, 0.014],
      0.0015,
      [c, s, 0],
      [-s, c, 0],
    );
  }
  torus(ring, [0, -0.012, -0.161], 0.0445, 0.0045, 32, 6, [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  // Lamps on top and on both flanks, to be read from below and from the side.
  obox(ring, [0, 0.0755, 0.082], [0.028, 0.0025, 0.005], 0.0015);
  for (const s of [-1, 1]) obox(ring, [s * 0.096, 0.036, 0.06], [0.0025, 0.0065, 0.036], 0.002);
  // Camera eye in its own pod on the side, with a hood.
  obox(dark, [0.078, 0.048, -0.075], [0.034, 0.032, 0.058], 0.014);
  const eye: V3 = [0.082, 0.048, -0.133];
  dark.pipe([eye, [eye[0], eye[1], eye[2] - 0.022]], 0.026, 20);
  torus(
    grey,
    [eye[0], eye[1], eye[2] - 0.022],
    0.023,
    0.0045,
    20,
    6,
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  );
  lens.pipe(
    [
      [eye[0], eye[1], eye[2] - 0.018],
      [eye[0], eye[1], eye[2] - 0.026],
    ],
    0.019,
    20,
  );
  obox(dark, [eye[0], eye[1] + 0.03, eye[2] - 0.018], [0.027, 0.003, 0.026], 0.0015);
  // Cable loop from the back of the head.
  dark.pipe(
    [
      [-0.05, 0.03, 0.125],
      [-0.075, 0.075, 0.13],
      [-0.07, 0.09, 0.06],
      [-0.05, 0.068, 0.02],
    ],
    0.009,
    8,
  );
  for (const s of [-1, 1])
    for (const z of [-0.085, 0.015, 0.075]) {
      dark.pipe(
        [
          [s * 0.088, -0.02, z],
          [s * 0.096, -0.02, z],
        ],
        0.006,
        6,
      );
    }
  return { grey, dark, lens, ring };
}

export function createTurrets(kit: Kit, sim: Sim, ray?: Ray): Part {
  const { engine, materials } = kit;
  // The positions are the level's: fill them in before the first frame.
  sim.view(1);
  for (let i = 0; i < TURRETS; i++) {
    const at = TURRETS_AT + i * TURRET_STRIDE + Turret.pos;
    const [x, y, z] = [sim.floats[at]!, sim.floats[at + 1]!, sim.floats[at + 2]!];
    if (x || y || z) mount(kit, x, y, z);
  }

  const f = fork();
  const h = head();
  const make = () => ({
    data: new Float32Array(TURRETS * 16),
    transforms: engine.createTransforms(TURRETS),
  });
  const forks = make();
  const heads = make();
  const busy = make();
  const idle = make();
  const groups = [forks, heads, busy, idle];
  const all = Uint32Array.from({ length: TURRETS }, (_, i) => i);
  const add = (
    mesh: Mesher,
    material: MaterialId,
    group: (typeof groups)[number],
    castsShadow = true,
  ) =>
    engine.addBatch({
      mesh: engine.addMesh(mesh.build(40)),
      material,
      transforms: group.transforms,
      instances: all,
      castsShadow,
    });
  const grey = materials.greyPaint;
  const dark = materials.darkSteel;
  // Fork and head share a mesh per material, but turn differently, so two batches each.
  add(f.grey, grey, forks);
  add(f.dark, dark, forks);
  add(h.grey, grey, heads);
  add(h.dark, dark, heads);
  add(h.lens, materials.lens, heads, false);
  const red = kit.glow([5, 0.09, 0.03]);
  const white = kit.glow([0.7, 0.75, 0.85]);
  const busyRing = add(h.ring, red, busy, false);
  const idleRing = add(h.ring, white, idle, false);

  const shots = new Int16Array(TURRETS).fill(-1);
  const firedAt = new Float64Array(TURRETS).fill(-1);
  const world = IDENTITY;

  return {
    update({ time }: GameFrame): void {
      const { floats } = sim;
      let anyBusy = false;
      let anyIdle = false;
      for (let i = 0; i < TURRETS; i++) {
        const at = TURRETS_AT + i * TURRET_STRIDE;
        const o = i * 16;
        const x = floats[at + Turret.pos]!;
        const y = floats[at + Turret.pos + 1]!;
        const z = floats[at + Turret.pos + 2]!;
        if (!x && !y && !z) {
          for (const g of groups) zero(g.data, o);
          continue;
        }
        const yaw = floats[at + Turret.yaw]!;
        const pitch = floats[at + Turret.pitch]!;
        const operated = floats[at + Turret.operator]! > 0;
        attach(forks.data, o, world, 0, x, y, z, yaw);
        attach(heads.data, o, world, 0, x, y, z, yaw, pitch);
        (operated ? busy : idle).data.set(heads.data.subarray(o, o + 16), o);
        zero((operated ? idle : busy).data, o);
        anyBusy ||= operated;
        anyIdle ||= !operated;

        const dx = -Math.sin(yaw) * Math.cos(pitch);
        const dy = Math.sin(pitch);
        const dz = -Math.cos(yaw) * Math.cos(pitch);
        // The barrel sits 12 mm under the pivot.
        const mx = x + dx * MUZZLE - Math.sin(yaw) * Math.sin(pitch) * 0.012;
        const my = y + dy * MUZZLE - Math.cos(pitch) * 0.012;
        const mz = z + dz * MUZZLE - Math.cos(yaw) * Math.sin(pitch) * 0.012;

        const count = floats[at + Turret.shots]!;
        const fired = shots[i]! >= 0 && count !== shots[i];
        shots[i] = count;
        const ex = floats[at + Turret.end]!;
        const ey = floats[at + Turret.end + 1]!;
        const ez = floats[at + Turret.end + 2]!;
        if (fired) {
          firedAt[i] = time;
          engine.effects.emit(ParticleKind.spark, ex, ey, ez, -dx, 1 - dy, -dz, 40);
          engine.effects.emit(ParticleKind.smoke, ex, ey, ez, 0, 0.3, 0, 3);
        }
        const age = time - firedAt[i]!;
        const hot = firedAt[i]! >= 0 && age < SHOT;
        if (hot) {
          const k = 1 - age / SHOT;
          kit.beam(mx, my, mz, ex, ey, ez, 0.012 + 0.03 * k, 60 * k + 8, 2 * k, k);
          kit.point(mx + dx * 0.1, my + dy * 0.1, mz + dz * 0.1, 7, 60 * k, 5 * k, 2 * k);
          kit.point(ex - dx * 0.15, ey - dy * 0.15, ez - dz * 0.15, 4, 20 * k, 2 * k, k);
        } else {
          const length = ray ? ray(mx, my, mz, dx, dy, dz, RANGE) : RANGE;
          const glow = operated ? 7 : 1.6;
          kit.beam(
            mx,
            my,
            mz,
            mx + dx * length,
            my + dy * length,
            mz + dz * length,
            operated ? 0.004 : 0.0025,
            glow,
            glow * 0.02,
            glow * 0.01,
          );
        }
        if (operated) kit.point(x, y - 0.15, z, 2, 0.5, 0.01, 0.004);
      }
      busyRing.visible = anyBusy;
      idleRing.visible = anyIdle;
      for (const g of groups) g.transforms.write(g.data);
    },
  };
}
