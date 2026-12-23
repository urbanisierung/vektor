import { type MaterialId, ParticleKind, type Rgb } from "@vektor/engine";
import {
  Gun,
  GUN_STRIDE,
  GUNS_AT,
  NODES,
  Role,
  Seat,
  SEAT_STRIDE,
  TURRETS,
} from "@vektor/heist-wasm";
import { type GameFrame, glyphs, Mesher, type Sim, type V3 } from "@vektor/shell";
import { createRay, type Ray } from "../ray";
import { attach, loft, obox, torus, zero } from "./drones";
import { createMovers, IDENTITY, type Kit, NO_ROOM, type Part } from "./kit";

export type { Ray };

const RANGE = 25;
const SHOT = 0.09;
/** From the ceiling to the pivot. */
const DROP = 0.4;
/** The weapon's tip from the pivot: ahead and below. */
const MUZZLE = 0.262;
const UNDER = 0.047;
/** A rover carries the same head, smaller. */
export const ROVER_HEAD = 0.74;

/**
 * Where the weapon of a node ends and where it points: x, y, z, dx, dy, dz into `out`. False for a
 * node the sim has not placed.
 */
export function muzzle(floats: Float32Array, node: number, out: Float32Array): boolean {
  const at = GUNS_AT + node * GUN_STRIDE;
  const x = floats[at + Gun.pos]!;
  const y = floats[at + Gun.pos + 1]!;
  const z = floats[at + Gun.pos + 2]!;
  if (!x && !y && !z) return false;
  const yaw = floats[at + Gun.yaw]!;
  const pitch = floats[at + Gun.pitch]!;
  const s = node < TURRETS ? 1 : ROVER_HEAD;
  const [sy, cy] = [Math.sin(yaw), Math.cos(yaw)];
  const [sp, cp] = [Math.sin(pitch), Math.cos(pitch)];
  const [dx, dy, dz] = [-sy * cp, sp, -cy * cp];
  out[0] = x + (dx * MUZZLE - sy * sp * -UNDER) * s;
  out[1] = y + (dy * MUZZLE - cp * UNDER) * s;
  out[2] = z + (dz * MUZZLE - cy * sp * -UNDER) * s;
  out[3] = dx;
  out[4] = dy;
  out[5] = dz;
  return true;
}

/** Letters on a plane: `u` runs along the text, `v` up. */
function label(
  m: Mesher,
  text: string,
  height: number,
  at: V3,
  u: V3,
  v: V3,
  out: V3,
  centre = true,
): void {
  const letters = glyphs(text, height);
  const wide = centre ? Math.max(...letters.flatMap((g) => g.map(([x]) => x))) : 0;
  for (const g of letters) {
    m.face(
      g.map(([x, y]): V3 => {
        const a = x - wide / 2;
        const b = y - (centre ? height / 2 : 0);
        return [
          at[0] + u[0] * a + v[0] * b,
          at[1] + u[1] * a + v[1] * b,
          at[2] + u[2] * a + v[2] * b,
        ];
      }),
      out,
    );
  }
}

const X: V3 = [1, 0, 0];
const Y: V3 = [0, 1, 0];
const Z: V3 = [0, 0, 1];

function bolt(m: Mesher, at: V3, axis: V3, r = 0.0045): void {
  const to: V3 = [at[0] + axis[0] * 0.003, at[1] + axis[1] * 0.003, at[2] + axis[2] * 0.003];
  m.pipe([at, to], r, 6);
}

