import { type MaterialId, type Rgb } from "@vektor/engine";
import {
  Gun,
  GUN_STRIDE,
  GUNS_AT,
  TURRETS,
  Rover,
  ROVER_STRIDE,
  ROVERS,
  ROVERS_AT,
} from "@vektor/heist-wasm";
import { type GameFrame, glyphs, Mesher, type Sim, type V3 } from "@vektor/shell";
import { pose } from "./pose";
import { attach, loft, obox, torus, zero } from "./drones";
import { type Kit, type Part } from "./kit";

// Origin in the middle of the chassis (the sim's position), front towards -Z. The floor is 0.34
// below at rest. The head with camera and laser is turrets.ts's work.

/** Of the sim: wheel radius, and where the suspensions start. */
const WHEEL = 0.09;
const TRACK = 0.3;
const AXLE = 0.32;
/** Suspension length at rest. */
const REST = 0.25;

interface Body {
  shell: Mesher;
  black: Mesher;
  steel: Mesher;
  yellow: Mesher;
  head: Mesher;
  tail: Mesher;
  emp: Mesher;
}

function bolt(m: Mesher, at: V3, axis: V3, r = 0.006): void {
  m.pipe([at, [at[0] + axis[0] * 0.004, at[1] + axis[1] * 0.004, at[2] + axis[2] * 0.004]], r, 6);
}

