/**
 * The Escapement: a tower clock that stands on four feet. It moves on the beat: an escape wheel for a halo, the
 * anchor for shoulders, a long pendulum, and two arms that hold the hands of a clock.
 */
import { FoeAct } from "@vektor/longshadow-wasm";
import type { Mesher, V3 } from "@vektor/shell";
import type { Pose, State } from "./puppet";
import type { Kit, Machine } from "./rig";
import { from, rivet, slim, smooth } from "./roller";
import {
  beam as timber,
  chain,
  curve,
  ring,
  rod,
  spring,
  straw,
  turned,
  weight,
  wheel,
} from "./shapes";

const [sin, cos, abs, min, max, floor, exp, atan2, PI] = [
  Math.sin,
  Math.cos,
  Math.abs,
  Math.min,
  Math.max,
  Math.floor,
  Math.exp,
  Math.atan2,
  Math.PI,
];
const SIDES = [-1, 1] as const;

const DECK: V3 = [0, 0.6, 0];
const WHEEL: V3 = [0, 4.55, -0.1];
const TEETH = 15;
const ANCHOR: V3 = [0, 6.05, -0.15];
const PENDULUM: V3 = [0, 5.95, -0.45];
const LONG = 4.6; // pendulum, to the middle of the bob
const UPPER = 2.0;
const FORE = 1.95;
const SHOULDER = { x: 1.2, y: 3.9, z: -0.86 };
/** Where the hands are held in the pose it is built in, and their depth. */
const HELD = { x: 2.0, y: 3.7 };
const DEPTH = [-1.16, -1.04] as const; // minute, hour

/** Elbow of an arm in the plane of the dial: angles of both halves from the x axis, the elbow outwards. */
const ELBOW = new Float64Array(2);
function solve(side: number, x: number, y: number): void {
  const [dx, dy] = [x - side * SHOULDER.x, y - SHOULDER.y];
  const d = max(abs(UPPER - FORE) + 0.05, min(Math.hypot(dx, dy), UPPER + FORE - 0.01));
  const way = atan2(dy, dx);
  const off = Math.acos((UPPER * UPPER + d * d - FORE * FORE) / (2 * UPPER * d));
  const first = way + (cos(way + off) * side > cos(way - off) * side ? off : -off);
  ELBOW[0] = first;
  ELBOW[1] = atan2(dy - UPPER * sin(first), dx - UPPER * cos(first));
}
const elbow = (side: number): V3 => {
  solve(side, side * HELD.x, HELD.y);
  return [
    side * SHOULDER.x + UPPER * cos(ELBOW[0]!),
    SHOULDER.y + UPPER * sin(ELBOW[0]!),
    SHOULDER.z,
  ];
};
const wrap = (a: number): number => a - Math.round(a / (2 * PI)) * 2 * PI;

/** A flat plate with the outline `points` (x, y), between two depths. */
function prism(m: Mesher, points: readonly (readonly [number, number])[], thick: number, z = 0) {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const [a, b] = [points[i]!, points[(i + 1) % points.length]!];
    area += a[0] * b[1] - b[0] * a[1];
  }
  const list = area < 0 ? points.toReversed() : points;
  const rows = [z - thick / 2, z + thick / 2].map((d) => list.map(([x, y]): V3 => [x, y, d]));
  m.grid(rows, true);
  m.face(rows[0]!, [0, 0, -1]);
  m.face(rows[1]!, [0, 0, 1]);
}

