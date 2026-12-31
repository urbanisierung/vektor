/** What each district is remembered by; and the skin of the sea with all that rises over the walls. */
import type { MaterialId, MeshData } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { arch as archOutline } from "@vektor/shell/shape";
import { type Region, REGIONS, regionOf } from "../core/map";
import type { City } from "./city";
import { Model } from "./kit";
import type { ModelOf, Props } from "./props";
import { bell, pointed, ribbon, TAU } from "./shapes";

const { sin, cos, abs, PI } = Math;

export function buildLandmarks(city: City, props: Props, of: ModelOf): void {
  const { s, chance } = city;
  // Bells in the ringing chamber, with their ropes down to the floor.
  const ringing = of(regionOf("ringing"));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const [x, z] = [37 + sin(a) * 4.2, -192 + cos(a) * 4.2];
    const size = 0.9 + (i % 4) * 0.22;
    bell(ringing.round(s.bronze), [x, 40.2 - size, z], size, 24);
    ringing.flat(s.timberDark).box([x, 40.4, z], [0.7, 0.16, 0.12], 0.02);
    ringing.round(s.rope).pipe(
      [
        [x, 40.2 - size, z],
        [x + 0.05, 36.6, z],
        [x, 33.4, z],
      ],
      0.03,
      5,
    );
    ringing.round(s.cloth[0]!).pipe(
      [
        [x, 34.4, z],
        [x, 33.6, z],
      ],
      0.07,
      7,
    );
  }
  // The clock: wheels on the wall, and its weight.
  const clock = of(regionOf("clockwork"));
  for (const [x, y, z, r, t] of [[36, 41.5, -235.8, 4.4, 40], [29.6, 38.4, -235.6, 2.4, 22], [42.6, 38, -235.6, 2.6, 24], [43.6, 43.6, -235.4, 1.7, 16], [30, 44, -235.4, 1.9, 18]] as const) props.gear(clock, [x, y, z], r, 0.24, t, t % 4 ? s.bronze : s.bronzeDark); // prettier-ignore
  clock.round(s.iron).pipe(
    [
      [30.5, 47.6, -226],
      [30.5, 38.5, -226],
    ],
    0.05,
    5,
  );
  clock.round(s.iron).lathe(
    [
      [0, 0],
      [0.05, 0.4],
      [1.4, 0.42],
      [1.6, 0.1],
      [1.6, 0],
    ],
    14,
    [30.5, 37, -226],
    "y",
  );
  // Two great arches of timber over the belfry; the first bell hangs from them.
  const belfry = of(regionOf("belfry"));
  for (const k of [-1, 1])
    belfry.round(s.timberDark).pipe(Array.from({ length: 13 }, (_, i): V3 => {
      const t = i / 6 - 1;
      return [36 + t * 15.6, 36 + 13.5 * pointed(t), -256 + k * 1.7];
    }), 0.42, 8); // prettier-ignore
  belfry.flat(s.timberDark).box([36, 49.2, -256], [0.5, 0.45, 2.6], 0.05);
  // The organ: rows of pipes behind the place of its player.
  const choir = of(regionOf("choir"));
  for (let i = 0; i < 31; i++) {
    const t = i / 15 - 1;
    const h = 6 + 8 * abs(cos(t * PI * 1.5)) * (1 - 0.4 * abs(t));
    const r = 0.26 + 0.05 * (i % 3);
    choir.round(i % 2 ? s.bronze : s.bronzeDark).lathe([[0, 0.06], [0.7, r], [1.1, r], [1.12, r * 0.8], [1.35, r * 0.8], [1.36, r], [h, r], [h, r * 0.8], [h - 0.5, r * 0.75], [h - 0.6, 0]], 12, [-3.5 + t * 11, 4.6, -205.6 + 0.8 * abs(t)], "y"); // prettier-ignore
  }
  choir.flat(s.timberDark).box([-3.5, 3.3, -205.6], [12, 1.3, 1.1], 0.06);
  for (let i = 0; i < 9; i++) choir.flat(s.timber).box([-3.5 + (i - 4) * 2.6, 3.3, -204.4], [1.05, 1, 0.12], 0.05); // prettier-ignore
  // Stalls of the choir along both sides.
  for (const side of [-1, 1])
    for (let i = 0; i < 7; i++) {
      const [x, z] = [-3.5 + side * 16.6, -178 - i * 3.2];
      choir.flat(s.timberDark).box([x, 3, z], [0.5, 1, 1.4], 0.04);
      choir.flat(s.timber).box([x + side * 0.4, 4.4, z], [0.1, 1.6, 1.4], 0.03);
      choir.round(s.timberDark).pipe(archOutline(z, 6, 2.6, 6.2, 7.6, 5).map(([w, h]): V3 => [x + side * 0.25, h, w]), 0.08, 5); // prettier-ignore
    }
  // Banners in the nave.
  const nave = of(regionOf("nave"));
  for (let i = 0; i < 6; i++)
    for (const x of [-10.9, 3.9]) {
      const z = -121 - i * 8;
      const path = Array.from({ length: 9 }, (_, k): V3 => [
        x + 0.09 * sin(k * 0.9 + i),
        13.2 - k * 0.52,
        z,
      ]);
      ribbon(nave.round(s.cloth[(i + (x > 0 ? 1 : 0)) % 4]!), path, (k) => [0.05 * sin(k), 0, 0.62 * (k > 6 ? 1.25 - (k - 6) * 0.32 : 1)]); // prettier-ignore
      nave.round(s.bronzeDark).pipe(
        [
          [x, 13.25, z - 0.75],
          [x, 13.25, z + 0.75],
        ],
        0.04,
        6,
      );
    }
  // Chains in the cistern.
  const cistern = of(regionOf("cistern"));
  for (let i = 0; i < 9; i++) {
    const [x, z] = [-80 + chance.next() * 34, -89 + chance.next() * 30];
    cistern.round(s.iron).pipe(
      [
        [x, 0.6, z],
        [x + 0.03, -2.2, z],
      ],
      0.035,
      5,
    );
    if (i % 2) bell(cistern.round(s.bronze), [x, -2.7, z], 0.5, 16, 0.1);
  }
  // Two empty places side by side, where the sisters hung.
  const court = of(regionOf("court"));
  for (const k of [-1, 1]) court.round(s.trim).pipe(archOutline(-118 + k * 2.6, 4, 3.4, 7.4, 10, 8).map(([w, h]): V3 => [106.6, h, w]), 0.2, 7); // prettier-ignore
  // Day and night, laid into the floor: hers has rays, the other's has a crescent.
  const hoop = (m: MaterialId, x: number, z: number, r: number, wide: number): void =>
    court.round(m).lathe([[-0.02, r], [0.012, r], [0.012, r - wide], [-0.02, r - wide]], 72, [x, 4, z], "y"); // prettier-ignore
  hoop(s.bronzeDark, 92, -118, 10.4, 0.32);
  hoop(s.bronzeDark, 92, -118, 9.8, 0.1);
  for (const k of [-1, 1]) {
    const z = -118 + k * 4.4;
    hoop(s.bronze, 92, z, 3.7, 0.2);
    if (k < 0) hoop(s.gold, 92, z, 1.5, 1.44);
    for (let i = 0; i < 12; i++) {
      const [a, half] = [(i / 12) * TAU, 0.12];
      const at = (r: number, turn: number): V3 => [92 + sin(a + turn) * r, 4.012, z + cos(a + turn) * r]; // prettier-ignore
      const far = i % 2 ? 2.6 : 3.3;
      if (k < 0) ribbon(court.round(s.gold), [at(1.75, 0), at((1.75 + far) / 2, 0), at(far, 0)], (n) => [cos(a) * half * (1 - n / 2), 0, -sin(a) * half * (1 - n / 2)]); // prettier-ignore
    }
    // A crescent is a hoop that is wide on one side.
    const bow: V3[] = [];
    for (let i = 0; i <= 28; i++) bow.push([92 + sin(-2.4 + (i / 28) * 4.8) * 2.2, 4.012, z + cos(-2.4 + (i / 28) * 4.8) * 2.2]); // prettier-ignore
    if (k > 0) ribbon(court.round(s.iron), bow, (n) => {
      const b = -2.4 + (n / 28) * 4.8;
      const w = 0.03 + 0.62 * sin((n / 28) * PI);
      return [-sin(b) * w, 0, -cos(b) * w];
    }); // prettier-ignore
  }
}

