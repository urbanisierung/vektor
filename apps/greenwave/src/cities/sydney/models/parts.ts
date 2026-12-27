/** What the sandstone houses of Sydney share. */
import type { Kit } from "@vektor/hudson/landmarks/model";
import type { V3 } from "@vektor/shell";
import { arch, circle, type P2, rect } from "@vektor/shell/shape";

type Stuff = Parameters<Kit["near"]>[0];

/** From a to b on the ground, the outside to the left of the way: windows in rows with lintels, sills and pilasters between them. */
export function front(
  kit: Kit,
  a: P2,
  b: P2,
  o: {
    from: number;
    storeys: readonly number[];
    bay: number;
    /** Round heads in these storeys. */
    round?: readonly number[];
    stone?: Stuff;
    trim?: Stuff;
    /** Share of windows with light. */
    lit?: number;
  },
): void {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  const [nx, nz] = [uz, -ux];
  const n = Math.max(1, Math.round(long / o.bay));
  const bay = long / n;
  const trim = kit.near(o.trim ?? "floodSandstoneBright");
  const at = (s: number, y: number, out: number): V3 => [
    a[0] + ux * s + nx * out,
    y,
    a[1] + uz * s + nz * out,
  ];
  const bar = (s: number, t: number, y: number, thick: number, deep: number): void => {
    trim.bar(at(s, y, deep / 2), at(t, y, deep / 2), deep, thick, true);
  };
  let y = o.from;
  o.storeys.forEach((high, k) => {
    const round = o.round?.includes(k) ?? false;
    const [w, foot, top] = [bay * 0.27, y + high * 0.2, y + high * (round ? 0.86 : 0.78)];
    for (let i = 0; i < n; i++) {
      const s = bay * (i + 0.5);
      const chance = Math.abs(Math.sin(i * 12.9 + k * 78.2 + long) * 4375.8) % 1;
      const shape = round
        ? arch(0, foot, w * 2, top - w, top, 4)
        : ([
            [w, foot],
            [w, top],
            [-w, top],
            [-w, foot],
          ] as P2[]);
      kit.near(chance < (o.lit ?? 0.35) ? "leadedAmber" : "glass").facing(
        shape.map(([u, v]) => at(s + u, v, 0.06)),
        [nx, 0, nz],
      );
      // Wooden bars before the glass.
      const wood = kit.near("black");
      wood.bar(at(s, foot, 0.1), at(s, top, 0.1), 0.1, 0.12);
      for (const t of [0.34, 0.68]) {
        const h = foot + (top - foot) * t;
        wood.bar(at(s - w, h, 0.1), at(s + w, h, 0.1), 0.1, 0.12, true);
      }
      bar(s - w * 1.3, s + w * 1.3, foot - 0.12, 0.24, 0.4);
      if (!round) bar(s - w * 1.3, s + w * 1.3, top + 0.2, 0.34, 0.4);
      else
        for (let j = 1; j < shape.length - 2; j++) {
          const [p, q] = [shape[j]!, shape[j + 1]!];
          trim.bar(
            at(s + p[0] * 1.12, p[1] + 0.1, 0.15),
            at(s + q[0] * 1.12, q[1] + 0.1, 0.15),
            0.3,
            0.26,
          );
        }
    }
    for (let i = 0; i <= n; i++)
      trim.bar(at(bay * i, y + 0.2, 0.14), at(bay * i, y + high - 0.4, 0.14), 0.28, bay * 0.13);
    bar(0, long, y + high - 0.2, 0.42, 0.65);
    y += high;
  });
}

