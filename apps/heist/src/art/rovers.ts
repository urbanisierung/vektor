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

// Origin in the middle of the chassis (the sim's position), front towards -Z. 0.9 long, 0.55 wide.

const WHEEL = 0.13;
const TRACK = 0.224;
const AXLE = 0.3;
/** Used while the sim reports no suspension. */
const REST = 0.1;
const DOME: V3 = [0, 0.262, -0.19];
const COIL: V3 = [0, 0.232, 0.2];

interface Body {
  paint: Mesher;
  black: Mesher;
  steel: Mesher;
  copper: Mesher;
  head: Mesher;
  tail: Mesher;
  amber: Mesher;
  emp: Mesher;
}

function bolt(m: Mesher, at: V3, axis: V3, r = 0.006): void {
  m.pipe([at, [at[0] + axis[0] * 0.005, at[1] + axis[1] * 0.005, at[2] + axis[2] * 0.005]], r, 6);
}

function body(): Body {
  const p: Body = {
    paint: new Mesher(),
    black: new Mesher(),
    steel: new Mesher(),
    copper: new Mesher(),
    head: new Mesher(),
    tail: new Mesher(),
    amber: new Mesher(),
    emp: new Mesher(),
  };
  // Chassis tub between the wheels, and the dark gap under the deck.
  loft(
    p.black,
    [
      [-0.43, 0.12, -0.025, 0.07],
      [-0.39, 0.158, -0.06, 0.08],
      [0.39, 0.158, -0.06, 0.08],
      [0.43, 0.12, -0.025, 0.07],
    ],
    6,
    20,
  );
  obox(p.black, [0, 0.095, 0], [0.165, 0.02, 0.4], 0.006);
  // Hull panels, each on its own with a seam to the next: nose, middle, rear deck.
  loft(
    p.paint,
    [
      [-0.425, 0.14, 0.085, 0.12],
      [-0.39, 0.17, 0.082, 0.155],
      [-0.305, 0.178, 0.08, 0.19],
      [-0.135, 0.178, 0.08, 0.202],
    ],
    6,
    28,
  );
  loft(
    p.paint,
    [
      [-0.127, 0.178, 0.08, 0.205],
      [0.095, 0.178, 0.08, 0.205],
    ],
    6,
    28,
  );
  loft(
    p.paint,
    [
      [0.103, 0.178, 0.08, 0.205],
      [0.36, 0.178, 0.08, 0.2],
      [0.41, 0.168, 0.085, 0.18],
      [0.425, 0.15, 0.09, 0.165],
    ],
    6,
    28,
  );
  // Side plates with bolts, a recessed hatch and vents.
  for (const s of [-1, 1]) {
    obox(p.paint, [s * 0.171, 0.018, 0], [0.01, 0.05, 0.135], 0.004);
    for (const z of [-0.12, 0, 0.12])
      for (const y of [-0.022, 0.056]) bolt(p.steel, [s * 0.18, y, z], [s, 0, 0]);
    for (let i = 0; i < 7; i++)
      obox(p.black, [s * 0.1775, 0.143, 0.17 + i * 0.022], [0.0025, 0.028, 0.0055], 0.0015);
    obox(p.black, [s * 0.1775, 0.14, -0.03], [0.0012, 0.035, 0.072], 0.0006);
    obox(p.paint, [s * 0.1795, 0.14, -0.03], [0.0015, 0.03, 0.067], 0.001);
    obox(p.black, [s * 0.182, 0.14, 0.02], [0.0015, 0.008, 0.012], 0.001);
    // Fenders: an arch over each wheel with a black lip.
    for (const z of [-AXLE, AXLE]) {
      const rows = (r: number, x0: number, x1: number): V3[][] =>
        [x0, x1].map((x) =>
          Array.from({ length: 13 }, (_, i): V3 => {
            const a = Math.PI * (0.1 + (0.8 * i) / 12);
            return [s * x, -0.095 + Math.sin(a) * r, z - Math.cos(a) * r * 1.02];
          }),
        );
      const fender = (m: Mesher, inner: number, outer: number, x0: number, x1: number) => {
        const top = rows(outer, x0, x1);
        const low = rows(inner, x0, x1);
        for (let i = 0; i < 12; i++) {
          const [a, b, c, d] = [top[0]![i]!, top[0]![i + 1]!, top[1]![i + 1]!, top[1]![i]!];
          const [e, f, g, h] = [low[0]![i]!, low[0]![i + 1]!, low[1]![i + 1]!, low[1]![i]!];
          const up: V3 = [0, (a[1] + b[1]) / 2 + 0.095, (a[2] + b[2]) / 2 - z];
          m.face([a, b, c, d], up);
          m.face([e, f, g, h], [0, -up[1], -up[2]]);
          m.face([d, c, g, h], [s, 0, 0]);
          m.face([a, b, f, e], [-s, 0, 0]);
        }
        for (const i of [0, 12]) {
          m.face([top[0]![i]!, top[1]![i]!, low[1]![i]!, low[0]![i]!], [0, -1, 0]);
        }
      };
      fender(p.paint, 0.154, 0.166, 0.168, 0.262);
      fender(p.black, 0.149, 0.171, 0.262, 0.277);
      // Strut and arm down to the hub.
      p.steel.pipe(
        [
          [s * 0.15, 0.06, z + 0.04],
          [s * 0.168, -0.085, z],
        ],
        0.011,
        8,
      );
      for (let i = 0; i < 5; i++) {
        const t = 0.18 + i * 0.14;
        torus(
          p.black,
          [s * (0.15 + 0.018 * t), 0.06 - 0.145 * t, z + 0.04 * (1 - t)],
          0.015,
          0.0035,
          12,
          4,
        );
      }
      p.black.pipe(
        [
          [s * 0.13, -0.045, z - 0.06],
          [s * 0.17, -0.095, z],
          [s * 0.13, -0.045, z + 0.06],
        ],
        0.009,
        8,
      );
    }
  }
  // Bumpers on stubs, front with a grille and tow eyes.
  for (const s of [-1, 1]) {
    p.steel.pipe(
      [
        [-0.2, 0.0, s * 0.44],
        [-0.17, 0.0, s * 0.457],
        [0.17, 0.0, s * 0.457],
        [0.2, 0.0, s * 0.44],
      ],
      0.018,
      12,
    );
    for (const x of [-0.11, 0.11]) {
      obox(p.black, [x, 0.0, s * 0.438], [0.018, 0.02, 0.02], 0.004);
      torus(p.steel, [x * 0.55, -0.03, s * 0.442], 0.014, 0.004, 12, 6);
    }
  }
  for (let i = 0; i < 6; i++)
    obox(p.black, [0, 0.028 + i * 0.0095, -0.432], [0.065, 0.0028, 0.005], 0.001);
  // Push bar with hazard stripes, hood vents and lettering on the flanks.
  for (const s of [-1, 1]) {
    p.black.pipe(
      [
        [s * 0.075, 0.0, -0.455],
        [s * 0.062, 0.075, -0.452],
        [s * 0.045, 0.082, -0.43],
      ],
      0.01,
      8,
    );
    for (let i = 0; i < 3; i++)
      obox(
        p.black,
        [s * 0.065, 0.196 - i * 0.006, -0.27 + i * 0.033],
        [0.05, 0.0035, 0.007],
        0.002,
      );
    obox(p.paint, [s * 0.182, 0.015, 0], [0.0018, 0.026, 0.115], 0.001);
    // Text reads from outside: it runs towards the front on the left, to the back on the right.
    for (const g of glyphs("SECURITY", 0.036)) {
      p.black.face(
        g.map(([x, y]): V3 => [s * 0.1842, -0.003 + y, s * (0.102 - x)]),
        [s, 0, 0],
      );
    }
  }
  p.black.pipe(
    [
      [-0.062, 0.075, -0.452],
      [0.062, 0.075, -0.452],
    ],
    0.009,
    8,
  );
  for (let i = 0; i < 6; i++) {
    const x = -0.14 + i * 0.056;
    p.black.face(
      [
        [x, -0.016, -0.4755],
        [x + 0.022, -0.016, -0.4755],
        [x + 0.042, 0.016, -0.4755],
        [x + 0.02, 0.016, -0.4755],
      ],
      [0, 0, -1],
    );
  }
  // Headlights in bezels; tail lamps.
  for (const s of [-1, 1]) {
    obox(p.black, [s * 0.108, 0.113, -0.418], [0.043, 0.026, 0.014], 0.008);
    obox(p.head, [s * 0.108, 0.113, -0.4335], [0.033, 0.016, 0.002], 0.006);
    for (const y of [0.108, 0.118])
      obox(p.black, [s * 0.108, y, -0.4362], [0.036, 0.0012, 0.0012], 0);
    obox(p.black, [s * 0.115, 0.13, 0.423], [0.036, 0.017, 0.006], 0.004);
    obox(p.tail, [s * 0.115, 0.13, 0.4295], [0.029, 0.01, 0.0015], 0.003);
  }
  // Number plate, exhaust slots and a charging socket at the back.
  obox(p.black, [0, 0.128, 0.427], [0.055, 0.02, 0.003], 0.002);
  for (let i = 0; i < 3; i++)
    obox(p.steel, [-0.03 + i * 0.03, 0.128, 0.4305], [0.009, 0.011, 0.001], 0);
  // Light bar on posts over the middle.
  for (const s of [-1, 1]) {
    p.black.pipe(
      [
        [s * 0.12, 0.2, -0.015],
        [s * 0.12, 0.248, -0.015],
      ],
      0.009,
      8,
    );
  }
  obox(p.black, [0, 0.253, -0.015], [0.158, 0.008, 0.032], 0.005);
  obox(p.black, [0, 0.273, -0.015], [0.018, 0.012, 0.024], 0.004);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = s * (0.04 + i * 0.043);
      // The amber mesh is one half; the other half is it mirrored, see the update.
      // Unlit plastic, and a slightly larger half that glows over it, mirrored for the other side.
      obox(p.copper, [x, 0.272, -0.015], [0.0172, 0.009, 0.0212], 0.006);
      if (s === 1) obox(p.amber, [x, 0.272, -0.015], [0.018, 0.0096, 0.022], 0.006);
      obox(p.black, [x, 0.265, -0.015], [0.0205, 0.004, 0.025], 0.001);
      obox(p.black, [x + s * 0.0215, 0.273, -0.015], [0.0025, 0.011, 0.026], 0.001);
    }
  }
  // Dome seat.
  p.black.lathe(
    [
      [-0.07, 0.09],
      [-0.052, 0.085],
      [-0.048, 0.07],
    ],
    28,
    DOME,
    "y",
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    bolt(p.steel, [Math.cos(a) * 0.079, DOME[1] - 0.052, DOME[2] + Math.sin(a) * 0.079], [0, 1, 0]);
  }
  // EMP: a coil on a ceramic core with a capacitor ring around it.
  p.black.lathe(
    [
      [-0.035, 0.092],
      [-0.012, 0.086],
      [-0.008, 0.04],
      [0.085, 0.022],
      [0.092, 0.02],
      [0.095, 0.001],
    ],
    24,
    COIL,
    "y",
  );
  for (let i = 0; i < 5; i++)
    torus(p.copper, [0, COIL[1] + 0.004 + i * 0.0145, COIL[2]], 0.052 - i * 0.004, 0.0062, 28, 6);
  torus(p.steel, [0, COIL[1] + 0.098, COIL[2]], 0.028, 0.01, 24, 8);
  torus(p.emp, [0, COIL[1] - 0.009, COIL[2]], 0.068, 0.0045, 32, 6);
  torus(p.emp, [0, COIL[1] + 0.098, COIL[2]], 0.028, 0.0112, 24, 4, [0, 0, 1], [1, 0, 0]);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.78;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    p.steel.pipe(
      [
        [c * 0.075, COIL[1] - 0.02, COIL[2] + s * 0.075],
        [c * 0.064, COIL[1] + 0.085, COIL[2] + s * 0.064],
        [c * 0.035, COIL[1] + 0.1, COIL[2] + s * 0.035],
      ],
      0.005,
      8,
    );
  }
  p.black.pipe(
    [
      [0.05, 0.21, 0.27],
      [0.11, 0.222, 0.31],
      [0.11, 0.2, 0.36],
    ],
    0.008,
    8,
  );
  // Whip antenna and a handle.
  p.black.pipe(
    [
      [-0.13, 0.2, 0.37],
      [-0.13, 0.23, 0.372],
    ],
    0.012,
    10,
  );
  p.black.pipe(
    [
      [-0.13, 0.23, 0.372],
      [-0.14, 0.37, 0.39],
    ],
    0.003,
    6,
  );
  p.steel.pipe(
    [
      [-0.07, 0.198, 0.37],
      [-0.06, 0.232, 0.375],
      [0.06, 0.232, 0.375],
      [0.07, 0.198, 0.37],
    ],
    0.007,
    8,
  );
  for (const x of [-0.145, 0.145])
    for (const z of [-0.29, -0.155, -0.1, 0.07, 0.13, 0.34])
      bolt(p.steel, [x, 0.201, z], [0, 1, 0]);
  return p;
}

