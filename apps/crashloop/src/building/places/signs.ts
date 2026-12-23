/** What everybody sees first: signs in lights, and a toaster the size of a car above the hall. */
import { glyphs, type Mesher, textWidth, type V3 } from "@vektor/shell";
import { mover, Tipped } from "../furnish";
import { Duty, type RoomKit } from "../kit";
import { shine } from "../lamps";
import type { Part } from "./design";

/** An outline (x, y) with convex shape, counter-clockwise, as a plate from `z0` to `z1`. */
export function plate(
  m: Mesher,
  outline: readonly (readonly [number, number])[],
  z0: number,
  z1: number,
  back = true,
): void {
  const at = (z: number): V3[] => outline.map(([x, y]) => [x, y, z]);
  const [far, near] = [at(z0), at(z1)];
  m.face(near, [0, 0, 1]);
  if (back) m.face(far, [0, 0, -1]);
  for (let i = 0; i < outline.length; i++) {
    const j = (i + 1) % outline.length;
    const [p, q] = [outline[i]!, outline[j]!];
    m.face([near[i]!, near[j]!, far[j]!, far[i]!], [q[1] - p[1], p[0] - q[0], 0]);
  }
}

/** The letter that nobody has repaired. Without it the sign tells the truth about the staff. */
const BROKEN = 5;

/** `text` in letters of steel with lit fronts, centred at `at`, facing +z. The broken one flickers. */
export function wordmark(r: RoomKit, text: string, at: V3, size: number): Part {
  const glow = [5.2, 3.7, 2.1] as const;
  const front = r.glow(glow, [0.7, 0.6, 0.5]);
  const dead = r.mesh(r.m.plasticGrey, false);
  const body = r.mesh(r.m.chrome);
  const left = at[0] - textWidth(text, size) / 2;
  const start =
    left + (textWidth(text.slice(0, BROKEN + 1), size) - textWidth(text[BROKEN]!, size));
  for (const outline of glyphs(text, size)) {
    const points = outline.map(([x, y]): [number, number] => [x + left, y + at[1]]);
    const x = points.reduce((sum, p) => sum + p[0], 0) / points.length;
    const broken = x > start && x < start + textWidth(text[BROKEN]!, size);
    plate(body, points, at[2], at[2] + 0.09, false);
    plate(broken ? dead : front, points, at[2] + 0.091, at[2] + 0.1, false);
  }
  const lit = mover(r, r.kit.glow([...glow], [0.7, 0.6, 0.5]), (m) => {
    for (const outline of glyphs(text[BROKEN]!, size)) plate(m, outline, 0, 0.004, false);
  });
  lit.matrix[12] = start;
  lit.matrix[13] = at[1];
  return {
    update(_dt, time) {
      const t = time % 11;
      const on = (t > 6 && t < 6.12) || (t > 6.3 && t < 6.36) || (t > 6.7 && t < 8.1);
      lit.matrix[14] = at[2] + (on ? 0.101 : 0.05);
      lit.write();
    },
  };
}