/** Ceiling plate, neck with a cable, and the yaw drive, around a pivot `DROP` below the ceiling. */
function mount(kit: Kit, x: number, y: number, z: number): void {
  const shell = kit.mesh(kit.materials.whitePaint, NO_ROOM);
  const steel = kit.mesh(kit.materials.steel, NO_ROOM);
  const black = kit.mesh(kit.materials.black, NO_ROOM);
  const top = y + DROP;
  obox(shell, [x, top - 0.012, z], [0.13, 0.012, 0.13], 0.007);
  obox(black, [x, top - 0.026, z], [0.112, 0.002, 0.112], 0.001);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      bolt(steel, [x + sx * 0.098, top - 0.028, z + sz * 0.098], [0, -1, 0], 0.01);
  // A cast neck that flares into both ends.
  shell.lathe(
    [
      [0.19, 0.001],
      [0.19, 0.097],
      [0.2, 0.108],
      [0.232, 0.108],
      [0.245, 0.096],
      [0.256, 0.06],
      [0.28, 0.044],
      [DROP - 0.06, 0.042],
      [DROP - 0.038, 0.052],
      [DROP - 0.027, 0.08],
    ],
    32,
    [x, y, z],
    "y",
  );
  for (const h of [0.206, 0.224]) torus(black, [x, y + h, z], 0.1085, 0.0022, 40, 4);
  torus(steel, [x, y + DROP - 0.064, z], 0.0445, 0.005, 28, 6);
  torus(black, [x, y + 0.183, z], 0.086, 0.007, 32, 6);
  // Cable from a gland in the plate into the drive.
  for (const [s, r] of [
    [1, 0.0095],
    [-1, 0.006],
  ] as const) {
    black.pipe(
      [
        [x + s * 0.092, top - 0.026, z],
        [x + s * 0.108, top - 0.075, z + 0.012],
        [x + s * 0.104, top - 0.125, z + 0.018],
        [x + s * 0.078, y + 0.252, z + 0.014],
        [x + s * 0.062, y + 0.232, z + 0.01],
      ],
      r,
      8,
    );
    steel.pipe(
      [
        [x + s * 0.092, top - 0.028, z],
        [x + s * 0.094, top - 0.044, z],
      ],
      r * 1.7,
      8,
    );
  }
}

/** Turns with the yaw: the turntable and two cast arms down to the pitch axis. */
function fork(): { shell: Mesher; dark: Mesher } {
  const [shell, dark] = [new Mesher(), new Mesher()];
  shell.lathe(
    [
      [0.128, 0.001],
      [0.128, 0.078],
      [0.14, 0.096],
      [0.166, 0.099],
      [0.176, 0.09],
      [0.179, 0.06],
    ],
    32,
    [0, 0, 0],
    "y",
  );
  for (const s of [-1, 1]) {
    // A yoke arm with rounded shoulders, drawn side on.
    shell.prism(
      [
        [-0.058, 0.15],
        [-0.052, 0.166],
        [0.052, 0.166],
        [0.058, 0.15],
        [0.04, 0.02],
        [0.032, -0.022],
        [0.016, -0.038],
        [-0.016, -0.038],
        [-0.032, -0.022],
        [-0.04, 0.02],
      ],
      [s * 0.122, 0, 0],
      [0, 0, -1],
      Y,
      0.013,
    );
    obox(shell, [s * 0.098, 0.151, 0], [0.024, 0.013, 0.05], 0.009);
    // Bearing: a steel race, a dark cap and its screws.
    torus(dark, [s * 0.1355, 0, 0], 0.028, 0.0035, 28, 6, Y, Z, X);
    dark.pipe(
      [
        [s * 0.134, 0, 0],
        [s * 0.141, 0, 0],
      ],
      0.019,
      24,
    );
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.78;
      bolt(dark, [s * 0.141, Math.sin(a) * 0.012, Math.cos(a) * 0.012], [s, 0, 0], 0.0028);
    }
    label(dark, "AEGIS", 0.017, [s * 0.1355, 0.085, 0], [0, 0, -s], Y, [s, 0, 0]);
  }
  return { shell, dark };
}

interface Head {
  shell: Mesher;
  dark: Mesher;
  metal: Mesher;
  lens: Mesher;
  ring: Mesher;
}

const barrel = (m: Mesher, x: number, y: number, from: number, to: number, r: number) =>
  m.pipe(
    [
      [x, y, from],
      [x, y, to],
    ],
    r,
    28,
  );

