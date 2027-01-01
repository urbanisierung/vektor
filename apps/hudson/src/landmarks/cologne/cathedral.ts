/** Cologne Cathedral: 157 metres of pinnacles. x runs along the nave to the choir, the two towers stand at -x. */
import type { V3 } from "@vektor/shell";
import { placed } from "../karlsruhe/parts";
import type { Kit, Model } from "../kit/model";
import { arch, circle, type P2, rect } from "../kit/shape";

const STONE = "domStone" as const;
const LEAD = "slate" as const;

/** A square pillar with a steep cap, the ornament of everything here. */
function pinnacle(kit: Kit, [x, y, z]: V3, side: number, high: number, far = false): void {
  const s = far ? kit.both(STONE) : kit.near(STONE);
  const body = high * 0.42;
  s.walls(rect(x, z, side, side), { from: y, to: y + body, top: false });
  s.walls(rect(x, z, side * 1.25, side * 1.25), {
    from: y + body,
    to: y + high,
    into: rect(x, z, 0.06, 0.06),
  });
}

/** Pointed windows side by side in one wall: `yaw` turns a wall that looks to -z. */
function lancets(
  kit: Kit,
  at: V3,
  yaw: number,
  w: { wide: number; high: number; n: number; apart: number },
): void {
  const { wide, high, n, apart } = w;
  placed(kit.near("domGlass"), at, yaw, (s) => {
    for (let i = 0; i < n; i++)
      s.facing(
        arch((i - (n - 1) / 2) * apart, 0, wide, high - wide * 0.9, high, 3).map(([a, b]): V3 => [
          a,
          b,
          -0.16,
        ]),
        [0, 0, -1],
      );
  });
  // One bar of stone in the middle and a rose above: tracery from a distance.
  placed(kit.near(STONE), at, yaw, (s) => {
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * apart;
      s.bar([x, 0, -0.25], [x, high * 0.78, -0.25], 0.22);
      for (const k of [-1, 1])
        s.bar(
          [x + k * (wide / 2 + 0.2), 0, -0.3],
          [x + k * (wide / 2 + 0.2), high - wide, -0.3],
          0.3,
          0.5,
        );
      if (wide > 2.2)
        s.bar([x - wide / 2, high - wide, -0.22], [x + wide / 2, high - wide, -0.22], 0.2);
    }
  });
  placed(kit.far("glass"), at, yaw, (s) => {
    const long = (n - 1) * apart + wide * 0.8;
    s.facing(
      [
        [-long / 2, high * 0.1, -0.3],
        [long / 2, high * 0.1, -0.3],
        [long / 2, high * 0.85, -0.3],
        [-long / 2, high * 0.85, -0.3],
      ],
      [0, 0, -1],
    );
  });
}

/** Steep gable with a pinnacle on its tip over a window or a door. */
function gablet(kit: Kit, at: V3, yaw: number, wide: number, high: number): void {
  placed(kit.near(STONE), at, yaw, (s) => {
    for (const k of [-1, 1]) s.bar([(k * wide) / 2, 0, -0.5], [0, high, -0.5], 0.6, 0.9);
    s.bar([0, high - 0.4, -0.5], [0, high + 2.4, -0.5], 0.35);
  });
}

const radiusOf = (y: number): number => 9.4 * (1 - (y - 98) / 56) + 0.5;