/** A lit sign on a wall that looks along `face`. It colours the wall and the floor before it. */
export function neon(
  r: RoomKit,
  text: string,
  at: V3,
  face: "+x" | "-x" | "+z" | "-z",
  size: number,
  tint: V3,
  lamp = true,
): void {
  const [x, z] = { "+x": [1, 0], "-x": [-1, 0], "+z": [0, 1], "-z": [0, -1] }[face] as [
    number,
    number,
  ];
  const turn = ([u, y, w]: V3): V3 => [at[0] + z * u + x * w, at[1] + y, at[2] - x * u + z * w];
  const on = (m: Mesher): Mesher => new Tipped(m, turn, () => false);
  const wide = textWidth(text, size);
  // Squared, so that the light keeps its colour where it is brightest.
  const [red, green, blue] = tint;
  const tubes = on(r.glow([red * red * 5, green * green * 5, blue * blue * 5], tint));
  for (const outline of glyphs(text, size))
    plate(
      tubes,
      outline.map(([u, y]): [number, number] => [u - wide / 2, y]),
      0.045,
      0.06,
    );
  // The black sheet behind the tubes keeps them readable on any wall.
  on(r.mesh(r.m.plasticBlack, false)).box(
    [0, size / 2, 0.018],
    [wide / 2 + size * 0.3, size * 0.82, 0.006],
    0.004,
  );
  const steel = on(r.mesh(r.m.darkSteel, false));
  for (const y of [size * 0.25, size * 0.75])
    steel.box([0, y, 0.03], [wide / 2 + 0.06, 0.012, 0.008], 0.003);
  for (const u of [-wide / 2, 0, wide / 2])
    steel.box([u, size / 2, 0.012], [0.02, size * 0.32, 0.012], 0.003);
  on(r.mesh(r.m.cableBlack, false)).pipe(
    [
      [wide / 2 + 0.03, size * 0.6, 0.02],
      [wide / 2 + 0.12, size * 0.8, 0.02],
      [wide / 2 + 0.12, r.max[1] - at[1] - 0.01, 0.02],
    ],
    0.006,
    5,
  );
  if (!lamp) return;
  shine(
    r,
    turn([0, size / 2, 0.8]),
    { tint, strength: 0.8, duty: Duty.always, range: 7, outer: 1.5 },
    [-x * 0.6, -0.6, -z * 0.6],
  );
}

const [WIDE, HIGH, DEEP] = [1.35, 0.9, 0.62];
const SLOTS = [-0.23, 0.23];
const SLOT = { half: 0.12, long: 0.95 };
/** Seconds: a round, and how long the toast stays up in it. */
const [ROUND, UP] = [26, 14];

/** How far the toast is out of its slot, 0..1. It jumps, and settles. */
export function popped(time: number): number {
  const t = time % ROUND;
  if (t < UP) {
    const k = Math.min(t / 0.22, 1);
    return k < 1 ? 1.25 * k : 1 + 0.25 * Math.exp(-3 * (t - 0.22)) * Math.cos(9 * (t - 0.22));
  }
  return Math.max(0, 1 - (t - UP) / 1.4);
}

/** A slice: the lower square and the wide round top. */
function slice(m: Mesher, z: number, half: number, k: number): void {
  const w = 0.72 * k;
  plate(
    m,
    [
      [-w, -0.7 * k],
      [w, -0.7 * k],
      [w, 0.4 * k],
      [-w, 0.4 * k],
    ],
    z - half,
    z + half,
  );
  const top = Array.from({ length: 24 }, (_, i): [number, number] => {
    const a = (i / 24) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    return [
      0.82 * k * Math.sign(c) * Math.abs(c) ** 0.7,
      0.4 * k + 0.33 * k * Math.sign(s) * Math.abs(s) ** 0.7,
    ];
  });
  plate(m, top, z - half * 0.995, z + half * 0.995);
}

/** A point of the wheel: clockwise from the top, and its distance from the hub. */
const rim = (a: number, d: number): [number, number] => [Math.sin(a) * d, 0.16 + Math.cos(a) * d];

/** The seven spokes, burnt in. */
function helm(m: Mesher, z: number): void {
  const step = (Math.PI * 2) / 28;
  for (let i = 0; i < 28; i++) {
    const [a, b] = [i * step, (i + 1) * step];
    plate(m, [rim(a, 0.42), rim(b, 0.42), rim(b, 0.34), rim(a, 0.34)], z, z + 0.006, false);
    plate(m, [rim(a, 0.1), rim(b, 0.1), rim(b, 0.001), rim(a, 0.001)], z, z + 0.006, false);
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const [u, v] = [Math.cos(a) * 0.028, -Math.sin(a) * 0.028];
    const [p, q] = [rim(a, 0.08), rim(a, 0.52)];
    plate(
      m,
      [
        [p[0] - u, p[1] - v],
        [p[0] + u, p[1] + v],
        [q[0] + u, q[1] + v],
        [q[0] - u, q[1] - v],
      ],
      z,
      z + 0.007,
      false,
    );
  }
}