/** Turns with yaw and pitch around the origin, looking towards -Z. */
function head(): Head {
  const p: Head = {
    shell: new Mesher(),
    dark: new Mesher(),
    metal: new Mesher(),
    lens: new Mesher(),
    ring: new Mesher(),
  };
  // Two cast halves with a seam between them.
  loft(
    p.shell,
    [
      [-0.118, 0.07, -0.05, 0.05],
      [-0.108, 0.086, -0.066, 0.066],
      [-0.09, 0.092, -0.072, 0.072],
      [0.012, 0.092, -0.072, 0.072],
    ],
    4.5,
    40,
  );
  loft(
    p.dark,
    [
      [0.012, 0.086, -0.066, 0.066],
      [0.018, 0.086, -0.066, 0.066],
    ],
    4.5,
    40,
  );
  loft(
    p.shell,
    [
      [0.018, 0.092, -0.072, 0.072],
      [0.09, 0.09, -0.07, 0.07],
      [0.122, 0.076, -0.056, 0.058],
      [0.136, 0.056, -0.038, 0.042],
    ],
    4.5,
    40,
  );
  // Face: a dark recessed plate, the main camera above, the laser below.
  loft(
    p.dark,
    [
      [-0.124, 0.062, -0.043, 0.043],
      [-0.116, 0.066, -0.047, 0.047],
    ],
    5,
    32,
  );
  barrel(p.dark, -0.016, 0.012, -0.122, -0.158, 0.033);
  torus(p.metal, [-0.016, 0.012, -0.158], 0.029, 0.0038, 32, 8, X, Y, Z);
  torus(p.dark, [-0.016, 0.012, -0.14], 0.034, 0.002, 32, 4, X, Y, Z);
  loft(
    p.lens,
    [
      [-0.166, 0.005, 0.007, 0.017],
      [-0.163, 0.018, -0.006, 0.03],
      [-0.156, 0.027, -0.015, 0.039],
    ],
    2,
    28,
    -0.016,
  );
  // Range finder and lamp beside it.
  barrel(p.metal, 0.036, 0.022, -0.12, -0.132, 0.0125);
  barrel(p.lens, 0.036, 0.022, -0.13, -0.1335, 0.009);
  barrel(p.metal, 0.04, -0.006, -0.12, -0.128, 0.0065);
  barrel(p.lens, 0.04, -0.006, -0.127, -0.1295, 0.0045);
  // The laser: a finned sleeve and a slim bright barrel.
  barrel(p.dark, 0, -UNDER, -0.11, -0.152, 0.0205);
  for (let i = 0; i < 5; i++)
    barrel(p.dark, 0, -UNDER, -0.16 - i * 0.011, -0.1645 - i * 0.011, 0.0165);
  barrel(p.metal, 0, -UNDER, -0.15, -0.248, 0.0095);
  barrel(p.dark, 0, -UNDER, -0.236, -MUZZLE, 0.0145);
  torus(p.metal, [0, -UNDER, -MUZZLE], 0.0105, 0.0025, 24, 6, X, Y, Z);
  barrel(p.lens, 0, -UNDER, -MUZZLE + 0.004, -MUZZLE - 0.0012, 0.0085);
  torus(p.ring, [0, -UNDER, -0.1525], 0.0215, 0.0022, 28, 6, X, Y, Z);
  // Sun hood over the camera.
  obox(p.shell, [-0.016, 0.052, -0.138], [0.043, 0.0032, 0.028], 0.0025);
  // Vents on top and at the back.
  for (let i = 0; i < 5; i++)
    obox(p.dark, [0, 0.0722, 0.034 + i * 0.012], [0.038 - i * 0.002, 0.0014, 0.0032], 0.001);
  for (let i = 0; i < 6; i++)
    obox(p.dark, [0, -0.028 + i * 0.011, 0.1365], [0.036, 0.0028, 0.0018], 0.001);
  // Service lid with screws, maker's plate and warning text on the flanks.
  for (const s of [-1, 1]) {
    obox(p.dark, [s * 0.0915, 0, 0.062], [0.0012, 0.038, 0.034], 0.001);
    obox(p.shell, [s * 0.0925, 0, 0.062], [0.0015, 0.034, 0.03], 0.0012);
    for (const y of [-0.025, 0.025])
      for (const z of [0.04, 0.084]) bolt(p.metal, [s * 0.0936, y, z], [s, 0, 0], 0.0032);
    const face: V3 = [s, 0, 0];
    const along: V3 = [0, 0, -s];
    label(p.dark, "LASER 3B", 0.011, [s * 0.0925, -0.028, -0.05], along, Y, face);
    label(p.dark, "SEC-07", 0.016, [s * 0.0925, 0.032, -0.05], along, Y, face);
    // Pitch axle.
    p.metal.pipe(
      [
        [s * 0.088, 0, 0],
        [s * 0.11, 0, 0],
      ],
      0.022,
      24,
    );
    // Status light bars along the lower edges.
    obox(p.ring, [s * 0.0905, -0.045, -0.052], [0.0016, 0.0035, 0.032], 0.0012);
  }
  obox(p.ring, [0, 0.0728, -0.062], [0.022, 0.0014, 0.0045], 0.001);
  // Cable loop out of the back.
  p.dark.pipe(
    [
      [-0.035, 0.035, 0.125],
      [-0.052, 0.072, 0.15],
      [-0.048, 0.098, 0.12],
      [-0.035, 0.098, 0.06],
      [-0.028, 0.068, 0.035],
    ],
    0.0068,
    8,
  );
  return p;
}