function body(): Body {
  const p: Body = {
    shell: new Mesher(),
    black: new Mesher(),
    steel: new Mesher(),
    yellow: new Mesher(),
    head: new Mesher(),
    tail: new Mesher(),
    emp: new Mesher(),
  };
  // Tub between the wheels.
  loft(
    p.black,
    [
      [-0.415, 0.15, -0.06, 0.04],
      [-0.37, 0.205, -0.13, 0.045],
      [0.37, 0.205, -0.13, 0.045],
      [0.415, 0.15, -0.06, 0.04],
    ],
    7,
    32,
  );
  // The deck over the wheels, in three panels with seams between them.
  loft(
    p.shell,
    [
      [-0.42, 0.2, 0.026, 0.062],
      [-0.39, 0.268, -0.004, 0.094],
      [-0.29, 0.296, -0.012, 0.128],
      [-0.175, 0.3, -0.012, 0.138],
    ],
    7,
    40,
  );
  loft(
    p.shell,
    [
      [-0.169, 0.3, -0.012, 0.14],
      [0.169, 0.3, -0.012, 0.14],
    ],
    7,
    40,
  );
  loft(
    p.shell,
    [
      [0.175, 0.3, -0.012, 0.138],
      [0.37, 0.294, -0.01, 0.132],
      [0.408, 0.27, 0.01, 0.116],
      [0.42, 0.235, 0.03, 0.1],
    ],
    7,
    40,
  );
  // A dark core shows in the seams; a rubber bumper runs round below.
  obox(p.black, [0, 0.062, 0], [0.285, 0.05, 0.405], 0.02);
  for (const s of [-1, 1]) {
    // Side pods between the wheels, with a battery hatch and lettering.
    obox(p.black, [s * 0.245, -0.045, 0], [0.04, 0.07, 0.185], 0.022);
    obox(p.shell, [s * 0.287, -0.038, 0], [0.006, 0.05, 0.15], 0.004);
    for (const z of [-0.13, 0.13])
      for (const y of [-0.072, -0.004]) bolt(p.steel, [s * 0.292, y, z], [s, 0, 0]);
    for (const g of glyphs("SECURITY", 0.036)) {
      p.black.face(
        g.map(([x, y]): V3 => [s * 0.2934, -0.056 + y, s * (0.102 - x)]),
        [s, 0, 0],
      );
    }
    // Safety stripe along the deck's flank.
    obox(p.yellow, [s * 0.299, 0.034, 0], [0.003, 0.009, 0.36], 0.002);
    for (let i = 0; i < 6; i++)
      obox(p.black, [s * 0.2995, 0.1, 0.205 + i * 0.022], [0.002, 0.02, 0.0045], 0.001);
    // Panel on top with its latches.
    obox(p.black, [s * 0.17, 0.1405, 0.005], [0.07, 0.0015, 0.125], 0.001);
    obox(p.shell, [s * 0.17, 0.1425, 0.005], [0.066, 0.002, 0.12], 0.0015);
    for (const z of [-0.095, 0.105]) bolt(p.steel, [s * 0.215, 0.1445, z], [0, 1, 0]);
    // Headlights: slim lamps in dark sockets on the nose.
    obox(p.black, [s * 0.135, 0.005, -0.414], [0.052, 0.022, 0.012], 0.008);
    obox(p.head, [s * 0.135, 0.009, -0.4265], [0.04, 0.0075, 0.002], 0.003);
    obox(p.head, [s * 0.135, -0.008, -0.4265], [0.026, 0.0022, 0.0015], 0.001);
    obox(p.tail, [s * 0.14, 0.002, 0.4185], [0.05, 0.007, 0.002], 0.003);
    torus(
      p.steel,
      [s * 0.07, -0.06, -0.418],
      0.014,
      0.0035,
      14,
      6,
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    );
  }
  // Front sensor window and grille.
  obox(p.black, [0, 0.006, -0.416], [0.07, 0.024, 0.007], 0.006);
  p.steel.pipe(
    [
      [-0.032, 0.006, -0.42],
      [-0.032, 0.006, -0.427],
    ],
    0.014,
    20,
  );
  p.black.pipe(
    [
      [-0.032, 0.006, -0.426],
      [-0.032, 0.006, -0.429],
    ],
    0.0095,
    20,
  );
  for (let i = 0; i < 4; i++)
    obox(p.steel, [0.028, -0.006 + i * 0.008, -0.4235], [0.03, 0.0018, 0.0015], 0.0008);
  // Hazard chevrons on the nose and a tail strip.
  for (let i = -3; i <= 3; i++)
    p.yellow.face(
      [
        [i * 0.04 - 0.012, -0.09, -0.403],
        [i * 0.04 + 0.006, -0.09, -0.403],
        [i * 0.04 + 0.02, -0.066, -0.411],
        [i * 0.04 + 0.002, -0.066, -0.411],
      ],
      [0, -0.3, -1],
    );
  obox(p.tail, [0, 0.082, 0.4215], [0.09, 0.0035, 0.0016], 0.0012);
  for (let i = 0; i < 5; i++)
    obox(p.black, [0, -0.085 + i * 0.016, 0.414], [0.1, 0.0035, 0.003], 0.0015);
  // The turntable and mast of the head.
  p.black.lathe(
    [
      [0.136, 0.13],
      [0.152, 0.128],
      [0.156, 0.115],
      [0.157, 0.001],
    ],
    40,
    [0, 0, 0],
    "y",
  );
  p.shell.lathe(
    [
      [0.155, 0.092],
      [0.17, 0.09],
      [0.19, 0.055],
      [0.215, 0.042],
      [0.262, 0.038],
      [0.268, 0.034],
    ],
    36,
    [0, 0, 0],
    "y",
  );
  p.steel.lathe(
    [
      [0.266, 0.033],
      [0.285, 0.033],
      [0.291, 0.026],
      [0.297, 0.001],
    ],
    28,
    [0, 0, 0],
    "y",
  );
  torus(p.black, [0, 0.222, 0], 0.0425, 0.0045, 28, 6);
  torus(p.emp, [0, 0.161, 0], 0.103, 0.004, 48, 6);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    bolt(p.steel, [Math.cos(a) * 0.116, 0.156, Math.sin(a) * 0.116], [0, 1, 0]);
  }
  p.black.pipe(
    [
      [0.03, 0.24, 0.022],
      [0.07, 0.215, 0.07],
      [0.08, 0.17, 0.12],
      [0.08, 0.14, 0.16],
    ],
    0.008,
    8,
  );
  // Whip antenna and a grab rail at the back.
  p.black.pipe(
    [
      [-0.22, 0.13, 0.35],
      [-0.22, 0.165, 0.352],
    ],
    0.012,
    12,
  );
  p.black.pipe(
    [
      [-0.22, 0.165, 0.352],
      [-0.235, 0.37, 0.39],
    ],
    0.0028,
    6,
  );
  p.steel.pipe(
    [
      [-0.11, 0.134, 0.37],
      [-0.1, 0.17, 0.378],
      [0.1, 0.17, 0.378],
      [0.11, 0.134, 0.37],
    ],
    0.007,
    8,
  );
  return p;
}

