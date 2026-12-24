/** What the power houses share: arched windows, fans, transformers, lattice masts, platforms round a stack. */
import { arch, type P2, type V3 } from "@vektor/shell/shape";
import { type Kit, type Moving, turned } from "../kit/model";
import { circle, railing, ring } from "../kit/parts";
import type { StuffName } from "../kit/stuffs";

/** A tall window with a round head in a stone frame; middle of its sill, `yaw` 0 looks to the road. */
export function archWindow(
  kit: Kit,
  at: V3,
  wide: number,
  high: number,
  yaw = 0,
  /** A dark slot at the far level: not on walls that are few pixels from there. */
  seen = true,
): void {
  kit.at(at, yaw, (k) => {
    const spring = high - wide / 2;
    const hole = arch(0, 0, wide, spring, high, 5);
    k.near("glassWarm").facing(
      hole.map(([x, y]): V3 => [x, y, -0.04]),
      [0, 0, -1],
    );
    k.near("stone").plate(
      arch(0, -0.15, wide + 0.55, spring + 0.15, high + 0.3, 5),
      [hole],
      [0, 0, -0.1],
      [1, 0, 0],
      [0, 1, 0],
      0.22,
    );
    k.near("stone").box([0, -0.28, -0.18], [wide + 0.8, 0.26, 0.4]);
    k.fine("steelDark").box([0, high / 2 - 0.05, -0.09], [0.1, high - 0.1, 0.06], false);
    for (let y = 1.6; y < spring + 0.2; y += 1.6)
      k.fine("steelDark").box([0, y, -0.09], [wide, 0.08, 0.06]);
    // Seen from afar: a dark slot, so that the wall keeps its rhythm.
    if (!seen) return;
    k.far("glass").facing(
      [
        [-wide / 2, 0, -0.05],
        [wide / 2, 0, -0.05],
        [wide / 2, high - 0.3, -0.05],
        [-wide / 2, high - 0.3, -0.05],
      ],
      [0, 0, -1],
    );
  });
}

/** A round window: rose of the cathedral. Faces -z. */
export function roundWindow(kit: Kit, [x, y, z]: V3, r: number): void {
  const n = 16;
  const at = (a: number, q: number, dz: number): V3 => [
    x + Math.cos(a) * q,
    y + Math.sin(a) * q,
    z + dz,
  ];
  const turn = (i: number): number => (i / n) * Math.PI * 2;
  kit.near("glassWarm").facing(
    Array.from({ length: n }, (_, i) => at(turn(i), r, -0.04)),
    [0, 0, -1],
  );
  const circleOf = (q: number): P2[] => circle(0, 0, q, n);
  kit
    .near("stone")
    .plate(circleOf(r + 0.45), [circleOf(r)], [x, y, z - 0.12], [1, 0, 0], [0, 1, 0], 0.26);
  for (let i = 0; i < 8; i++)
    kit.fine("stone").bar(at(turn(i * 2), 0.3, -0.1), at(turn(i * 2), r, -0.1), 0.1, 0.1);
  kit.near("teal").facing(
    Array.from({ length: 8 }, (_, i) => at(turn(i * 2), r * 0.28, -0.15)),
    [0, 0, -1],
  );
  kit.far("glass").facing(
    Array.from({ length: 6 }, (_, i) => at((i / 6) * Math.PI * 2, r, -0.05)),
    [0, 0, -1],
  );
}