function spire(kit: Kit, x: number, z: number): void {
  const at = (r: number, a: number, y: number): V3 => [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
  const turn = Math.PI / 8;
  // Square part: three storeys, each a little narrower, with pairs of buttresses at the corners.
  const levels: readonly [number, number, number][] = [
    [0, 20.5, 13.4],
    [20.5, 45, 12.6],
    [45, 68, 11.4],
  ];
  for (const [from, to, half] of levels) {
    kit.both(STONE).walls(rect(x, z, half * 2, half * 2), { from: from ? from : -5, to });
    kit.near(STONE).walls(rect(x, z, half * 2 + 1, half * 2 + 1), {
      from: to - 1.4,
      to: to - 0.2,
      bottom: true,
    });
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const c = half - 1.5;
        for (const [dx, dz] of [
          [half + 1.3, c],
          [c, half + 1.3],
        ] as const) {
          const [px, pz] = [x + sx * dx, z + sz * dz];
          kit
            .both(STONE)
            .walls(rect(px, pz, 3, 3), { from: from ? from : -5, to: to - 3, top: false });
          pinnacle(kit, [px, to - 3, pz], 2.2, 13, from > 20);
        }
      }
    for (let q = 0; q < 4; q++) {
      const yaw = (q * Math.PI) / 2;
      const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
      const front = (y: number, out = half): V3 => [x - s * out, y, z - c * out];
      const high = to - from;
      if (from === 0) lancets(kit, front(5), yaw, { wide: 4.4, high: high - 8, n: 2, apart: 9 });
      else lancets(kit, front(from + 3), yaw, { wide: 3, high: high - 7, n: 2, apart: 7.4 });
      for (const k of [-1, 1])
        gablet(kit, [x - s * half + c * k * 4, to - 5, z - c * half - s * k * 4], yaw, 7, 8);
    }
  }
  // Octagon with four slender towers beside it.
  const eight = (r: number): P2[] => circle(x, z, r, 8, turn);
  kit.both(STONE).walls(eight(10.2), { from: 68, to: 98 });
  kit.near(STONE).walls(eight(10.9), { from: 96.4, to: 98, bottom: true });
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const flat = 10.2 * Math.cos(turn);
    lancets(kit, at(flat, a, 71), -a - Math.PI / 2, { wide: 4.2, high: 22, n: 1, apart: 0 });
    gablet(kit, at(flat, a, 92), -a - Math.PI / 2, 7, 11);
    pinnacle(kit, at(10.4, a + turn, 92), 1.5, 15);
  }
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const [px, pz] = [x + sx * 9.6, z + sz * 9.6];
      kit.both(STONE).walls(circle(px, pz, 2.3, 6), { from: 66, to: 84 });
      kit
        .both(STONE)
        .walls(circle(px, pz, 2.6, 6), { from: 84, to: 99, into: circle(px, pz, 0.05, 6) });
    }
  // The helm is lace of stone: one sees the sky through it. Ribs, rings and roses between them.
  for (let i = 0; i < 8; i++) {
    const a = turn + (i * Math.PI) / 4;
    const b = a + Math.PI / 4;
    kit.both(STONE).bar(at(radiusOf(97), a, 97), at(radiusOf(153), a, 153), 1, 1.1);
    const rings = [98, 104.5, 111, 117, 123, 128.5, 134, 139, 144, 148.5];
    rings.forEach((y, k) => {
      const [p, q] = [at(radiusOf(y), a, y), at(radiusOf(y), b, y)];
      kit.near(STONE).bar(p, q, 0.55, 0.9);
      kit.near(STONE).box(at(radiusOf(y) + 0.6, a, y + 1.2), [0.9, 0.9, 0.9]);
      const next = rings[k + 1];
      if (!next || k > 7) return;
      const m = (h: number): V3 => at(radiusOf(h) * Math.cos(turn), a + turn, h);
      const mid = (y + next) / 2;
      const r = (next - y) * 0.36;
      const ring = Array.from({ length: 6 }, (_, j): V3 => {
        const t = (j * Math.PI) / 3;
        const [d, up] = [Math.cos(t) * Math.min(r, radiusOf(mid) * 0.3), Math.sin(t) * r];
        const [mx, my, mz] = m(mid + up);
        return [mx - Math.sin(a + turn) * d, my, mz + Math.cos(a + turn) * d];
      });
      ring.forEach((v, j) => kit.near(STONE).bar(v, ring[(j + 1) % 6]!, 0.42, 0.5));
      for (const end of [p, q]) kit.near(STONE).bar(end, m(next), 0.4, 0.5);
    });
  }
  // Far away the lace closes to a dark cone.
  kit.far(STONE).walls(eight(9), { from: 98, to: 152, into: circle(x, z, 0.5, 8, turn) });
  kit.both(STONE).lathe(
    [x, 151, z],
    [
      [0, 0.8],
      [1.6, 0.6],
      [2.2, 1.9],
      [3, 2],
      [3.6, 0.7],
      [4.6, 1.2],
      [5.6, 0.5],
      [6.4, 0.05],
    ],
    8,
  );
  kit.solid([x, 0, z], [x, 68, z], 27, 27, 3);
  kit.solid([x, 68, z], [x, 98, z], 21, 21, 3);
  kit.solid([x, 98, z], [x, 126, z], 14, 14, 3);
  kit.solid([x, 126, z], [x, 157, z], 6, 6, 3);
}

/** Roof with its ridge along x or z. */
function ridge(kit: Kit, a: P2, b: P2, half: number, from: number, to: number): void {
  const along = a[1] === b[1];
  const put = (p: P2, side: number, y: number): V3 =>
    along ? [p[0], y, p[1] + side * half] : [p[0] + side * half, y, p[1]];
  for (const k of [-1, 1] as const)
    kit
      .both(LEAD)
      .facing(
        [put(a, k, from), put(b, k, from), put(b, 0, to), put(a, 0, to)],
        along ? [0, 1, k] : [k, 1, 0],
      );
  for (const p of [a, b]) {
    const out: V3 = along ? [p === a ? -1 : 1, 0, 0] : [0, 0, p === a ? -1 : 1];
    kit.both(STONE).facing([put(p, -1, from), put(p, 1, from), put(p, 0, to)], out);
  }
  for (let t = 0; t <= 1; t += 1 / 16) {
    const [x, z] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    kit.near(LEAD).box([x, to + 0.5, z], [0.4, 1.4, 0.4]);
  }
}

