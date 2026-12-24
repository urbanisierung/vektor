/** The Foyer: limestone, oak, a wall of glass, and a wave of copper that notices who walks under it. */
import { type Engine, LightKind, type Transforms } from "@vektor/engine";
import { Mesher, type V3 } from "@vektor/shell";
import { ceiling, floor, linings, strip, walls } from "../build/shell";
import { DESK } from "../build/things";
import type { Kit } from "../look/kit";
import { onWall, roomOf, WINDOWS } from "../plan";
import { benchesOf, blockBench, lettering } from "./parts";

/** The wave: spheres across and along, the space they hang over, and the ceiling their wires come from. */
const WAVE = {
  nx: 25,
  nz: 17,
  x0: -7.2,
  x1: 7.2,
  z0: 2.4,
  z1: 11.8,
  top: 6.5,
  radius: 0.062,
} as const;

export interface Wave {
  /** From now on it is in high spirits. */
  celebrate(): void;
  update(dt: number, x: number, z: number): void;
}

export function buildFoyer(kit: Kit): Wave {
  const r = kit.room("foyer");
  const { m } = r;
  const { min, max } = roomOf("foyer");
  floor(r, "foyer", m.limestone, [{ rect: [-2.4, 11.2, 2.4, 14.2], material: m.mat }]);
  walls(r, "foyer", m.stone);
  strip(r, "foyer", m.darkSteel, 0, 0.07, 0.004, 0.001, 0.02);
  linings(r, "foyer", m.darkSteel, { casing: 0, out: 0.02, thick: 0.03 });
  ceiling(r, "foyer", m.white, 7.2);
  for (let x = min[0] + 0.15; x < max[0]; x += 0.3)
    r.slab(m.oak, [x - 0.022, WAVE.top, min[2]], [x + 0.022, WAVE.top + 0.3, max[2]], 0.003);
  for (const z of [3.5, 7.6, 11.7])
    r.slab(m.darkSteel, [min[0], WAVE.top + 0.3, z - 0.03], [max[0], WAVE.top + 0.38, z + 0.03]);

  // The front: slender steel, one door in the middle.
  const [u0, y0, u1, y1] = WINDOWS[0]!.rect;
  const bar = (
    a: number,
    b: number,
    c: number,
    d: number,
    deep: number,
    material = m.darkSteel,
  ): void => {
    const p = onWall("foyer", "s", a, b, -0.12 + deep);
    const q = onWall("foyer", "s", c, d, -0.12 - deep);
    r.slab(
      material,
      [Math.min(p[0], q[0]), b, p[2] < q[2] ? p[2] : q[2]],
      [Math.max(p[0], q[0]), d, Math.max(p[2], q[2])],
      0.003,
    );
  };
  const n = 8;
  for (let i = 0; i <= n; i++) {
    const u = u0 + ((u1 - u0) * i) / n;
    bar(u - 0.03, y0, u + 0.03, y1, 0.13);
  }
  for (const y of [y0 + 0.03, 2.75, y1 - 0.03]) bar(u0, y - 0.03, u1, y + 0.03, 0.07);
  bar(u0, y0, u1, y1, 0.008, m.glass);
  for (const s of [-1, 1]) bar(s * 0.1 - 0.012, 0.85, s * 0.1 + 0.012, 1.9, 0.16, m.brass);

  // The name, on the wall above the way in.
  lettering(r, m.brass, "AFTER HOURS", onWall("foyer", "n", 0, 5.55, 0.03), 0, 0.42, 0.04);
  lettering(
    r,
    m.darkSteel,
    "THE MUSEUM IS YOURS",
    onWall("foyer", "n", 0, 5.08, 0.012),
    0,
    0.105,
    0.012,
  );
  for (const x of [-2.6, 0, 2.6])
    r.spot([x, 6.42, 2.3], [x, 5.4, 0.25], { strength: 0.9, outer: 0.7, range: 6, shadow: false });

  desk(kit);
  for (const b of benchesOf("foyer")) blockBench(r, b, m.oak, m.darkSteel);
  // Down lamps between the slats.
  for (const x of [-6, 6])
    for (const z of [2.4, 7.6, 12.6])
      r.spot([x, 6.62, z], [x, 0, z], {
        strength: 2.2,
        outer: 0.62,
        range: 9,
        shadow: false,
        tint: [1, 0.84, 0.64],
      });
  return wave(kit);
}