/** The shroud of a fan that lies flat; its blades are `fanBlades`. */
export function shroud(kit: Kit, at: V3, r: number, stuff: StuffName = "steelWhite"): void {
  kit.near(stuff).lathe(
    at,
    [
      [0, r + 0.12],
      [0.45, r + 0.12],
      [0.45, r],
      [0.05, r - 0.03],
    ],
    16,
  );
  kit.near("black").flat(circle(at[0], at[2], r, 16), at[1] + 0.04);
  for (const a of [0, Math.PI / 2])
    kit.fine("lineDark").line(
      [
        [at[0] - Math.cos(a) * r, at[1] + 0.5, at[2] - Math.sin(a) * r],
        [at[0] + Math.cos(a) * r, at[1] + 0.5, at[2] + Math.sin(a) * r],
      ],
      0.025,
    );
}
export const fanBlades = ([x, y, z]: V3, r: number, speed: number, phase = 0): Moving => ({
  build(kit) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const at = (b: number, q: number, h: number): V3 => [
        x + Math.cos(b) * q,
        y + 0.2 + h,
        z + Math.sin(b) * q,
      ];
      kit
        .near("zinc")
        .facing(
          [
            at(a, 0.15, 0),
            at(a, r * 0.94, 0),
            at(a + 0.62, r * 0.94, 0.14),
            at(a + 0.4, 0.15, 0.08),
          ],
          [0, 1, 0],
        );
    }
    kit.near("teal").lathe(
      [x, y + 0.15, z],
      [
        [0, r * 0.2],
        [0.18, r * 0.16],
        [0.25, 0.01],
      ],
      8,
    );
  },
  move(m, now) {
    turned(m, "y", now.time * speed + now.seed * 6.28 + phase, [x, y, z]);
  },
});

/** A transformer on its pad, long side along x, with three bushings. Returns nothing: their tops are at y 4.6. */
export function transformer(kit: Kit, [x, y, z]: V3): void {
  kit.near("concrete").box([x, y + 0.15, z], [5, 0.3, 3.6], false);
  kit.near("steelGreen").box([x, y + 1.65, z], [3.2, 2.7, 1.8], false);
  kit.far("steelGreen").box([x, y + 1.6, z], [3.6, 3.2, 2.6], false);
  for (const s of [-1, 1])
    for (let i = 0; i < 6; i++)
      kit.near("steelDark").box([x - 1.25 + i * 0.5, y + 1.6, z + s * 1.2], [0.14, 2.1, 0.55]);
  kit.near("steel").pipe(
    [
      [x - 1.4, y + 3.4, z + 0.55],
      [x + 1.4, y + 3.4, z + 0.55],
    ],
    0.36,
    8,
  );
  for (const e of [-1.4, 1.4]) kit.near("steel").box([x + e, y + 3.4, z + 0.55], [0.1, 0.8, 0.8]);
  for (const dx of [-1, 0, 1])
    kit.near("white").lathe(
      [x + dx, y + 3, z - 0.3],
      [
        [0, 0.24],
        [0.3, 0.14],
        [0.45, 0.24],
        [0.65, 0.12],
        [0.8, 0.22],
        [1, 0.1],
        [1.6, 0.05],
      ],
      7,
    );
}

/** A square lattice mast, `wide` at the foot, half at the top. */
export function lattice(kit: Kit, [x, y, z]: V3, wide: number, high: number): void {
  const at = (i: number, t: number): V3 => {
    const h = (wide / 2) * (1 - 0.5 * t);
    return [x + (i === 1 || i === 2 ? h : -h), y + t * high, z + (i > 1 ? h : -h)];
  };
  const bays = Math.round(high / 2.2);
  const s = kit.near("lineGrey");
  for (let i = 0; i < 4; i++) {
    s.line([at(i, 0), at(i, 1)], 0.09);
    for (let k = 0; k < bays; k++) {
      const [a, b] = [k / bays, (k + 1) / bays];
      s.line([at(i, a), at((i + 1) % 4, b)], 0.04, 2);
      kit.fine("lineGrey").line([at(i, b), at((i + 1) % 4, b)], 0.035);
    }
    if (i % 2 === 0) kit.far("lineGrey").line([at(i, 0), at(i, 1)], 0.1);
  }
}

/** A round gallery with a railing about a stack of radius `r`. */
export function gallery(kit: Kit, [x, y, z]: V3, r: number, wide = 0.9, n = 16): void {
  kit.near("steelDark").lathe(
    [x, y, z],
    [
      [0, r - 0.05],
      [0, r + wide],
      [0.16, r + wide],
      [0.16, r - 0.05],
    ],
    n,
  );
  railing(kit, ring(circle(x, z, r + wide - 0.06, n), y + 0.16), 1.05, "lineGrey", 1.2);
}

/** A wire that sags from a to b. */
export function wire(kit: Kit, a: V3, b: V3, sag = 0.6): void {
  kit.near("lineDark").line(
    Array.from({ length: 7 }, (_, i): V3 => {
      const t = i / 6;
      return [
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t),
        a[2] + (b[2] - a[2]) * t,
      ];
    }),
    0.035,
  );
}