/** The turrets, the heads on the rovers, and every node's sight and shot. */
export function createTurrets(kit: Kit, sim: Sim, ray: Ray = createRay(sim)): Part {
  const { engine, materials } = kit;
  // The positions are the level's: fill them in before the first frame.
  sim.view(1);
  for (let i = 0; i < TURRETS; i++) {
    const at = GUNS_AT + i * GUN_STRIDE + Gun.pos;
    const [x, y, z] = [sim.floats[at]!, sim.floats[at + 1]!, sim.floats[at + 2]!];
    if (x || y || z) mount(kit, x, y, z);
  }

  const f = fork();
  const h = head();
  const make = () => createMovers(engine, NODES);
  const forks = make();
  const heads = make();
  const busy = make();
  const idle = make();
  const groups = [forks, heads, busy, idle];
  const all = Uint32Array.from({ length: NODES }, (_, i) => i);
  const add = (
    mesh: Mesher,
    material: MaterialId,
    group: (typeof groups)[number],
    castsShadow = true,
  ) =>
    engine.addBatch({
      mesh: engine.addMesh(mesh.build(42)),
      material,
      transforms: group.transforms,
      instances: all,
      castsShadow,
    });
  const own = (baseColor: Rgb, roughness: number, metallic = 0): MaterialId =>
    engine.addMaterial({ baseColor, roughness, metallic });
  const shell = own([0.46, 0.47, 0.47], 0.52);
  const dark = own([0.022, 0.024, 0.027], 0.45, 0.3);
  add(f.shell, shell, forks);
  add(f.dark, dark, forks, false);
  add(h.shell, shell, heads);
  add(h.dark, dark, heads);
  add(h.metal, materials.steel, heads, false);
  add(h.lens, materials.lens, heads, false);
  const busyRing = add(h.ring, kit.glow([6, 0.1, 0.03]), busy, false);
  const idleRing = add(h.ring, kit.glow([0.5, 0.6, 0.75]), idle, false);

  const shots = new Int16Array(NODES).fill(-1);
  const firedAt = new Float64Array(NODES).fill(-1);
  const tip = new Float32Array(6);

  return {
    update({ time }: GameFrame): void {
      const { floats } = sim;
      const me = sim.seat * SEAT_STRIDE;
      const mine = floats[me + Seat.role] === Role.security ? floats[me + Seat.node]! : -1;
      let anyBusy = false;
      let anyIdle = false;
      for (let i = 0; i < NODES; i++) {
        const at = GUNS_AT + i * GUN_STRIDE;
        const o = i * 16;
        if (!muzzle(floats, i, tip)) {
          for (const g of groups) zero(g.data, o);
          shots[i] = -1;
          continue;
        }
        const x = floats[at + Gun.pos]!;
        const y = floats[at + Gun.pos + 1]!;
        const z = floats[at + Gun.pos + 2]!;
        const yaw = floats[at + Gun.yaw]!;
        const pitch = floats[at + Gun.pitch]!;
        const operated = floats[at + Gun.operator]! > 0;
        const scale = i < TURRETS ? 1 : ROVER_HEAD;
        if (i < TURRETS) attach(forks.data, o, IDENTITY, 0, x, y, z, yaw);
        else zero(forks.data, o);
        attach(heads.data, o, IDENTITY, 0, x, y, z, yaw, pitch, 0, scale);
        const lit = operated ? busy : idle;
        attach(lit.data, o, IDENTITY, 0, x, y, z, yaw, pitch, 0, scale);
        zero((operated ? idle : busy).data, o);
        anyBusy ||= operated;
        anyIdle ||= !operated;

        const [mx, my, mz] = [tip[0]!, tip[1]!, tip[2]!];
        const [dx, dy, dz] = [tip[3]!, tip[4]!, tip[5]!];
        const count = floats[at + Gun.shots]!;
        const fired = shots[i]! >= 0 && count !== shots[i];
        shots[i] = count;
        const ex = floats[at + Gun.end]!;
        const ey = floats[at + Gun.end + 1]!;
        const ez = floats[at + Gun.end + 2]!;
        if (fired) {
          firedAt[i] = time;
          engine.effects.emit(ParticleKind.spark, ex, ey, ez, -dx, 1 - dy, -dz, 40);
          engine.effects.emit(ParticleKind.smoke, ex, ey, ez, 0, 0.3, 0, 3);
        }
        const age = time - firedAt[i]!;
        if (firedAt[i]! >= 0 && age < SHOT) {
          const k = 1 - age / SHOT;
          // A white-hot core inside a red sheath.
          kit.beam(mx, my, mz, ex, ey, ez, 0.012 + 0.022 * k, 55 * k + 8, 2 * k, k);
          kit.beam(mx, my, mz, ex, ey, ez, 0.0045, 40 * k, 22 * k, 16 * k);
          kit.point(mx + dx * 0.1, my + dy * 0.1, mz + dz * 0.1, 6, 45 * k, 6 * k, 3 * k);
          kit.point(ex - dx * 0.15, ey - dy * 0.15, ez - dz * 0.15, 4, 20 * k, 2 * k, k);
        } else {
          const length = ray(mx, my, mz, dx, dy, dz, RANGE);
          const [tx, ty, tz] = [mx + dx * length, my + dy * length, mz + dz * length];
          if (operated) {
            // Along the own line of sight it would only cover the target.
            if (i !== mine) kit.beam(mx, my, mz, tx, ty, tz, 0.0026, 4.5, 0.06, 0.03);
            // The dot where it ends.
            kit.beam(
              tx,
              ty,
              tz,
              tx - dx * 0.004,
              ty - dy * 0.004,
              tz - dz * 0.004,
              0.009,
              14,
              0.5,
              0.3,
            );
          } else kit.beam(mx, my, mz, tx, ty, tz, 0.0012, 0.35, 0.006, 0.004);
        }
        if (operated) kit.point(mx + dx * 0.05, my - 0.09, mz + dz * 0.05, 0.9, 0.09, 0.002, 0.001);
      }
      busyRing.visible = anyBusy;
      idleRing.visible = anyIdle;
      for (const g of groups) g.send();
    },
  };
}