/** Hangs from the ceiling, tipped towards the door. Its plug is not in any socket. */
export function toaster(r: RoomKit, at: V3, tilt: number, yaw: number): Part {
  const [ct, st, cy, sy] = [Math.cos(tilt), Math.sin(tilt), Math.cos(yaw), Math.sin(yaw)];
  const turn = ([x, y, z]: V3): V3 => {
    const [v, w] = [ct * y - st * z, st * y + ct * z];
    return [at[0] + cy * x + sy * w, at[1] + v, at[2] + cy * w - sy * x];
  };
  const on = (material: Parameters<RoomKit["mesh"]>[0], shadow = true): Mesher =>
    new Tipped(r.mesh(material, shadow), turn, () => false);
  const { chrome, darkSteel, brass, plasticBlack, cableBlack } = r.m;

  // The body: a rounded box, drawn in at the top and the bottom.
  const ring = (y: number, inset: number): V3[] => {
    const radius = Math.max(0.02, 0.36 - inset);
    const [w, d] = [WIDE - inset - radius, DEEP - inset - radius];
    return Array.from({ length: 40 }, (_, i): V3 => {
      const a = (((i % 10) / 9) * 0.5 + Math.floor(i / 10) * 0.5) * Math.PI;
      const q = Math.floor(i / 10);
      const [sx, sz] = [q === 0 || q === 3 ? 1 : -1, q < 2 ? -1 : 1];
      return [sx * w + Math.cos(a) * radius, y, sz * d - Math.sin(a) * radius];
    });
  };
  const curve = (from: number, to: number, y: number, dy: number, inset: number): V3[][] =>
    Array.from({ length: 9 }, (_, i) => {
      const a = from + ((to - from) * i) / 8;
      return ring(y + Math.sin(a) * dy, inset * (1 - Math.cos(a)));
    });
  const shell = on(chrome);
  shell.grid(
    [
      ...curve(-Math.PI / 2, 0, -HIGH + 0.26, 0.12, 0.12),
      ...curve(0, Math.PI / 2, HIGH - 0.34, 0.34, 0.34),
    ],
    true,
  );
  const bar = (x0: number, z0: number, x1: number, z1: number): void =>
    shell.box([(x0 + x1) / 2, HIGH - 0.02, (z0 + z1) / 2], [(x1 - x0) / 2, 0.02, (z1 - z0) / 2]);
  const [w, d] = [WIDE - 0.34, DEEP - 0.34 + 0.09];
  const [a, b] = [SLOTS[1]! - SLOT.half, SLOTS[1]! + SLOT.half];
  bar(-w, -a, w, a);
  for (const s of [-1, 1]) {
    bar(-w, s > 0 ? b : -d, w, s > 0 ? d : -b);
    bar(s > 0 ? SLOT.long : -w, -b, s > 0 ? w : -SLOT.long, b);
  }
  // Brass bands, the black foot, the crumb tray that was never emptied.
  for (const y of [-HIGH + 0.27, HIGH - 0.36])
    on(brass).pipe([...ring(y, -0.004), ring(y, -0.004)[0]!], 0.016, 6);
  on(plasticBlack).box([0, -HIGH + 0.08, 0], [WIDE - 0.1, 0.08, DEEP - 0.1], 0.04);
  for (const x of [-1, 1])
    for (const z of [-0.4, 0.4])
      on(plasticBlack).box([x, -HIGH - 0.05, z], [0.09, 0.06, 0.09], 0.03);

  // Wells with their heating wires.
  const wire = new Tipped(r.glow([14, 3.4, 0.5], [0.3, 0.05, 0.01]), turn, () => false);
  for (const z of SLOTS)
    for (const s of [-1, 1]) {
      on(darkSteel, false).box(
        [0, HIGH - 0.5, z + s * (SLOT.half + 0.01)],
        [SLOT.long, 0.47, 0.008],
      );
      for (let i = 0; i < 6; i++)
        wire.box(
          [0, HIGH - 0.1 - i * 0.11, z + s * (SLOT.half - 0.006)],
          [SLOT.long, 0.012, 0.004],
        );
    }
  // Lever and dial on the end that looks at the desk.
  on(plasticBlack).box([WIDE + 0.004, 0, 0], [0.006, 0.5, 0.035], 0.003);
  on(plasticBlack).box([WIDE + 0.12, 0.38, 0], [0.11, 0.055, 0.17], 0.04);
  on(brass).lathe(
    [
      [0, 0.13],
      [0.06, 0.12],
      [0.075, 0.1],
      [0.075, 0.001],
    ],
    24,
    [WIDE - 0.005, -0.42, 0.33],
    "x",
  );
  const name = "HYPERLOAF 3000";
  const size = 0.17;
  const badge = on(brass, false);
  for (const outline of glyphs(name, size))
    plate(
      badge,
      outline.map(([x, y]): [number, number] => [x - textWidth(name, size) / 2, y - 0.42]),
      DEEP - 0.001,
      DEEP + 0.014,
      false,
    );
  // Four cables carry it. The fifth one should be in a socket.
  const top = r.max[1];
  for (const x of [-1.05, 1.05])
    for (const z of [-0.5, 0.5]) {
      const eye = turn([x, HIGH - 0.13, z]);
      r.mesh(r.m.steel).pipe([eye, [eye[0], top, eye[2]]], 0.011, 6);
      r.mesh(darkSteel).box([eye[0], top - 0.015, eye[2]], [0.09, 0.015, 0.09], 0.005);
    }
  const back = turn([-0.9, -HIGH + 0.2, -DEEP + 0.05]);
  const drop = (dx: number, y: number, dz: number): V3 => [back[0] + dx, y, back[2] + dz];
  r.mesh(cableBlack).pipe(
    [
      back,
      drop(-0.05, back[1] - 0.25, -0.25),
      drop(-0.12, back[1] - 0.8, -0.3),
      drop(-0.02, back[1] - 1.2, -0.22),
      drop(0.02, back[1] - 1.45, -0.2),
    ],
    0.026,
    8,
  );
  const plug = drop(0.02, back[1] - 1.55, -0.2);
  r.mesh(plasticBlack).box(plug, [0.07, 0.11, 0.05], 0.025);
  for (const s of [-0.035, 0.035])
    r.mesh(brass).box([plug[0] + s, plug[1] - 0.15, plug[2]], [0.009, 0.05, 0.009], 0.003);

  const crust = r.kit.shared({ baseColor: [0.3, 0.115, 0.03], roughness: 0.85 });
  const crumb = r.kit.shared({ baseColor: [0.78, 0.47, 0.18], roughness: 0.95 });
  const burnt = r.kit.shared({ baseColor: [0.07, 0.022, 0.008], roughness: 0.9 });
  const slices = [
    mover(r, crust, (m) => SLOTS.forEach((z) => slice(m, z, 0.085, 1))),
    mover(r, crumb, (m) => SLOTS.forEach((z) => slice(m, z, 0.09, 0.92))),
    mover(r, burnt, (m) => SLOTS.forEach((z) => helm(m, z + 0.09))),
  ];
  for (const { matrix } of slices)
    matrix.set([cy, 0, -sy, 0, sy * st, ct, cy * st, 0, sy * ct, -st, cy * ct, 0]);

  const fire = turn([0, HIGH + 0.55, 0.75]);
  shine(
    r,
    fire,
    { tint: [1, 0.42, 0.12], strength: 0.5, duty: Duty.always, range: 5, outer: 1.5 },
    [-sy * 0.8, -0.5, -cy * 0.8],
  );
  shine(
    r,
    [at[0] + 0.6, top - 0.1, at[2] + 4.2],
    { tint: [1, 0.86, 0.68], strength: 2.4, duty: Duty.always, range: 9, outer: 0.5 },
    [-0.12, -0.36, -0.9],
  );
  return {
    update(_dt, time) {
      const [x, y, z] = turn([0, HIGH - 0.52 + 0.95 * popped(time), 0]);
      for (const { matrix, write } of slices) {
        matrix[12] = x;
        matrix[13] = y;
        matrix[14] = z;
        write();
      }
    },
  };
}