const c = (x: number, y: number, z: number): V3 => from([0, 6.2, 0], x, y, z);
const part = (v: V3, q: number): V3 => [v[0] * q, v[1] * q, v[2] * q];
export const escapement: Machine = {
  build(k: Kit): void {
    const { fine } = k;
    const n = (a: number, b: number): number => (fine ? a : b);
    const beam = fine ? timber : slim;
    k.bone("base", null, DECK);
    // Four feet and the ring first: where "turn" stands in this list decides that the frame lands flat.
    const feet = ["footA", "footB", "footC", "footD"];
    for (const [i, name] of feet.entries())
      k.bone(name, "base", [i < 2 ? -1.32 : 1.32, 0.3, i % 2 ? 1.17 : -1.17]);
    k.bone("ring", "base", [0, 0.57, 0]);
    k.bone("turn", "base", DECK, true);
    k.bone("crown", "turn", [0, 6.2, 0], true);
    k.bone("wheel", "turn", WHEEL, true);
    k.bone("anchor", "turn", ANCHOR, true);
    k.bone("pendulum", "turn", PENDULUM, true);
    for (const s of SIDES) {
      const name = s < 0 ? "L" : "R";
      k.bone(`gear${name}`, "turn", [s * 1.42, 2.15, 0.3], true);
      k.bone(`pinion${name}`, "turn", [s * 1.42, 3.33, 0.3]);
      const e = elbow(s);
      k.bone(`upper${name}`, "turn", [s * SHOULDER.x, SHOULDER.y, SHOULDER.z], true);
      k.bone(`fore${name}`, `upper${name}`, e, true);
    }
    k.bone("minute", "turn", [-HELD.x, HELD.y, DEPTH[0]], true);
    k.bone("hour", "turn", [HELD.x, HELD.y, DEPTH[1]], true);
    k.bone("weight", "turn", [0, 3.0, 0.62]);
    k.hang("weight");

    // Four feet that never move, and the table that the works turn on.
    for (const x of SIDES)
      for (const z of SIDES) {
        const foot = feet[(x > 0 ? 2 : 0) + (z > 0 ? 1 : 0)]!;
        const f = (px: number, py: number, pz: number): V3 =>
          from([x * 1.32, 0.3, z * 1.17], px, py + 0.6, pz);
        k.part("base", "ash", (m) =>
          beam(m, [x * 0.45, -0.02, z * 0.4], [x * 1.3, -0.3, z * 1.15], 0.26, 0.3, {
            taper: 0.7,
            bevel: 0.05,
          }),
        );
        k.part(foot, "bronze", (m) => {
          turned(
            m,
            f(x * 1.32, -0.6, z * 1.17),
            [0, 1, 0],
            [
              [0, 0],
              [0, 0.34],
              [0.08, 0.34],
              [0.2, 0.2],
              [0.38, 0.17],
              [0.44, 0],
            ],
            n(12, 6),
          );
          for (const a of fine ? [-0.5, 0, 0.5] : [0]) {
            const way = atan2(z, x) + a;
            beam(
              m,
              f(x * 1.32 + cos(way) * 0.22, -0.52, z * 1.17 + sin(way) * 0.22),
              f(x * 1.32 + cos(way) * 0.55, -0.56, z * 1.17 + sin(way) * 0.55),
              0.14,
              0.09,
              { taper: 0.4 },
            );
          }
        });
      }
    k.part("base", "iron", (m) => {
      turned(
        m,
        [0, -0.3, 0],
        [0, 1, 0],
        [
          [0, 0],
          [0, 0.55],
          [0.1, 0.62],
          [0.16, 0.35],
          [0.3, 0.35],
          [0.3, 0],
        ],
        n(16, 8),
      );
    });
    k.part("base", "bronze", (m) =>
      ring(m, [0, -0.03, 0], [0, 1, 0], 0.5, 1.0, 0.12, n(44, 0), n(20, 12)),
    );

    // The frame: a deck, four pillars with finials, rails.
    const t = (x: number, y: number, z: number): V3 => from(DECK, x, y, z);
    k.part("turn", "iron", (m) => {
      for (const x of SIDES) {
        beam(m, t(x * 1.08, 0.62, -0.8), t(x * 1.08, 0.62, 0.8), 0.2, 0.16);
        beam(m, t(x * 1.08, 2.15, -0.72), t(x * 1.08, 2.15, 0.72), 0.1, 0.12);
        beam(m, t(x * 1.08, 5.1, -0.72), t(x * 1.08, 5.1, 0.72), 0.08, 0.1);
        // Struts that lean in, like the legs of a clock's frame.
        beam(m, t(x * 1.05, 0.7, 0.74), t(x * 0.2, 2.1, 0.74), 0.09, 0.09);
      }
      for (const z of [-0.74, 0.74]) beam(m, t(-1.12, 0.64, z), t(1.12, 0.64, z), 0.16, 0.14);
      for (const y of [2.15, 3.9]) beam(m, t(-1.1, y, 0.74), t(1.1, y, 0.74), 0.12, 0.15);
      beam(m, t(-1.1, 4.55, 0.4), t(1.1, 4.55, 0.4), 0.1, 0.18);
      rod(m, t(-1.62, 2.15, 0.3), t(1.62, 2.15, 0.3), 0.07, n(10, 4));
      rod(m, t(-1.55, 3.33, 0.3), t(1.55, 3.33, 0.3), 0.05, n(8, 4));
      rod(m, t(0, 4.55, -0.2), t(0, 4.55, 0.5), 0.09, n(10, 4));
      // Shoulders of the arms.
      for (const x of SIDES) rod(m, t(x * 1.2, 3.9, -0.95), t(x * 1.05, 3.9, -0.7), 0.13, n(10, 5));
    });
    for (const x of SIDES)
      for (const z of [-0.74, 0.74]) {
        k.part("turn", "iron", (m) =>
          turned(
            m,
            t(x * 1.08, 0.6, z),
            [0, 1, 0],
            fine
              ? [
                  [0, 0],
                  [0, 0.17],
                  [0.2, 0.17],
                  [0.27, 0.1],
                  [1.45, 0.085],
                  [1.52, 0.13],
                  [1.62, 0.085],
                  [3.2, 0.075],
                  [3.27, 0.14],
                  [3.37, 0.075],
                  [5.45, 0.065],
                  [5.55, 0.15],
                  [5.7, 0.15],
                  [5.7, 0],
                ]
              : [
                  [0, 0],
                  [0, 0.12],
                  [5.7, 0.09],
                  [5.7, 0],
                ],
            n(8, 4),
          ),
        );
        k.part("crown", "bronze", (m) =>
          turned(
            m,
            from([0, 6.2, 0], x * 1.08, 6.3, z),
            [0, 1, 0],
            [
              [0, 0],
              [0, 0.1],
              [0.08, 0.06],
              [0.16, 0.14],
              [0.27, 0.15],
              [0.38, 0.05],
              [0.46, 0.07],
              [0.52, 0.03],
              [0.72, 0],
            ],
            n(10, 4),
          ),
        );
      }
    // The crown: rails and two bows that carry the anchor.
    k.part("crown", "iron", (m) => {
      for (const x of SIDES) beam(m, c(x * 1.08, 6.3, -0.78), c(x * 1.08, 6.3, 0.78), 0.12, 0.12);
      for (const z of [-0.74, 0.74]) {
        const bow = curve(
          [c(-1.08, 6.3, z), c(-0.62, 6.45, z), c(0, 6.74, z), c(0.62, 6.45, z), c(1.08, 6.3, z)],
          n(4, 1),
        );
        for (let i = 0; i + 1 < bow.length; i++) beam(m, bow[i]!, bow[i + 1]!, 0.09, 0.11);
      }
      beam(m, c(0, 6.7, -0.76), c(0, 6.7, 0.76), 0.1, 0.1);
      rod(m, c(0, 6.05, -0.55), c(0, 6.05, 0.5), 0.06, n(8, 4));
      beam(m, c(0, 6.05, 0.45), c(0, 6.72, 0.45), 0.1, 0.1);
    });
    k.part("crown", "bronze", (m) =>
      turned(
        m,
        c(0, 6.7, 0),
        [0, 1, 0],
        [
          [0, 0],
          [0, 0.12],
          [0.12, 0.05],
          [0.2, 0.11],
          [0.3, 0],
        ],
        n(12, 5),
      ),
    );
    if (fine) {
      k.part("crown", "straw", (m) => straw(m, c(-0.95, 6.42, 0.55), 0.3, 80, 11));
      k.part("turn", "iron", (m) => {
        for (const x of SIDES)
          chain(m, [t(x * 1.1, 6.1, 0.74), t(x * 0.95, 4.6, 0.8), t(x * 0.45, 4.0, 0.82)], 0.14);
        spring(m, t(0.6, 0.75, 0.55), t(0.6, 2.05, 0.55), 0.15, 8, 0.03);
      });
      k.part("turn", "bronze", (m) => {
        for (const x of SIDES)
          for (const y of [2.15, 3.9])
            for (const z of [-0.74, 0.74]) rivet(m, t(x * 1.19, y, z), [x, 0, 0], 0.045);
      });
    }
    k.part("turn", "bronze", (m) => {
      // The drum of the rope, low at the back.
      turned(
        m,
        t(-0.65, 1.25, 0.42),
        [1, 0, 0],
        [
          [0, 0],
          [0, 0.5],
          [0.1, 0.5],
          [0.1, 0.34],
          [1.2, 0.34],
          [1.2, 0.5],
          [1.3, 0.5],
          [1.3, 0],
        ],
        n(16, 6),
      );
    });
    k.part("turn", "rope", (m) => m.pipe([t(0, 1.5, 0.65), t(0, 3.05, 0.62)], 0.035, n(5, 3)));
    k.part("weight", "iron", (m) => weight(m, [0, 0.05, 0], 0.24, 0.8, n(14, 6)));

    // The escape wheel: hooked teeth on a thin rim, crossed out.
    k.part("wheel", "bronze", (m) => {
      ring(m, [0, 0, 0], [0, 0, 1], 0.82, 0.98, 0.13, 0, n(30, 15));
      for (let i = 0; i < TEETH; i++) {
        const a = (i / TEETH) * PI * 2;
        const at = (q: number, b: number): [number, number] => [cos(a + b) * q, sin(a + b) * q];
        prism(
          m,
          fine
            ? [at(0.95, -0.15), at(1.12, 0.02), at(1.34, 0.2), at(1.05, 0.14), at(0.95, 0.1)]
            : [at(0.95, -0.15), at(1.34, 0.2), at(0.95, 0.1)],
          0.09,
        );
      }
      turned(
        m,
        [0, 0, -0.14],
        [0, 0, 1],
        [
          [0, 0],
          [0, 0.16],
          [0.06, 0.24],
          [0.22, 0.24],
          [0.28, 0],
        ],
        n(14, 6),
      );
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * PI * 2 + 0.3;
        const at = (q: number, b: number): V3 => [cos(a + b) * q, sin(a + b) * q, 0];
        for (const s of SIDES) {
          beam(m, at(0.2, s * 0.3), at(0.55, s * 0.07), 0.05, 0.08, { up: [0, 0, 1] });
          beam(m, at(0.55, s * 0.07), at(0.86, s * 0.14), 0.05, 0.08, { up: [0, 0, 1] });
        }
      }
    });

    // The anchor: two heavy limbs out and down to the steel pallets.
    const a = (x: number, y: number, z = 0): [number, number] => [x - ANCHOR[0] + z, y - ANCHOR[1]];
    for (const s of SIDES) {
      k.part("anchor", "bronze", (m) => {
        const outer = [
          a(0, 6.34),
          a(s * 0.6, 6.42),
          a(s * 1.25, 6.22),
          a(s * 1.62, 5.82),
          a(s * 1.5, 5.3),
          a(s * 1.05, 5.02),
        ];
        const inner = [
          a(0, 5.9),
          a(s * 0.55, 6.08),
          a(s * 1.02, 5.98),
          a(s * 1.28, 5.74),
          a(s * 1.22, 5.48),
          a(s * 0.9, 5.28),
        ];
        for (let i = 0; i + 1 < outer.length; i++)
          prism(m, [outer[i]!, outer[i + 1]!, inner[i + 1]!, inner[i]!], 0.16);
        if (fine)
          for (let i = 1; i < 5; i++) {
            const p: V3 = [
              (outer[i]![0] + inner[i]![0]) / 2,
              (outer[i]![1] + inner[i]![1]) / 2,
              -0.08,
            ];
            rivet(m, p, [0, 0, -1], 0.05);
          }
      });
      k.part("anchor", "iron", (m) =>
        prism(m, [a(s * 1.08, 5.08), a(s * 0.72, 4.95), a(s * 0.84, 5.32), a(s * 0.95, 5.3)], 0.2),
      );
    }
    k.part("anchor", "iron", (m) =>
      turned(
        m,
        [0, 0, -0.2],
        [0, 0, 1],
        [
          [0, 0],
          [0, 0.2],
          [0.1, 0.27],
          [0.3, 0.27],
          [0.4, 0],
        ],
        n(14, 6),
      ),
    );

    // The pendulum: a gridiron of rods and a great lens of bronze.
    k.part("pendulum", "iron", (m) => {
      for (const x of [-0.14, 0.14]) rod(m, [x, -0.3, 0], [x, -LONG + 0.5, 0], 0.035, n(8, 4));
      for (const y of [-0.3, -1.5, -2.7, -LONG + 0.62])
        beam(m, [-0.22, y, 0], [0.22, y, 0], 0.09, 0.1);
      rod(m, [0, 0.05, 0], [0, -LONG - 0.75, 0], 0.028, n(6, 4));
    });
    k.part(
      "pendulum",
      "bronze",
      (m) => {
        turned(
          m,
          [0, -LONG, -0.22],
          [0, 0, 1],
          fine
            ? [
                [0, 0],
                [0.03, 0.2],
                [0.1, 0.5],
                [0.17, 0.66],
                [0.27, 0.66],
                [0.34, 0.5],
                [0.41, 0.2],
                [0.44, 0],
              ]
            : [
                [0, 0],
                [0.17, 0.66],
                [0.27, 0.66],
                [0.44, 0],
              ],
          n(24, 10),
        );
        if (!fine) return;
        ring(m, [0, -LONG, -0.21], [0, 0, 1], 0.34, 0.39, 0.06, 0, 24);
        for (let i = 0; i < 12; i++) {
          const q = (i / 12) * PI * 2;
          rivet(m, [cos(q) * 0.57, -LONG + sin(q) * 0.57, -0.16], [0, 0, -1], 0.035);
        }
      },
      { crease: 25 },
    );
    k.part("pendulum", "bronze", (m) =>
      turned(
        m,
        [0, -LONG - 0.85, 0],
        [0, 1, 0],
        [
          [0, 0],
          [0.1, 0.09],
          [0.2, 0.06],
          [0.24, 0],
        ],
        n(8, 4),
      ),
    );

    // The great wheels either side, each with its pinion.
    for (const s of SIDES) {
      const name = s < 0 ? "L" : "R";
      k.part(`gear${name}`, "bronze", (m) =>
        wheel(m, [0, 0, 0], [1, 0, 0], 0.95, 0.14, {
          teeth: fine ? 40 : 0,
          spokes: n(6, 4),
          rim: 0.15,
          hub: 0.2,
          segments: 14,
        }),
      );
      k.part(`pinion${name}`, "iron", (m) =>
        wheel(m, [0, 0, 0], [1, 0, 0], 0.28, 0.2, {
          teeth: fine ? 12 : 0,
          spokes: 0,
          rim: 0.17,
          hub: 0.13,
          segments: 8,
        }),
      );

      // Arms: a timber above, two iron rods below.
      const e = elbow(s);
      const shoulder: V3 = [s * SHOULDER.x, SHOULDER.y, SHOULDER.z];
      const upper = from(shoulder, ...e);
      const wrist: V3 = [s * HELD.x, HELD.y, SHOULDER.z];
      const fore = from(e, ...wrist);
      k.part(`upper${name}`, "ash", (m) =>
        beam(m, [0, 0, 0], upper, 0.2, 0.28, { up: [0, 0, 1], taper: 0.75, bevel: 0.04 }),
      );
      k.part(`upper${name}`, "bronze", (m) => {
        for (const [at, r] of [
          [[0, 0, 0], 0.25],
          [upper, 0.19],
        ] as const)
          turned(
            m,
            [at[0], at[1], at[2] - 0.17],
            [0, 0, 1],
            [
              [0, 0],
              [0, r * 0.8],
              [0.04, r],
              [0.3, r],
              [0.34, r * 0.8],
              [0.34, 0],
            ],
            n(14, 6),
          );
        for (const q of [0.3, 0.68])
          beam(m, part(upper, q), part(upper, q + 0.07), 0.25, 0.31, { up: [0, 0, 1] });
      });
      k.part(`fore${name}`, "iron", (m) => {
        for (const z of [-0.09, 0.09])
          rod(m, [0, 0, z], [fore[0], fore[1], fore[2] + z], 0.05, n(8, 4));
        for (const q of [0.25, 0.5, 0.75]) {
          const p = part(fore, q);
          rod(m, [p[0], p[1], p[2] - 0.13], [p[0], p[1], p[2] + 0.13], 0.035, n(6, 3));
        }
        if (fine) spring(m, part(fore, 0.1), part(fore, 0.45), 0.075, 7, 0.018);
      });
      k.part(`fore${name}`, "bronze", (m) =>
        turned(
          m,
          [fore[0], fore[1], fore[2] - 0.2],
          [0, 0, 1],
          [
            [0, 0],
            [0, 0.13],
            [0.05, 0.16],
            [0.22, 0.16],
            [0.26, 0],
          ],
          n(12, 6),
        ),
      );
    }

    // The hands, built pointing up from where they are held.
    const boss = (bone: string, r: number): void =>
      k.part(bone, "bronze", (m) =>
        turned(
          m,
          [0, 0, -0.13],
          [0, 0, 1],
          [
            [0, 0],
            [0, r * 0.45],
            [0.05, r * 0.6],
            [0.07, r],
            [0.17, r],
            [0.2, 0],
          ],
          n(16, 8),
        ),
      );
    // Minute: a long pierced blade, a crescent for its tail.
    boss("minute", 0.3);
    k.part("minute", "iron", (m) => {
      for (const s of SIDES) {
        prism(
          m,
          [
            [s * 0.1, 0.2],
            [s * 0.19, 0.2],
            [s * 0.13, 3.55],
            [s * 0.06, 3.55],
          ],
          0.06,
        );
        // The barbs and the point.
        prism(
          m,
          [
            [s * 0.05, 3.7],
            [s * 0.42, 3.55],
            [s * 0.17, 4.15],
            [0, 5.0],
            [0, 4.2],
          ],
          0.05,
        );
        prism(
          m,
          [
            [s * 0.08, -0.2],
            [s * 0.15, -0.6],
            [s * 0.44, -0.82],
            [s * 0.52, -0.55],
            [s * 0.55, -0.98],
            [s * 0.24, -1.16],
            [0, -0.95],
            [0, -0.2],
          ],
          0.06,
        );
      }
      for (const y of [1.15, 2.35]) ring(m, [0, y, 0], [0, 0, 1], 0.14, 0.24, 0.055, 0, n(14, 8));
      ring(m, [0, 3.62, 0], [0, 0, 1], 0.07, 0.17, 0.06, 0, n(12, 6));
      rod(m, [0, 0.2, 0], [0, 3.5, 0], 0.022, n(6, 3));
    });
    k.part("minute", "bronze", (m) => {
      beam(m, [0, 3.75, -0.035], [0, 4.75, -0.035], 0.05, 0.02, { up: [0, 0, -1] });
      if (fine)
        for (const y of [0.5, 1.75, 3.0]) {
          beam(m, [-0.19, y, 0], [0.19, y, 0], 0.08, 0.09);
          rivet(m, [-0.13, y, -0.05], [0, 0, -1], 0.03);
          rivet(m, [0.13, y, -0.05], [0, 0, -1], 0.03);
        }
    });
    // Hour: short and broad, a heart pierced near the point.
    boss("hour", 0.36);
    k.part("hour", "iron", (m) => {
      prism(
        m,
        [
          [-0.13, 0.2],
          [0.13, 0.2],
          [0.08, 1.95],
          [-0.08, 1.95],
        ],
        0.09,
      );
      for (const s of SIDES) {
        const side = curve(
          [
            [0, 1.9, 0],
            [s * 0.48, 2.2, 0],
            [s * 0.52, 2.65, 0],
            [s * 0.2, 2.75, 0],
            [0, 2.55, 0],
          ],
          n(4, 1),
        );
        for (let i = 0; i + 1 < side.length; i++)
          beam(m, side[i]!, side[i + 1]!, 0.11, 0.08, { up: [0, 0, 1] });
        prism(
          m,
          [
            [0, 2.55],
            [s * 0.14, 2.72],
            [s * 0.27, 2.8],
            [0, 3.5],
          ],
          0.07,
        );
        prism(
          m,
          [
            [0, -0.2],
            [s * 0.11, -0.2],
            [s * 0.34, -0.72],
            [s * 0.16, -0.86],
            [0, -0.72],
          ],
          0.08,
        );
      }
    });
    k.part("hour", "bronze", (m) => {
      ring(m, [0, 0.95, 0], [0, 0, 1], 0.09, 0.19, 0.12, 0, n(12, 6));
      beam(m, [0, 2.78, -0.045], [0, 3.3, -0.045], 0.05, 0.02, { up: [0, 0, -1] });
    });
  },

  pose(p: Pose, s: State): void {
    // The beat: at rest between, a snap and a small recoil.
    const beat = floor(s.time);
    const t = s.time - beat;
    const snap = smooth(t / 0.14);
    const recoil = t > 0.14 && t < 0.34 ? sin(((t - 0.14) / 0.2) * PI) : 0;
    const side = beat % 2 ? 1 : -1;
    const tick = side * (2 * snap - 1);
    let ticks = beat + snap - 0.14 * recoil;
    // Wrists of the hands (x, y) and where they point: 0 up, positive to -x.
    let [mx, my, ma] = [-1.95, 3.6, 2.05 + 0.03 * ((beat % 8) + snap)];
    let [hx, hy, ha] = [1.95, 3.6, -2.35];
    let [yaw, swing, pull, drop, lift, sag] = [0, 0.13, 0, 0, 0, 0];
    let fall = 0; // the hour hand let go at the aim
    let tip = 0; // the hour hand turned over, radians
    let anchor = 0.13 * tick;
    p.rate = 9;
    switch (s.act) {
      case FoeAct.rest:
        break;
      case FoeAct.notice:
        // Ten past ten.
        [mx, my, ma] = [-2.0, 3.9, 0.95];
        [hx, hy, ha] = [2.0, 3.8, -1.05];
        swing = 0;
        anchor = 0;
        break;
      case FoeAct.walk:
      case FoeAct.chase:
      case FoeAct.search:
        yaw = s.act === FoeAct.search ? 0.28 * ((beat % 4 < 2 ? 1 : -1) * snap) : 0;
        [mx, my, ma] = [-2.4, 3.3, 1.75 + 0.07 * tick];
        [hx, hy, ha] = [2.3, 4.3, -0.8 + 0.07 * tick];
        break;
      case FoeAct.stagger: {
        const e = exp(-s.since * 1.6);
        yaw = 0.3 * sin(s.since * 11) * e;
        swing = 0.3;
        ticks -= floor(s.since * 8) * 0.5 * e;
        anchor = 0.3 * sin(s.since * 17) * e;
        [mx, my, ma] = [-2.3, 2.9, 2.0];
        [hx, hy, ha] = [2.3, 2.9, -2.1];
        sag = e;
        p.rate = 14;
        break;
      }
      case FoeAct.open:
      case FoeAct.drink:
        // The anchor is out: the wheel runs away and everything sags.
        ticks = s.time * 13;
        anchor = 0;
        lift = 1;
        sag = 1;
        swing = 0.04;
        [mx, my, ma] = [-1.8, 2.5, 2.05];
        [hx, hy, ha] = [1.7, 2.3, -2.3];
        p.rate = 5;
        break;
      case FoeAct.sleep:
        // Twenty to five.
        [mx, my, ma] = [-0.3, 3.9, -2.09];
        [hx, hy, ha] = [0.3, 3.9, 2.44];
        ticks = 0;
        swing = 0;
        anchor = 0.13;
        p.rate = 3;
        break;
      case FoeAct.move:
        swing = 0;
        if (s.move === "sweep") {
          [hx, hy, ha] = [1.6, 4.9, -0.35];
          const step = min(2, floor(s.done * 3));
          const back = (step + smooth((s.done * 3 - step) / 0.35)) / 3;
          if (s.stage === 0) {
            yaw = 1.15 * back;
            [mx, my, ma] = [-2.0 - back, 3.6 - 3.05 * back, 1.57];
            ticks = floor(s.done * 3) + beat;
            p.rate = 13;
          } else if (s.stage === 1) {
            // All the way round.
            yaw = 1.15 - 2 * PI * smooth(s.done);
            [mx, my, ma] = [-3.0, 0.55, 1.57];
            p.rate = 30;
          } else {
            const home = smooth(s.done * 1.4 - 0.4);
            yaw = 1.15 * (1 - home);
            [mx, my, ma] = [-3.0 + home, 0.55 + 3.0 * home, 1.57 + 0.5 * home];
            sag = 1 - home;
            p.rate = 7;
          }
        } else if (s.move === "drop") {
          yaw = atan2(-s.aim[0]!, -s.aim[2]!);
          [mx, my, ma] = [-2.3, 2.9, 2.0];
          if (s.stage === 0) {
            const up = smooth(s.done * 1.6);
            [hx, hy, ha] = [1.95 - 1.15 * up, 3.6 + 2.0 * up, -2.35 * (1 - up)];
            p.rate = 8;
          } else {
            const back = s.stage === 1 ? 0 : smooth(s.done * 1.5 - 0.5);
            [hx, hy, ha] = [0.8 + 1.15 * back, 5.6 - 2.0 * back, -2.35 * back];
            fall = 1 - back;
            tip = -PI * (1 - back);
            sag = fall * 0.6;
            p.rate = s.stage === 1 ? 34 : 9;
          }
        } else {
          // Ring: the bob up to the front, then down on the ground.
          [mx, my, ma] = [-2.6, 4.2, 1.2];
          [hx, hy, ha] = [2.6, 4.2, -1.2];
          if (s.stage === 0) {
            const step = min(3, floor(s.done * 4));
            pull = 1.3 * ((step + smooth((s.done * 4 - step) / 0.4)) / 4);
            lift = 0.15;
            p.rate = 12;
          } else if (s.stage === 1) {
            const q = s.done * 45;
            pull = 0.38 + (q > 6 ? 0.07 * sin(q) * exp(-(q - 6) * 0.12) : 0);
            drop = 1;
            sag = 0.5;
            p.rate = 32;
          } else {
            const back = smooth(s.done);
            pull = 0.38 * (1 - back);
            drop = 1 - smooth(s.done * 2);
            p.rate = 6;
          }
        }
        break;
    }
    const jolt = s.jolt * sin(s.time * 42);
    // Its feet are bolted to the floor.
    p.spin("base", 0, -s.yaw);
    p.spin("turn", 0, s.yaw + yaw + 0.02 * jolt, 0);
    p.spin("wheel", 0, 0, -ticks * ((PI * 2) / TEETH));
    p.spin("anchor", 0, 0, anchor + 0.08 * jolt);
    p.move("anchor", 0, lift * 0.42, -lift * 0.15);
    p.turn("anchor", 0, 0, lift * 0.35);
    p.spin("pendulum", 0, 0, -swing * tick + 0.05 * jolt);
    p.turn("pendulum", pull, 0, 0);
    p.move("pendulum", 0, -0.95 * drop, 0);
    p.move("crown", 0, -0.08 * sag, 0);
    p.turn("crown", 0.02 * jolt, 0, -0.04 * sag);
    for (const [gear, pinion, way] of [GEARS_L, GEARS_R]) {
      p.spin(gear, way * ticks * 0.11, 0, 0);
      p.spin(pinion, -way * ticks * 0.37, 0, 0);
    }
    p.move("weight", 0, -0.7 * sag + 0.25 * sin(s.time * 0.1), 0);

    for (let i = 0; i < 2; i++) {
      const way = i ? 1 : -1;
      const x = i ? hx : mx;
      const y = (i ? hy : my) - (i && fall ? 0 : 0.06 * sag);
      // As built.
      solve(way, way * HELD.x, HELD.y);
      const [first, second] = [ELBOW[0]!, ELBOW[1]!];
      solve(way, x, y);
      const one = wrap(ELBOW[0]! - first);
      p.turn(i ? "upperR" : "upperL", 0, 0, one);
      p.turn(i ? "foreR" : "foreL", 0, 0, wrap(ELBOW[1]! - second - one));
      // The wrist as far as the arm gets there.
      const wx = way * SHOULDER.x + UPPER * cos(ELBOW[0]!) + FORE * cos(ELBOW[1]!);
      const wy = SHOULDER.y + UPPER * sin(ELBOW[0]!) + FORE * sin(ELBOW[1]!);
      if (i === 0) {
        p.move("minute", wx + HELD.x, wy - HELD.y, 0);
        p.turn("minute", 0, 0, ma + 0.05 * jolt);
      } else {
        // Let go, it falls point first on the aim.
        const d = Math.hypot(s.aim[0]!, s.aim[2]!);
        p.move(
          "hour",
          (wx - HELD.x) * (1 - fall) - HELD.x * fall,
          (wy - HELD.y) * (1 - fall) + (s.aim[1]! + 3.2 - HELD.y) * fall,
          (-d - DEPTH[1]) * fall,
        );
        p.turn("hour", tip, 0, ha - 0.05 * jolt);
      }
    }
  },
};
const GEARS_L = ["gearL", "pinionL", 1] as const;
const GEARS_R = ["gearR", "pinionR", -1] as const;