export const CATHEDRAL: Model = {
  id: "cologne-cathedral",
  marks: [1],
  at: [-134, 20, -2367],
  // x runs along the nave: its bearing is 88.
  bearing: -2,
  far: 2400,
  build(kit) {
    const both = kit.both(STONE);
    // The terrace around it.
    kit.both("graniteGrey").walls(rect(2, 0, 156, 92), { from: -8, to: 0.3 });
    spire(kit, -53, -17.2);
    spire(kit, -53, 17.2);
    // Between the towers: the gable over the middle door.
    both.walls(rect(-52, 0, 22, 12), { from: -5, to: 44 });
    ridge(kit, [-63, 0], [-40, 0], 6, 44, 61);
    lancets(kit, [-63, 23, 0], Math.PI / 2, { wide: 8, high: 19, n: 1, apart: 0 });
    gablet(kit, [-63, 43, 0], Math.PI / 2, 12, 18);
    for (const [z, wide, high] of [
      [0, 9, 17],
      [-17.2, 6, 13],
      [17.2, 6, 13],
    ] as const) {
      placed(kit.near("black"), [-66.8, 0.2, z], Math.PI / 2, (s) =>
        s.facing(
          arch(0, 0, wide * 0.6, high * 0.45, high * 0.72, 4).map(([a, b]): V3 => [a, b, -0.3]),
          [0, 0, -1],
        ),
      );
      both.box([-65, high * 0.36, z + wide * 0.45], [3.4, high * 0.72, 1.4]);
      both.box([-65, high * 0.36, z - wide * 0.45], [3.4, high * 0.72, 1.4]);
      gablet(kit, [-66.6, high * 0.62, z], Math.PI / 2, wide, high * 0.6);
    }
    // Nave, choir and transept under one high roof.
    both.walls(rect(4, 0, 88, 15.4), { from: -5, to: 44, top: false });
    both.walls(rect(8, 0, 16, 78), { from: -5, to: 44, top: false });
    ridge(kit, [-40, 0], [50, 0], 8.2, 44, 61);
    ridge(kit, [8, -38.6], [8, 38.6], 8.4, 44, 61);
    const apse = circle(50, 0, 8, 8, -Math.PI / 2).slice(0, 5);
    both.walls([...apse, [46, 8], [46, -8]], { from: -5, to: 44, top: false });
    for (let i = 0; i < 4; i++) {
      const [p, q] = [apse[i]!, apse[i + 1]!];
      kit.both(LEAD).facing(
        [
          [p[0], 44, p[1]],
          [q[0], 44, q[1]],
          [49.5, 61, 0],
        ],
        [p[0] + q[0] - 99, 12, p[1] + q[1]],
      );
      const a = -Math.PI / 2 + ((i + 0.5) * Math.PI) / 4;
      lancets(kit, [50 + Math.cos(a) * 7.4, 24, Math.sin(a) * 7.4], -a - Math.PI / 2, {
        wide: 3.4,
        high: 18,
        n: 1,
        apart: 0,
      });
    }
    // Aisles around it all, and a ring of chapels at the choir.
    for (const k of [-1, 1]) {
      both.walls(rect(-20, k * 15, 40, 15.4), { from: -5, to: 19.8 });
      both.walls(rect(33, k * 15, 34, 15.4), { from: -5, to: 19.8 });
      both.walls(rect(-20, k * 15, 40, 15.4), {
        from: 19.8,
        to: 22.4,
        into: rect(-20, k * 11, 40, 7),
      });
      both.walls(rect(33, k * 15, 34, 15.4), {
        from: 19.8,
        to: 22.4,
        into: rect(33, k * 11, 34, 7),
      });
    }
    const walk = circle(50, 0, 17, 14, -Math.PI / 2).slice(0, 8);
    both.walls([...walk, [48, 17], [48, -17]], { from: -5, to: 19.8 });
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + ((i + 0.5) * Math.PI) / 7;
      const [x, z] = [50 + Math.cos(a) * 17.5, Math.sin(a) * 17.5];
      both.walls(circle(x, z, 5.4, 8, a), { from: -5, to: 17.5, top: false });
      kit
        .both(LEAD)
        .walls(circle(x, z, 5.7, 8, a), { from: 17.5, to: 22.5, into: circle(x, z, 0.3, 8, a) });
      lancets(kit, [50 + Math.cos(a) * 22.5, 4, Math.sin(a) * 22.5], -a - Math.PI / 2, {
        wide: 2.4,
        high: 12,
        n: 1,
        apart: 0,
      });
    }
    // Flying buttresses: two outer piers and two rows of arches at every bay.
    const fly = (x: number, z: number, dx: number, dz: number, far: boolean): void => {
      const s = far ? kit.both(STONE) : kit.near(STONE);
      const [ix, iz, ox, oz] = [x + dx * 7.8, z + dz * 7.8, x + dx * 21.6, z + dz * 21.6];
      s.walls(rect(ox, oz, 2.4, 2.4), { from: 0, to: 33 });
      pinnacle(kit, [ox, 33, oz], 2, 12, far);
      const [mx, mz] = [x + dx * 14.4, z + dz * 14.4];
      s.walls(rect(mx, mz, 1.8, 1.8), { from: 18, to: 34 });
      pinnacle(kit, [mx, 34, mz], 1.6, 9);
      for (const y of [27, 36.5]) {
        kit.near(STONE).bar([ix, y + 5, iz], [mx, y, mz], 0.9, 1.3);
        kit.near(STONE).bar([mx, y - 1, mz], [ox, y - 5, oz], 0.9, 1.3);
      }
    };
    for (const k of [-1, 1]) {
      for (const [i, x] of [-36, -28.8, -21.6, -14.4, -7.2, 23, 30.2, 37.4, 44.6].entries()) {
        fly(x, 0, 0, k, i % 2 === 0);
        pinnacle(kit, [x, 44, k * 8], 1, 6);
      }
      for (const x of [-32.4, -25.2, -18, -10.8, -3.6, 19.4, 26.6, 33.8, 41]) {
        lancets(kit, [x, 24, k * 7.7], k > 0 ? Math.PI : 0, {
          wide: 4.6,
          high: 18,
          n: 1,
          apart: 0,
        });
        lancets(kit, [x, 4, k * 22.7], k > 0 ? Math.PI : 0, {
          wide: 4.4,
          high: 13,
          n: 1,
          apart: 0,
        });
        gablet(kit, [x, 17, k * 22.6], k > 0 ? Math.PI : 0, 5.6, 7);
      }
      // Fronts of the transept.
      const front = k > 0 ? Math.PI : 0;
      lancets(kit, [8, 22, k * 39], front, { wide: 8.4, high: 20, n: 1, apart: 0 });
      gablet(kit, [8, 44, k * 39], front, 16, 17);
      for (const dx of [-5, 0, 5]) {
        placed(kit.near("black"), [8 + dx, 0.2, k * 39], front, (s) =>
          s.facing(
            arch(0, 0, 3, 5.5, 8, 3).map(([a, b]): V3 => [a, b, -0.2]),
            [0, 0, -1],
          ),
        );
        gablet(kit, [8 + dx, 8, k * 39], front, 5, 8);
      }
      for (const sx of [-1, 1]) {
        both.walls(rect(8 + sx * 9, k * 38, 3.4, 3.4), { from: -5, to: 48 });
        pinnacle(kit, [8 + sx * 9, 48, k * 38], 3, 19, true);
        for (const z of [26, 32.5])
          lancets(kit, [8 + sx * 8, 22, k * z], sx > 0 ? -Math.PI / 2 : Math.PI / 2, {
            wide: 4,
            high: 19,
            n: 1,
            apart: 0,
          });
      }
    }
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 7;
      fly(50, 0, Math.cos(a), Math.sin(a), i % 2 === 0);
    }
    // The little tower over the crossing, with a star on top.
    kit.both(LEAD).walls(circle(8, 0, 4, 8), { from: 56, to: 72 });
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      pinnacle(kit, [8 + Math.cos(a) * 4, 68, Math.sin(a) * 4], 0.7, 9);
    }
    kit.both(LEAD).walls(circle(8, 0, 3.4, 8), { from: 72, to: 107, into: circle(8, 0, 0.12, 8) });
    kit.near("gold").lathe(
      [8, 106.5, 0],
      [
        [0, 0.1],
        [0.8, 1],
        [1.6, 0.1],
      ],
      6,
    );
    kit.solid([-40, 30, 0], [58, 30, 0], 16, 62, 3);
    kit.solid([8, 30, -39], [8, 30, 39], 16, 62, 3);
    kit.solid([-40, 9, 0], [72, 9, 0], 45, 20, 3);
    kit.solid([8, 60, 0], [8, 107, 0], 5, 5, 3);
  },
};
