/** The brass that everything hangs on: bowed beams, each from its pivot to both ends. */
import type { V3 } from "@vektor/shell";
import { GREAT, SMALL } from "../core/level";
import { ball, limb, turned } from "../look/forms";
import { Model } from "../look/kit";
import type { Built } from "./islands";
import type { Stock } from "./stock";

function eye(m: Model, s: Stock, [x, y, z]: V3, r: number): void {
  m.round(s.brassPlain).pipe(
    Array.from({ length: 21 }, (_, k): V3 => {
      const a = (k / 20) * Math.PI * 2;
      return [x + Math.sin(a) * r, y + Math.cos(a) * r, z];
    }),
    r * 0.2,
    8,
  );
}

/** A bow over the pivot's stem whose tips curl up; `sag` is how far the middle lies above the ends. */
function bow(m: Model, s: Stock, half: number, drop: number, sag: number, thick: number): void {
  const end = -drop + 0.35;
  const side = (k: number): V3[] => {
    const arm = Array.from({ length: 30 }, (_, i): V3 => {
      const t = i / 29;
      return [k * half * t, end + sag * Math.cos((t * Math.PI) / 2) ** 1.25, 0];
    });
    // The curl beyond the end.
    const curl = Array.from({ length: 26 }, (_, i): V3 => {
      const t = (i + 1) / 26;
      const a = -Math.PI / 2 + t * 5.4;
      const r = thick * 5.2 * (1 - 0.72 * t);
      return [k * (half + 0.05 + Math.cos(a) * r), end + thick * 5.2 + Math.sin(a) * r, 0];
    });
    return [...arm, ...curl];
  };
  for (const k of [-1, 1]) {
    const path = side(k);
    limb(m.round(s.brass), path, (t) => thick * (1.25 - 0.85 * t), 14);
    ball(m.round(s.brassPlain), path.at(-1)!, [thick * 0.9, thick * 0.9, thick * 0.9], 12);
    eye(m, s, [k * half, -drop + 0.17, 0], 0.17);
    // Rings where the bow is held together.
    for (const t of [0.3, 0.62]) {
      const p = path[Math.round(t * 29)]!;
      ball(m.round(s.brassPlain), p, [thick * 1.5, thick * 1.75, thick * 1.75], 14);
    }
  }
  const crown = end + sag;
  turned(
    m.round(s.brass),
    [0, crown, 0],
    [
      [-thick * 3.4, 0],
      [-thick * 3, thick * 0.7],
      [-thick * 1.6, thick * 1.6],
      [0, thick * 2.3],
      [thick * 1.4, thick * 1.5],
      [thick * 2, thick * 0.8],
      [thick * 3, thick * 0.5],
      [thick * 3, 0],
    ],
    24,
  );
  // Tie rods from the stem to the arms, as in the frame of a ship.
  for (const k of [-1, 1])
    m.round(s.silk).pipe([[0, -0.4, 0], [k * half * 0.62, end + sag * Math.cos(0.31 * Math.PI) ** 1.25, 0]], 0.02, 6); // prettier-ignore
  m.round(s.silk).pipe(
    [
      [0, -0.1, 0],
      [0, crown, 0],
    ],
    0.045,
    8,
  );
  eye(m, s, [0, 0, 0], 0.2);
}

export function great(s: Stock): Built {
  const m = new Model();
  bow(m, s, GREAT.half, GREAT.drop, 2.6, 0.17);
  // A sun and a moon of brass that turn nothing and weigh nothing.
  for (const [x, r] of [
    [-3.4, 0.55],
    [3.4, 0.42],
  ] as const) {
    // prettier-ignore
    const y = -GREAT.drop + 0.35 + 2.6 * Math.cos(((3.4 / 9) * Math.PI) / 2) ** 1.25;
    m.round(s.silk).pipe([[x, y, 0], [x, y - 1.6, 0]], 0.014, 5); // prettier-ignore
    if (x < 0) {
      ball(m.round(s.brassPlain), [x, y - 1.6 - r, 0], [r * 0.62, r * 0.62, r * 0.3], 24);
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const at = (f: number): V3 => [
          x + Math.sin(a) * r * f,
          y - 1.6 - r + Math.cos(a) * r * f,
          0,
        ];
        limb(m.round(s.brassPlain), [at(0.55), at(k % 2 ? 0.98 : 1.25)], [0.07, 0.004], 8);
      }
    } else {
      const arc = Array.from({ length: 25 }, (_, i): V3 => {
        const a = -2.2 + (i / 24) * 4.4;
        return [x - Math.cos(a) * r, y - 1.6 - r + Math.sin(a) * r, 0];
      });
      limb(m.round(s.brassPlain), arc, (t) => 0.012 + 0.13 * Math.sin(t * Math.PI) ** 1.2, 12);
    }
  }
  return m.meshes(50);
}
export function small(s: Stock): Built {
  const m = new Model();
  bow(m, s, SMALL.half, SMALL.drop, 1.05, 0.1);
  return m.meshes(50);
}
/** The thread that holds it all goes up out of sight. */
export function skyline(s: Stock): Built {
  const m = new Model();
  m.round(s.silk).pipe([[0, 0.1, 0], [0, 160, 0]], 0.06, 8); // prettier-ignore
  return m.meshes(50);
}