/** Spring strut from the origin one metre down, to be scaled to the suspension's length. */
function strut(): Mesher {
  const m = new Mesher();
  m.pipe(
    [
      [0, 0, 0],
      [0, -1, 0],
    ],
    0.01,
    10,
  );
  const coil: V3[] = [];
  for (let i = 0; i <= 96; i++) {
    const a = (i / 96) * Math.PI * 2 * 6;
    coil.push([Math.cos(a) * 0.028, -0.12 - (i / 96) * 0.76, Math.sin(a) * 0.028]);
  }
  m.pipe(coil, 0.0062, 5);
  return m;
}

/** A wheel around its axle (X), outer side towards +X. */
function wheel(): { tyre: Mesher; rim: Mesher } {
  const [tyre, rim] = [new Mesher(), new Mesher()];
  tyre.lathe(
    [
      [-0.03, 0.054],
      [-0.043, 0.063],
      [-0.044, 0.076],
      [-0.035, 0.086],
      [0.035, 0.086],
      [0.044, 0.076],
      [0.043, 0.063],
      [0.03, 0.054],
      [-0.03, 0.054],
    ],
    36,
    [0, 0, 0],
    "x",
  );
  // Tread blocks in a chevron.
  for (let i = 0; i < 22; i++) {
    for (const s of [-1, 1]) {
      const a = ((i + (s > 0 ? 0.5 : 0)) / 22) * Math.PI * 2;
      const [c, n] = [Math.cos(a), Math.sin(a)];
      const skew = 0.35 * s;
      const along: V3 = [Math.cos(skew), Math.sin(skew) * -n, Math.sin(skew) * c];
      const out: V3 = [0, c, n];
      const side: V3 = [
        along[1] * out[2] - along[2] * out[1],
        along[2] * out[0] - along[0] * out[2],
        along[0] * out[1] - along[1] * out[0],
      ];
      obox(tyre, [s * 0.021, c * 0.0865, n * 0.0865], [0.021, 0.0037, 0.006], 0, along, out, side);
    }
  }
  // Dished rim with a hub motor cap, and the axle stub inwards.
  rim.lathe(
    [
      [-0.026, 0.001],
      [-0.026, 0.055],
      [0.03, 0.058],
      [0.036, 0.055],
      [0.033, 0.048],
      [0.018, 0.043],
      [0.02, 0.022],
      [0.038, 0.019],
      [0.043, 0.012],
      [0.044, 0.001],
    ],
    32,
    [0, 0, 0],
    "x",
  );
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const [c, n] = [Math.cos(a), Math.sin(a)];
    obox(
      rim,
      [0.028, c * 0.033, n * 0.033],
      [0.005, 0.017, 0.006],
      0.003,
      [1, 0, 0],
      [0, c, n],
      [0, -n, c],
    );
  }
  rim.pipe(
    [
      [-0.026, 0, 0],
      [-0.075, 0, 0],
    ],
    0.012,
    10,
  );
  return { tyre, rim };
}