function desk(kit: Kit): void {
  const r = kit.room("foyer");
  const { m } = r;
  const { x0, z0, x1, z1, height: h } = DESK;
  // A block of oak ribs under a slab of marble, a lower shelf on the working side.
  r.slab(m.black, [x0 + 0.06, 0, z0 + 0.06], [x1 - 0.05, 0.08, z1 - 0.06]);
  r.slab(m.walnut, [x0 + 0.05, 0.08, z0 + 0.05], [x1 - 0.25, h - 0.05, z1 - 0.05]);
  for (let z = z0 + 0.05; z < z1 - 0.02; z += 0.075)
    r.flat(m.oak).box([x0 + 0.035, h / 2 + 0.02, z + 0.02], [0.02, h / 2 - 0.07, 0.022], 0.008);
  for (let x = x0 + 0.08; x < x1 - 0.25; x += 0.075)
    for (const z of [z0 + 0.035, z1 - 0.035])
      r.flat(m.oak).box([x, h / 2 + 0.02, z], [0.022, h / 2 - 0.07, 0.02], 0.008);
  r.slab(m.marbleFloor, [x0 - 0.02, h - 0.05, z0], [x0 + 0.42, h, z1], 0.006);
  r.slab(m.oak, [x0 + 0.4, 0.72, z0 + 0.05], [x1, 0.75, z1 - 0.05], 0.004);
  // A vase, leaflets, a bell, a reading lamp, a monitor.
  r.round(m.paintWhite).lathe(
    [
      [0.3, 0.032],
      [0.302, 0.045],
      [0.27, 0.034],
      [0.2, 0.06],
      [0.11, 0.092],
      [0.04, 0.075],
      [0, 0.05],
      [0, 0],
    ],
    28,
    [x0 + 0.2, h, z0 + 0.5],
    "y",
  );
  branches(kit, [x0 + 0.2, h + 0.26, z0 + 0.5]);
  for (let i = 0; i < 3; i++)
    for (let k = 0; k < 3; k++)
      r.flat(k === 1 ? m.paper : i === 1 ? m.paintRed : m.paintWhite).box(
        [x0 + 0.2, h + 0.008 + k * 0.006, z0 + 1.2 + i * 0.18],
        [0.105, 0.003, 0.05],
        0.0005,
        0.03 * (k - 1) + 0.02 * i,
      );
  r.round(m.brass).lathe(
    [
      [0.062, 0],
      [0.066, 0.006],
      [0.058, 0.009],
      [0.052, 0.025],
      [0.03, 0.045],
      [0.012, 0.05],
      [0.01, 0.056],
      [0, 0.056],
    ],
    28,
    [x0 + 0.17, h, 7.1],
    "y",
  );
  r.flat(m.rubber).box([x1 - 0.3, 1.0, 6.1], [0.012, 0.17, 0.28], 0.004);
  r.flat(m.rubber).box([x1 - 0.32, 0.8, 6.1], [0.015, 0.06, 0.03]);
  r.flat(r.glow([0.35, 0.42, 0.5]), false).box([x1 - 0.287, 1.0, 6.1], [0.001, 0.155, 0.265]);
  // Three bells of copper over the desk.
  for (const z of [5.2, 6.4, 7.6]) {
    const p: V3 = [x0 + 0.25, 2.35, z];
    r.round(m.copper).lathe(
      [
        [0.24, 0],
        [0.24, 0.028],
        [0.2, 0.034],
        [0.13, 0.07],
        [0.05, 0.13],
        [0, 0.15],
        [0.002, 0.146],
        [0.05, 0.125],
        [0.13, 0.064],
        [0.19, 0.03],
        [0.2, 0],
      ],
      36,
      p,
      "y",
    );
    r.round(m.rubber).pipe(
      [
        [p[0], p[1] + 0.23, z],
        [p[0], 6.6, z],
      ],
      0.004,
      6,
    );
    r.round(r.glow([14, 9.8, 5.6]), false).lathe(
      [
        [0.1, 0],
        [0.095, 0.02],
        [0.07, 0.036],
        [0.045, 0.03],
        [0.03, 0],
      ],
      16,
      p,
      "y",
    );
    kit.lamp(
      {
        kind: LightKind.spot,
        position: [p[0], p[1] + 0.05, z],
        direction: [0, -1, 0],
        color: [9, 6.4, 3.8],
        range: 4,
        outer: 1.05,
        inner: 0.5,
      },
      r.room,
      "always",
    );
  }
}