const rose = (k: number, r: number, z = -106.9): V3 => [
  -3.5 + sin((k / 24) * TAU) * r,
  20.5 + cos((k / 24) * TAU) * r,
  z,
];
export function buildBeyond(city: City): void {
  const { kit, s, chance } = city;
  const far = new Model();
  const box = (m: MaterialId, x0: number, z0: number, x1: number, z1: number, y0: number, y1: number): void =>
    far.flat(m).box([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2]); // prettier-ignore
  /** Upright sides only: there are rooms in these. */
  const shell = (
    m: MaterialId,
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    y0: number,
    y1: number,
  ): void => {
    for (const [a, b, c, d, nx, nz] of [
      [x0, z0, x1, z0, 0, -1],
      [x1, z0, x1, z1, 1, 0],
      [x1, z1, x0, z1, 0, 1],
      [x0, z1, x0, z0, -1, 0],
    ] as const)
      // prettier-ignore
      far.flat(m).face([[a, y0, b], [c, y0, d], [c, y1, d], [a, y1, b]], [nx, 0, nz]);
  };
  const gable = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    y: number,
    top: number,
    alongZ: boolean,
  ): void => {
    // prettier-ignore
    const g = far.flat(s.slate);
    const wall = far.flat(s.stone);
    const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    if (alongZ) {
      for (const [x, o] of [[x0, -1], [x1, 1]] as const) g.face([[x, y, z0], [x, y, z1], [mx, top, z1], [mx, top, z0]], [o, 1, 0]); // prettier-ignore
      for (const [z, o] of [[z0, -1], [z1, 1]] as const) wall.face([[x0, y, z], [x1, y, z], [mx, top, z]], [0, 0, o]); // prettier-ignore
    } else {
      for (const [z, o] of [[z0, -1], [z1, 1]] as const) g.face([[x0, y, z], [x1, y, z], [x1, top, mz], [x0, top, mz]], [0, 1, o]); // prettier-ignore
      for (const [x, o] of [[x0, -1], [x1, 1]] as const) wall.face([[x, y, z0], [x, y, z1], [x, top, mz]], [o, 0, 0]); // prettier-ignore
    }
  };
  // The church: nave, choir, two west towers over the great door, a rose between them, buttresses that fly.
  shell(s.stone, -13.5, -169, 6.5, -108, 15.4, 27);
  gable(-14, -169, 7, -108, 27, 33.5, true);
  box(s.stone, -22, -208.5, 15, -169, 27, 28);
  gable(-22.5, -209, 15.5, -168.5, 28, 34, true);
  for (const x of [-13.5, 6.5]) {
    const z = -104;
    box(s.stone, x - 4, z - 4, x + 4, z + 4, 10.4, 29);
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) far.round(s.stone).lathe([[0, 0.7], [2.2, 0.6], [4.4, 0]], 8, [x + a * 3.4, 29, z + b * 3.4], "y"); // prettier-ignore
      far.flat(s.black).face(archOutline(x + a * 1.6, 17, 1.8, 23, 26, 6).map(([u, h]): V3 => [u, h, z + 4.05]), [0, 0, 1]); // prettier-ignore
    }
  }
  far.flat(s.glass).face(
    Array.from({ length: 24 }, (_, i) => rose(i, 3.4)),
    [0, 0, 1],
  );
  far.round(s.trim).pipe(
    Array.from({ length: 25 }, (_, i) => rose(i, 3.5)),
    0.28,
    6,
  );
  for (let i = 0; i < 6; i++)
    far.round(s.trim).pipe([rose(i * 2, 3.4), rose(i * 2 + 12, 3.4)], 0.12, 5);
  // The same from inside.
  far.flat(s.glass).face(
    Array.from({ length: 24 }, (_, i) => rose(i, 3.4, -107.08)),
    [0, 0, -1],
  );
  far.round(s.trim).pipe(
    Array.from({ length: 25 }, (_, i) => rose(i, 3.5, -107.1)),
    0.28,
    6,
  );
  for (let i = 0; i < 6; i++) far.round(s.trim).pipe([rose(i * 2, 3.4, -107.12), rose(i * 2 + 12, 3.4, -107.12)], 0.12, 5); // prettier-ignore
  for (let i = 0; i < 7; i++)
    for (const [x, k] of [[-13.5, -1], [6.5, 1]] as const) far.round(s.stone).pipe([[x, 25, -113 - i * 8], [x + k * 4, 21, -113 - i * 8], [x + k * 6.4, 15, -113 - i * 8]], 0.5, 6); // prettier-ignore
  // The tower goes through the skin of the sea; its roof is the ground around the belfry.
  shell(s.stone, 16.5, -243, 58, -174, 15.4, 35.35);
  for (const z of [-243, -226, -209, -192, -175]) for (const x of [16.5, 58]) box(s.stone, x - 1, z - 1, x + 1, z + 1, 9, 34.8); // prettier-ignore
  shell(s.pale, 17, -238, 50.5, -178, 35, 51);
  gable(16, -239, 51.5, -177, 51, 66, true);
  for (const [x0, z0, x1, z1] of [
    [12, -280, 60, -239],
    [50.5, -209.5, 60, -172],
    [12, -239, 17, -172],
    [56.6, -239, 60, -209.5],
    [50.4, -239, 51.6, -209.5],
  ] as const)
    // prettier-ignore
    far.flat(s.slabPale).face([[x0, 35.35, z0], [x1, 35.35, z0], [x1, 35.35, z1], [x0, 35.35, z1]], [0, 1, 0]);
  // The library, and houses farther off.
  box(s.stone, 35, -129, 73, -107, 14.6, 17.4);
  gable(35, -129, 73, -107, 17.4, 24, false);
  for (let i = 0; i < 150; i++) {
    const a = chance.next() * TAU;
    const d = 70 + chance.next() * 95;
    const [x, z] = [-5 + sin(a) * d * 1.25, -100 + cos(a) * d * 1.15];
    const [w, l, h] = [4 + chance.next() * 5, 4 + chance.next() * 6, 7 + chance.next() * 8];
    if (REGIONS.some((r) => near(r, x, z, 11))) continue;
    box(s.render[chance.below(6)]!, x - w, z - l, x + w, z + l, -2, h);
    gable(x - w - 0.4, z - l - 0.4, x + w + 0.4, z + l + 0.4, h, h + 4 + chance.next() * 3, w < l);
    if (chance.next() > 0.14) continue;
    // A church that nobody goes to any more.
    box(s.stone, x - 2.4, z - 2.4, x + 2.4, z + 2.4, 0, h + 9);
    far.round(s.slate).lathe(
      [
        [0, 3.2],
        [9, 0],
      ],
      8,
      [x, h + 9, z],
      "y",
    );
  }
  // The ground that all of it stands on.
  for (const [x0, z0, x1, z1] of [[-260, -330, 220, -282], [-260, 22, 220, 130], [-260, -282, -132, 22], [112, -282, 220, 22]] as const) far.flat(s.moss).face([[x0, -1, z0], [x1, -1, z0], [x1, -1, z1], [x0, -1, z1]], [0, 1, 0]); // prettier-ignore
  kit.place(far, false);
  const add = (mesh: MeshData, material: MaterialId): void => {
    kit.engine.addBatch({ mesh: kit.engine.addMesh(mesh), material, transforms: kit.still, instances: new Uint32Array([0]), castsShadow: false }); // prettier-ignore
  };
  // Below it is a ceiling of light, above it the sea. The tower stands in a hole in both.
  add(sheet(34.9, false, 420, [16, -244, 60, -174]), s.sea);
  add(sheet(35.2, true, 900, [14, -278, 58, -174]), s.seaTop);
}
/** A level sheet of squares that carries its picture by uv. */
function sheet(
  y: number,
  up: boolean,
  wide: number,
  [hx0, hz0, hx1, hz1]: readonly [number, number, number, number],
): MeshData {
  // prettier-ignore
  const [v, order]: [number[], number[]] = [[], []];
  const size = 12;
  const n = Math.ceil((wide * 2) / size);
  for (let i = 0; i < n; i++)
    for (let k = 0; k < n; k++) {
      const [x0, z0] = [-wide + i * size, -100 - wide + k * size];
      const [x1, z1] = [x0 + size, z0 + size];
      if (x1 > hx0 && x0 < hx1 && z1 > hz0 && z0 < hz1) continue;
      const o = v.length / 8;
      for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as const) v.push(x, y, z, 0, up ? 1 : -1, 0, x / 34, z / 34); // prettier-ignore
      if (up) order.push(o, o + 2, o + 1, o, o + 3, o + 2);
      else order.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
  return { vertices: new Float32Array(v), indices: new Uint32Array(order) };
}
const near = (r: Region, x: number, z: number, by: number): boolean => {
  const [x0, z0, x1, z1] = r.box ?? [r.disc![0] - r.disc![2], r.disc![1] - r.disc![2], r.disc![0] + r.disc![2], r.disc![1] + r.disc![2]]; // prettier-ignore
  return x > x0 - by && x < x1 + by && z > z0 - by && z < z1 + by;
};