/** A point on a mudguard's arch: radius, across, step. */
const arch = (r: number, x: number, i: number): V3 => {
  const a = Math.PI * (0.14 + (0.72 * i) / 14);
  return [x, Math.sin(a) * r, -Math.cos(a) * r];
};

/** A mudguard that rides with its wheel, around the axle. */
function fender(): Mesher {
  const m = new Mesher();
  const [low, high, half] = [0.101, 0.114, 0.047];
  for (let i = 0; i < 14; i++) {
    const out: V3 = arch(1, 0, i + 0.5);
    for (const [r, s] of [
      [high, 1],
      [low, -1],
    ] as const)
      m.face(
        [arch(r, -half, i), arch(r, half, i), arch(r, half, i + 1), arch(r, -half, i + 1)],
        [0, out[1] * s, out[2] * s],
      );
    for (const s of [-1, 1])
      m.face(
        [
          arch(low, s * half, i),
          arch(high, s * half, i),
          arch(high, s * half, i + 1),
          arch(low, s * half, i + 1),
        ],
        [s, 0, 0],
      );
  }
  for (const i of [0, 14])
    m.face(
      [arch(low, -half, i), arch(low, half, i), arch(high, half, i), arch(high, -half, i)],
      [0, -1, 0],
    );
  return m;
}

/** Instance list 0..n. */
function count(n: number): Uint32Array<ArrayBuffer> {
  return Uint32Array.from({ length: n }, (_, i) => i);
}