/** A wheel around its axle (X), outer side towards +X. */
function wheel(): { tyre: Mesher; rim: Mesher } {
  const [tyre, rim] = [new Mesher(), new Mesher()];
  tyre.lathe(
    [
      [-0.036, 0.075],
      [-0.049, 0.09],
      [-0.048, 0.112],
      [-0.038, 0.121],
      [0.038, 0.121],
      [0.048, 0.112],
      [0.049, 0.09],
      [0.036, 0.075],
      [-0.036, 0.075],
    ],
    36,
    [0, 0, 0],
    "x",
  );
  // Tread blocks in a chevron.
  for (let i = 0; i < 24; i++) {
    for (const s of [-1, 1]) {
      const a = ((i + (s > 0 ? 0.5 : 0)) / 24) * Math.PI * 2;
      const [c, n] = [Math.cos(a), Math.sin(a)];
      const skew = 0.35 * s;
      const along: V3 = [Math.cos(skew), Math.sin(skew) * -n, Math.sin(skew) * c];
      const out: V3 = [0, c, n];
      const side: V3 = [
        along[1] * out[2] - along[2] * out[1],
        along[2] * out[0] - along[0] * out[2],
        along[0] * out[1] - along[1] * out[0],
      ];
      obox(tyre, [s * 0.023, c * 0.1235, n * 0.1235], [0.023, 0.0065, 0.0085], 0, along, out, side);
    }
  }
  rim.lathe(
    [
      [-0.028, 0.001],
      [-0.028, 0.076],
      [0.028, 0.079],
      [0.036, 0.076],
      [0.034, 0.066],
      [0.012, 0.06],
      [0.012, 0.001],
    ],
    28,
    [0, 0, 0],
    "x",
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const [c, n] = [Math.cos(a), Math.sin(a)];
    obox(
      rim,
      [0.022, c * 0.042, n * 0.042],
      [0.008, 0.028, 0.01],
      0.004,
      [1, 0, 0],
      [0, c, n],
      [0, -n, c],
    );
    bolt(rim, [0.033, Math.cos(a + 0.5) * 0.026, Math.sin(a + 0.5) * 0.026], [1, 0, 0], 0.005);
  }
  rim.lathe(
    [
      [0.012, 0.018],
      [0.036, 0.017],
      [0.042, 0.011],
      [0.043, 0.001],
    ],
    16,
    [0, 0, 0],
    "x",
  );
  return { tyre, rim };
}