/** `front` on all sides of a block, its walls, a balustrade. Returns its top. */
export function block(
  kit: Kit,
  [x, z, w, d]: readonly [number, number, number, number],
  o: Parameters<typeof front>[3] & { roof?: Stuff },
): number {
  const top = o.from + o.storeys.reduce((n, h) => n + h, 0);
  const stone = o.stone ?? "floodSandstoneDim";
  kit.near(stone).walls(rect(x, z, w, d), { from: o.from - 6, to: top, top: false });
  kit.near(o.roof ?? "roof").flat(rect(x, z, w, d), top);
  kit.far(stone).walls(rect(x, z, w, d), { from: o.from - 6, to: top });
  const c = rect(x, z, w, d);
  for (let i = 0; i < 4; i++) front(kit, c[i]!, c[(i + 1) % 4]!, o);
  for (let i = 0; i < 4; i++) {
    const [a, b] = [c[i]!, c[(i + 1) % 4]!];
    kit
      .near(o.trim ?? "floodSandstoneBright")
      .bar([a[0], top + 1.05, a[1]], [b[0], top + 1.05, b[1]], 0.4, 0.25, true);
    kit.near(stone).bar([a[0], top + 0.45, a[1]], [b[0], top + 0.45, b[1]], 0.25, 0.9);
  }
  return top;
}

/** A dome with ribs and a lantern. */
export function dome(
  kit: Kit,
  [x, y, z]: V3,
  r: number,
  high: number,
  stuff: Stuff,
  rib: Stuff,
): void {
  const curve = Array.from({ length: 9 }, (_, i): P2 => {
    const a = (i / 8) * Math.PI * 0.47;
    return [Math.sin(a) * high, Math.cos(a) * r];
  });
  kit.near(stuff).lathe([x, y, z], curve, 24);
  kit.far(stuff).lathe(
    [x, y, z],
    curve.filter((_, i) => i % 2 === 0),
    10,
  );
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    kit.near(rib).bars(
      curve.map(([h, q]): V3 => [
        x + Math.cos(a) * (q + 0.08),
        y + h,
        z + Math.sin(a) * (q + 0.08),
      ]),
      r * 0.05,
    );
  }
  const top = y + curve.at(-1)![0];
  const s = r * 0.17;
  for (const [cx, cz] of circle(x, z, s, 6))
    kit.near(rib).box([cx, top + s * 1.5, cz], [s * 0.3, s * 3, s * 0.3]);
  kit.near("lampWarm").walls(circle(x, z, s * 0.6, 6), { from: top, to: top + s * 2.9 });
  kit.near(stuff).lathe(
    [x, top + s * 3, z],
    [
      [0, s * 1.4],
      [s * 0.9, s],
      [s * 1.5, s * 0.25],
      [s * 4, 0.03],
    ],
    10,
  );
}

/** Four faces of a clock, lit, `r` large, on a tower `w` wide. */
export function clocks(kit: Kit, [x, y, z]: V3, w: number, r: number): void {
  for (const [nx, nz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const) {
    const at = (u: number, v: number, out: number): V3 => [
      x + nx * (w / 2 + out) + nz * u,
      y + v,
      z + nz * (w / 2 + out) - nx * u,
    ];
    kit.near("floodWhite").facing(
      circle(0, 0, r, 20).map(([u, v]) => at(u, v, 0.1)),
      [nx, 0, nz],
    );
    const ring = circle(0, 0, r * 1.08, 20);
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % 20]!;
      kit.near("floodSandstoneBright").bar(at(...p, 0.12), at(...q, 0.12), 0.24, 0.24);
    });
    for (const [u, v, thick] of [
      [r * 0.5, r * 0.26, 0.16],
      [-r * 0.16, r * 0.78, 0.11],
    ] as const)
      kit.near("black").bar(at(0, 0, 0.17), at(u, v, 0.17), thick, thick);
    for (let i = 0; i < 12; i++) {
      const [c, s] = [Math.cos((i / 6) * Math.PI), Math.sin((i / 6) * Math.PI)];
      kit
        .near("black")
        .bar(at(c * r * 0.8, s * r * 0.8, 0.13), at(c * r * 0.94, s * r * 0.94, 0.13), 0.09, 0.09);
    }
  }
}