export function createRovers(kit: Kit, sim: Sim): Part {
  const { engine, materials } = kit;
  const parts = body();
  const w = wheel();
  const make = (n: number) => {
    const data = new Float32Array(n * 16);
    return { data, transforms: engine.createTransforms(n) };
  };
  const bodies = make(ROVERS);
  const wheels = make(ROVERS * 4);
  const struts = make(ROVERS * 4);
  const guards = make(ROVERS * 4);
  const emps = make(ROVERS);
  const groups = [bodies, wheels, struts, guards, emps];
  const all = count(ROVERS);
  const four = count(ROVERS * 4);
  const add = (
    mesh: Mesher,
    material: MaterialId,
    group: (typeof groups)[number],
    instances: Uint32Array<ArrayBuffer>,
    castsShadow = true,
    crease = 40,
  ) =>
    engine.addBatch({
      mesh: engine.addMesh(mesh.build(crease)),
      material,
      transforms: group.transforms,
      instances,
      castsShadow,
    });
  const own = (baseColor: Rgb, roughness: number, metallic = 0): MaterialId =>
    engine.addMaterial({ baseColor, roughness, metallic });

  add(parts.shell, own([0.42, 0.43, 0.43], 0.5), bodies, all, true, 45);
  add(parts.black, materials.black, bodies, all);
  add(parts.steel, materials.steel, bodies, all, false);
  add(parts.yellow, own([0.75, 0.45, 0.02], 0.45), bodies, all, false);
  add(w.tyre, materials.rubber, wheels, four, true, 35);
  add(w.rim, own([0.3, 0.31, 0.33], 0.32, 0.9), wheels, four, false, 35);
  add(strut(), materials.steel, struts, four, false, 60);
  add(fender(), materials.black, guards, four, true, 35);
  add(parts.head, kit.glow([10, 10.5, 11]), bodies, all, false);
  add(parts.tail, kit.glow([3.5, 0.07, 0.03]), bodies, all, false);
  const emp = add(parts.emp, kit.glow([0.5, 3, 8]), emps, all, false);

  const root = new Float32Array(16);
  const spin = new Float32Array(ROVERS);
  const steer = new Float32Array(ROVERS);
  const heading = new Float32Array(ROVERS);
  const seen = new Uint8Array(ROVERS);

  return {
    update({ dt }: GameFrame): void {
      const { floats } = sim;
      let anyReady = false;
      for (let r = 0; r < ROVERS; r++) {
        const at = ROVERS_AT + r * ROVER_STRIDE;
        // A rover the sim has not placed yet has no rotation.
        const present =
          floats[at + Rover.rot] !== 0 ||
          floats[at + Rover.rot + 1] !== 0 ||
          floats[at + Rover.rot + 2] !== 0 ||
          floats[at + Rover.rot + 3] !== 0;
        if (!present) {
          zero(bodies.data, r * 16);
          zero(emps.data, r * 16);
          for (let i = 0; i < 4; i++) {
            zero(wheels.data, (r * 4 + i) * 16);
            zero(struts.data, (r * 4 + i) * 16);
            zero(guards.data, (r * 4 + i) * 16);
          }
          seen[r] = 0;
          continue;
        }
        pose(root, floats, at + Rover.rot, at + Rover.pos);
        bodies.data.set(root, r * 16);
        const gun = GUNS_AT + (TURRETS + r) * GUN_STRIDE;
        const mine = floats[gun + Gun.operator] === sim.seat + 1;

        // Forward speed and turn rate drive the wheels.
        const fx = -root[8]!;
        const fz = -root[10]!;
        const forward = floats[at + Rover.vel]! * fx + floats[at + Rover.vel + 2]! * fz;
        const yaw = Math.atan2(-fx, -fz);
        let turn = seen[r] ? yaw - heading[r]! : 0;
        turn = Math.atan2(Math.sin(turn), Math.cos(turn));
        heading[r] = yaw;
        seen[r] = 1;
        if (dt > 0) {
          const rate = turn / dt;
          let want = Math.abs(forward) > 0.3 ? Math.atan((rate * AXLE * 2) / forward) : rate * 0.3;
          want = Math.max(-0.5, Math.min(0.5, want));
          steer[r] = steer[r]! + (want - steer[r]!) * Math.min(1, dt * 10);
        }
        spin[r] = (spin[r]! - (forward / WHEEL) * dt) % (Math.PI * 2);
        for (let i = 0; i < 4; i++) {
          const front = i < 2;
          const left = i % 2 === 0;
          const reported = floats[at + Rover.wheels + i]!;
          const length = reported > 0 ? reported : REST;
          const z = front ? -AXLE : AXLE;
          // Left wheels are turned round so that the hub faces out.
          attach(
            wheels.data,
            (r * 4 + i) * 16,
            root,
            0,
            left ? -TRACK : TRACK,
            -length,
            z,
            (front ? steer[r]! : 0) + (left ? Math.PI : 0),
            left ? -spin[r]! : spin[r]!,
          );
          const steered = front ? steer[r]! : 0;
          attach(
            guards.data,
            (r * 4 + i) * 16,
            root,
            0,
            left ? -TRACK : TRACK,
            -length,
            z,
            steered,
          );
          // From the underside of the deck to the axle.
          attach(
            struts.data,
            (r * 4 + i) * 16,
            root,
            0,
            (left ? -1 : 1) * (TRACK - 0.072),
            0.04,
            z,
            0,
            0,
            0,
            1,
            length + 0.04,
            1,
          );
        }

        if (floats[gun + Gun.emp]! >= 1) {
          emps.data.set(root, r * 16);
          anyReady = true;
        } else zero(emps.data, r * 16);

        // One headlight spot for both lamps, dipped a little.
        const dx = fx - root[4]! * 0.12;
        const dy = -root[9]! - root[5]! * 0.12;
        const dz = fz - root[6]! * 0.12;
        const k = 1 / Math.hypot(dx, dy, dz);
        kit.spot(
          root[12]! + fx * 0.47,
          root[13]! - root[9]! * 0.47,
          root[14]! + fz * 0.47,
          dx * k,
          dy * k,
          dz * k,
          9,
          10,
          10.4,
          11,
          0.82,
          0.95,
          mine ? 1 : 0,
        );
      }
      emp.visible = anyReady;
      for (const g of groups) g.transforms.write(g.data);
    },
  };
}