/** Instance list 0..n. */
function count(n: number): Uint32Array<ArrayBuffer> {
  return Uint32Array.from({ length: n }, (_, i) => i);
}

/** The turning camera: a housing with a dome of dark glass in front. Centre at the origin. */
function dome(): { housing: Mesher; lens: Mesher } {
  const [housing, lens] = [new Mesher(), new Mesher()];
  housing.lathe(
    [
      [-0.048, 0.068],
      [-0.012, 0.068],
      [-0.012, 0.061],
    ],
    32,
    [0, 0, 0],
    "y",
  );
  torus(housing, [0, -0.013, 0], 0.065, 0.005, 32, 6);
  const cap: [number, number][] = [];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2);
    cap.push([-0.012 + Math.sin(a) * 0.066, Math.cos(a) * 0.063 + 0.0005]);
  }
  lens.lathe(cap, 32, [0, 0, 0], "y");
  // Meridian strap, camera eye and its hood.
  torus(housing, [0, -0.012, 0], 0.0655, 0.004, 16, 4, [0, 0, 1], [0, 1, 0], [-1, 0, 0], 0.5, 2.6);
  housing.pipe(
    [
      [0, 0.016, -0.045],
      [0, 0.018, -0.072],
    ],
    0.024,
    20,
  );
  torus(housing, [0, 0.018, -0.072], 0.022, 0.0045, 20, 6, [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  lens.pipe(
    [
      [0, 0.018, -0.07],
      [0, 0.0181, -0.0745],
    ],
    0.0165,
    20,
  );
  obox(housing, [0, 0.046, -0.06], [0.024, 0.0035, 0.02], 0.002);
  return { housing, lens };
}

export function createRovers(kit: Kit, sim: Sim): Part {
  const { engine, materials } = kit;
  const parts = body();
  const w = wheel();
  const d = dome();
  const make = (n: number) => {
    const data = new Float32Array(n * 16);
    return { data, transforms: engine.createTransforms(n) };
  };
  const bodies = make(ROVERS);
  const wheels = make(ROVERS * 4);
  const domes = make(ROVERS);
  const bars = make(ROVERS * 2);
  const emps = make(ROVERS);
  const groups = [bodies, wheels, domes, bars, emps];
  const all = count(ROVERS);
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

  add(parts.paint, materials.yellowPaint, bodies, all, true, 45);
  add(parts.black, materials.black, bodies, all);
  add(parts.steel, materials.steel, bodies, all);
  add(parts.copper, own([0.85, 0.36, 0.13], 0.32, 0.85), bodies, all, false);
  add(w.tyre, materials.rubber, wheels, count(ROVERS * 4), true, 35);
  add(w.rim, own([0.32, 0.33, 0.35], 0.34, 0.9), wheels, count(ROVERS * 4), false, 35);
  add(d.housing, materials.black, domes, all);
  add(d.lens, materials.lens, domes, all, false, 50);
  add(parts.head, kit.glow([11, 11.5, 12]), bodies, all, false);
  add(parts.tail, kit.glow([4, 0.08, 0.03]), bodies, all, false);
  const amber = add(
    parts.amber,
    kit.glow([7, 2.4, 0.05], [0.12, 0.05, 0.002]),
    bars,
    count(ROVERS * 2),
    false,
  );
  const emp = add(parts.emp, kit.glow([0.6, 4, 11]), emps, all, false);

  const root = new Float32Array(16);
  const spin = new Float32Array(ROVERS);
  const steer = new Float32Array(ROVERS);
  const heading = new Float32Array(ROVERS);
  const turned = new Float32Array(ROVERS);
  const seen = new Uint8Array(ROVERS);

  return {
    update({ dt, time }: GameFrame): void {
      const { floats } = sim;
      let anyReady = false;
      let anyLit = false;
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
          zero(domes.data, r * 16);
          zero(emps.data, r * 16);
          for (let i = 0; i < 4; i++) zero(wheels.data, (r * 4 + i) * 16);
          for (let i = 0; i < 2; i++) zero(bars.data, (r * 2 + i) * 16);
          seen[r] = 0;
          continue;
        }
        pose(root, floats, at + Rover.rot, at + Rover.pos);
        bodies.data.set(root, r * 16);
        const gun = GUNS_AT + (TURRETS + r) * GUN_STRIDE;
        const operated = floats[gun + Gun.operator]! > 0;
        const ready = floats[gun + Gun.emp]! >= 1;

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
          want = Math.max(-0.55, Math.min(0.55, want));
          steer[r] = steer[r]! + (want - steer[r]!) * Math.min(1, dt * 10);
        }
        spin[r] = (spin[r]! - (forward / WHEEL) * dt) % (Math.PI * 2);
        for (let i = 0; i < 4; i++) {
          const front = i < 2;
          const left = i % 2 === 0;
          const length = floats[at + Rover.wheels + i]! || REST;
          // Left wheels are turned round so that the hub faces out.
          attach(
            wheels.data,
            (r * 4 + i) * 16,
            root,
            0,
            left ? -TRACK : TRACK,
            -length,
            front ? -AXLE : AXLE,
            (front ? steer[r]! : 0) + (left ? Math.PI : 0),
            left ? -spin[r]! : spin[r]!,
          );
        }

        turned[r] = turned[r]! + dt * (operated ? 1.9 : 0.4);
        attach(domes.data, r * 16, root, 0, DOME[0], DOME[1], DOME[2], turned[r]! + r * 2.4);

        // The bar's halves take turns while somebody drives.
        const phase = Math.floor(time * 3.2) & 1;
        for (let i = 0; i < 2; i++) {
          const o = (r * 2 + i) * 16;
          const lit = operated && phase === i;
          anyLit ||= lit;
          // The second half is the first turned half round: it is symmetric front to back.
          if (lit) attach(bars.data, o, root, 0, 0, 0, i ? -0.03 : 0, i * Math.PI);
          else zero(bars.data, o);
          if (lit) {
            const side = i ? -0.09 : 0.09;
            kit.point(
              root[12]! + root[0]! * side + root[4]! * 0.33,
              root[13]! + root[1]! * side + root[5]! * 0.33,
              root[14]! + root[2]! * side + root[6]! * 0.33,
              3,
              1.1,
              0.4,
              0.01,
            );
          }
        }

        if (ready) {
          emps.data.set(root, r * 16);
          anyReady = true;
          kit.point(
            root[12]! + root[4]! * 0.42 + root[8]! * 0.2,
            root[13]! + root[5]! * 0.42 + root[9]! * 0.2,
            root[14]! + root[6]! * 0.42 + root[10]! * 0.2,
            1.6,
            0.04,
            0.3,
            0.8,
          );
        } else zero(emps.data, r * 16);

        // One headlight spot for both lamps, dipped a little.
        const dx = fx - root[4]! * 0.12;
        const dy = -root[9]! - root[5]! * 0.12;
        const dz = fz - root[6]! * 0.12;
        const k = 1 / Math.hypot(dx, dy, dz);
        kit.spot(
          root[12]! + fx * 0.48 + root[4]! * 0.12,
          root[13]! - root[9]! * 0.48 + root[5]! * 0.12,
          root[14]! + fz * 0.48 + root[6]! * 0.12,
          dx * k,
          dy * k,
          dz * k,
          9,
          11,
          11,
          12,
          0.82,
          0.95,
        );
      }
      amber.visible = anyLit;
      emp.visible = anyReady;
      for (const g of groups) g.transforms.write(g.data);
    },
  };
}