/** Bare branches with a few buds, as if somebody still came to change them. */
function branches(kit: Kit, at: V3): void {
  const r = kit.room("foyer");
  const { m } = r;
  let seed = 7;
  const rnd = (): number => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  const grow = (p: V3, d: V3, length: number, w: number, depth: number): void => {
    const path: V3[] = [p];
    let [q, v] = [p, d];
    for (let i = 0; i < 4; i++) {
      v = [v[0] + (rnd() - 0.5) * 0.35, v[1] + 0.05, v[2] + (rnd() - 0.5) * 0.35];
      const l = Math.hypot(...v);
      q = [q[0] + (v[0] / l) * length, q[1] + (v[1] / l) * length, q[2] + (v[2] / l) * length];
      path.push(q);
      if (depth > 0 && i > 0)
        grow(
          q,
          [v[0] + (rnd() - 0.5) * 1.6, v[1], v[2] + (rnd() - 0.5) * 1.6],
          length * 0.6,
          w * 0.6,
          depth - 1,
        );
      if (depth < 2) {
        const s = 0.008 + rnd() * 0.008;
        r.round(m.paintWhite).lathe(
          [
            [s * 2, 0],
            [s * 1.2, s * 0.9],
            [0, 0],
          ],
          6,
          q,
          "y",
        );
      }
    }
    r.round(m.bark).pipe(path, w, 5);
  };
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * 6.28 + 0.4;
    grow(at, [Math.cos(a) * 0.35, 1, Math.sin(a) * 0.35], 0.13, 0.0045, 2);
  }
}

/** Height of the wave at a place and time, without the visitor. */
export const swell = (x: number, z: number, t: number): number =>
  4.55 +
  0.42 * Math.sin(x * 0.62 + t * 0.55) * Math.cos(z * 0.42 - t * 0.31) +
  0.24 * Math.sin(z * 0.8 + x * 0.25 + t * 0.8);

function wave(kit: Kit): Wave {
  const { engine } = kit;
  const r = kit.room("foyer");
  const { nx, nz, x0, x1, z0, z1, top, radius } = WAVE;
  const count = nx * nz;
  const ball = new Mesher();
  ball.lathe(
    Array.from({ length: 11 }, (_, i) => {
      const a = Math.PI * (i / 10);
      return [Math.cos(a), i % 10 === 0 ? 0 : Math.sin(a)] as const;
    }),
    18,
    [0, 0, 0],
    "y",
  );
  const wire = new Mesher();
  wire.pipe(
    [
      [0, 0, 0],
      [0, 1, 0],
    ],
    1,
    4,
  );
  const [balls, wires] = [new Float32Array(count * 16), new Float32Array(count * 16)];
  // Height, speed, and where it hangs.
  const [height, speed] = [new Float32Array(count), new Float32Array(count)];
  const place = (i: number): readonly [number, number] => {
    const [c, row] = [i % nx, Math.floor(i / nx)];
    return [x0 + ((x1 - x0) * c) / (nx - 1), z0 + ((z1 - z0) * row) / (nz - 1)];
  };
  const xs = Float32Array.from({ length: count }, (_, i) => place(i)[0]);
  const zs = Float32Array.from({ length: count }, (_, i) => place(i)[1]);
  for (let i = 0; i < count; i++) {
    height[i] = swell(xs[i]!, zs[i]!, 0);
    for (const k of [0, 5, 10]) balls[i * 16 + k] = radius;
    wires[i * 16] = wires[i * 16 + 10] = 0.0016;
    for (const list of [balls, wires]) {
      list[i * 16 + 12] = xs[i]!;
      list[i * 16 + 14] = zs[i]!;
      list[i * 16 + 15] = 1;
    }
  }
  const batch = (
    e: Engine,
    mesh: Mesher,
    material: typeof r.m.copper,
    crease: number,
    shadow: boolean,
  ): Transforms => {
    const transforms = e.createTransforms(count);
    e.addBatch({
      mesh: e.addMesh(mesh.build(crease)),
      material,
      transforms,
      instances: Uint32Array.from({ length: count }, (_, i) => i),
      castsShadow: shadow,
      room: r.room,
    });
    return transforms;
  };
  const a = batch(engine, ball, r.m.copper, 80, true);
  const b = batch(engine, wire, r.m.darkSteel, 40, false);
  let time = 0;
  let joy = 0;
  return {
    celebrate() {
      joy = 1;
    },
    update(dt, x, z) {
      time += dt;
      for (let i = 0; i < count; i++) {
        const [dx, dz] = [xs[i]! - x, zs[i]! - z];
        const near = Math.exp(-(dx * dx + dz * dz) / 3.2);
        const ring = joy * 0.5 * Math.sin(Math.hypot(xs[i]!, zs[i]! - 7) * 1.6 - time * 3.2);
        const wanted = swell(xs[i]!, zs[i]!, time) + near * 1.05 + ring;
        // A spring, so that the wave runs on behind the visitor.
        speed[i]! += ((wanted - height[i]!) * 9 - speed[i]! * 2.6) * dt;
        height[i]! += speed[i]! * dt;
        balls[i * 16 + 13] = height[i]!;
        wires[i * 16 + 13] = height[i]!;
        wires[i * 16 + 5] = top + 0.2 - height[i]!;
      }
      a.write(balls);
      b.write(wires);
    },
  };
}
