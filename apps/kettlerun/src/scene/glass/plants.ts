/** What grows in the glasshouse. Every plant stands with its foot at the origin and shows its best side to +z. */
import type { MaterialId } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { ball, turned } from "../../look/forms";
import { random } from "../../look/kit";
import { limb, smooth } from "../foes/shape";
import { feather, Grown, heart, oval, ribbon, split, strap } from "./leaf";
import type { Stock } from "./stock";

const TAU = Math.PI * 2;
/** A bow: from the foot out along `a`, up to `high`, its tip at `end` height. */
const bow = (a: number, reach: number, high: number, end: number, n = 8, from = 0.05): V3[] =>
  Array.from({ length: n + 1 }, (_, i): V3 => {
    const t = i / n;
    const r = from + reach * t;
    const y = 2 * t * (1 - t) * high * 1.5 + t * t * end;
    return [Math.sin(a) * r, y, Math.cos(a) * r];
  });
const lifted = (path: readonly V3[], [x, y, z]: V3): V3[] =>
  path.map((p) => [p[0] + x, p[1] + y, p[2] + z]);

/** Leaves on long stalks that all look towards who looks on. */
export function bush(
  s: Stock,
  kind: "split" | "heart",
  material: MaterialId,
  n: number,
  high: number,
  size: number,
  seed: number,
): Grown {
  const model = new Grown();
  const luck = random(seed);
  for (let i = 0; i < n; i++) {
    const a = ((i * 2.4 + luck()) % TAU) - Math.PI;
    const h = high * (0.45 + 0.6 * luck());
    const r = high * (0.25 + 0.4 * luck());
    const top: V3 = [Math.sin(a) * r, h, Math.cos(a) * r * 0.7];
    limb(
      model.round(s.stem),
      [
        [0, 0, 0],
        [top[0] * 0.25, h * 0.55, top[2] * 0.25],
        [top[0] * 0.65, h * 0.92, top[2] * 0.65],
        top,
      ],
      (t) => (0.045 - 0.018 * t) * size,
      6,
    );
    const long = size * (0.8 + 0.45 * luck());
    const of = {
      at: top,
      way: [Math.sin(a) * 0.75, -0.35 - 0.3 * luck(), 0.35 + Math.cos(a) * 0.3] as V3,
      face: [Math.sin(a) * 0.3, 0.75, 0.75] as V3,
      long,
      wide: long * (kind === "split" ? 0.52 : 0.42),
      droop: 0.22,
    };
    if (kind === "split") split(model, material, of, 6);
    else heart(model, material, of, 0.8);
  }
  return model;
}

/** A banana: a stem of rolled sheaths, blades as long as a sail, torn here and there. */
export function banana(s: Stock, high: number, seed: number, fine = true): Grown {
  const model = new Grown();
  const luck = random(seed);
  const lean = (luck() - 0.5) * 0.8;
  const stem = Array.from({ length: 7 }, (_, i): V3 => [
    lean * (i / 6) ** 2,
    (high * i) / 6,
    0.12 * Math.sin(i),
  ]);
  limb(model.round(s.sheath), stem, (t) => 0.62 - 0.32 * t, fine ? 14 : 8);
  if (fine)
    for (let k = 0; k < 5; k++) {
      const y = high * (0.12 + 0.17 * k);
      const a = luck() * TAU;
      const r = 0.63 - 0.05 * k;
      ribbon(
        model,
        s.lime,
        Array.from({ length: 6 }, (_, i): V3 => [
          Math.sin(a) * r + lean * (y / high) ** 2,
          y - 0.8 + i * 0.5,
          Math.cos(a) * r,
        ]),
        [Math.sin(a), 0, Math.cos(a)],
        0.4,
        oval,
        { cup: -0.35 },
      );
    }
  const n = fine ? 9 : 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + luck() * 0.5;
    const steep = i / n;
    const long = high * (0.52 + 0.2 * luck());
    const path = lifted(
      bow(a, long * (0.95 - 0.45 * steep), long * (0.75 + 0.5 * steep), long * (steep - 0.25), 12),
      [lean, high * 0.94, 0],
    );
    limb(model.round(s.stalk), path.slice(0, 4), (t) => 0.13 - 0.05 * t, 6);
    ribbon(model, i % 4 === 3 ? s.lime : s.green, path.slice(2), [0, 1, 0.35], long * 0.15, strap, {
      cup: 0.42,
      wave: 0.12,
      across: fine ? 6 : 4,
    });
  }
  return model;
}

/** A palm or, with `soft`, a tree fern: a stem and a crown of feathers. */
export function palm(s: Stock, high: number, seed: number, soft = false): Grown {
  const model = new Grown();
  const luck = random(seed);
  const lean = (luck() - 0.5) * 2.4;
  const stem = Array.from({ length: 13 }, (_, i): V3 => {
    const t = i / 12;
    return [lean * t * t, high * t, 0.4 * Math.sin(t * 2)];
  });
  const top = stem.at(-1)!;
  if (soft) limb(model.round(s.fibre), stem, (t) => 0.55 - 0.12 * t, 10);
  else {
    // Scars of old leaves, ring by ring.
    const rings = smooth(stem, 4);
    limb(
      model.round(s.trunk),
      rings,
      rings.map((_, i) => 0.42 - 0.12 * (i / rings.length) + (i % 2) * 0.035),
      10,
    );
  }
  const n = soft ? 15 : 13;
  const long = soft ? 5.4 : 6.6;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + luck() * 0.4;
    const steep = i / n;
    const path = lifted(
      bow(
        a,
        long * (1 - 0.45 * steep),
        long * (0.35 + 0.75 * steep),
        long * (0.75 * steep - 0.62),
        11,
        0.1,
      ),
      top,
    );
    limb(model.round(soft ? s.fibre : s.stalk), path.slice(0, 5), (t) => 0.09 - 0.05 * t, 5);
    ribbon(
      model,
      soft ? (i % 5 === 4 ? s.young : s.fern) : s.palm,
      path,
      [0, 1, 0.2],
      long * (soft ? 0.2 : 0.21),
      feather,
      { cup: soft ? -0.25 : -0.55, across: 4 },
    );
  }
  return model;
}

/** A fern on the ground: arching fronds, a few still rolled up. */
export function fern(s: Stock, size: number, seed: number, material = s.fern): Grown {
  const model = new Grown();
  const luck = random(seed);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + luck() * 0.5;
    const long = size * (0.75 + 0.45 * luck());
    const path = bow(
      a,
      long * 0.95,
      long * (0.75 + 0.35 * luck()),
      long * (0.1 + 0.35 * luck()),
      9,
    );
    ribbon(model, i % 6 === 5 ? s.young : material, path, [0, 1, 0.35], long * 0.19, feather, {
      cup: -0.2,
      across: 2,
    });
  }
  for (let i = 0; i < 3; i++) {
    const [a, h] = [luck() * TAU, size * (0.55 + 0.3 * luck())];
    const [x, z] = [Math.sin(a) * 0.2 * size, Math.cos(a) * 0.2 * size];
    const crook: V3[] = Array.from({ length: 16 }, (_, k): V3 => {
      if (k < 5) return [x * (k / 5), (h * k) / 5, z];
      const t = (k - 5) / 10;
      const r = size * 0.085 * (1 - t * 0.75);
      const w = t * 8;
      return [x + size * 0.085 - Math.cos(w) * r, h + Math.sin(w) * r, z];
    });
    limb(model.round(s.stem), crook, (t) => size * (0.028 - 0.012 * t), 6);
  }
  return model;
}

/** A rosette of straps, like a nest. */
export function nest(s: Stock, size: number, seed: number, material = s.lime): Grown {
  const model = new Grown();
  const luck = random(seed);
  for (let i = 0; i < 13; i++) {
    const long = size * (0.8 + 0.4 * luck());
    const path = bow(i * 2.4, long * 0.75, long * 0.85, long * (0.45 + 0.35 * luck()), 7);
    ribbon(model, material, path, [0, 1, 0.3], long * 0.14, oval, { cup: 0.35, wave: 0.18 });
  }
  return model;
}

function bloom(
  model: Grown,
  s: Stock,
  at: V3,
  size: number,
  petal: MaterialId,
  turn: number,
): void {
  const [ct, st] = [Math.cos(turn), Math.sin(turn)];
  const put = (x: number, y: number, z: number): V3 => [
    at[0] + (x * ct + z * st) * size,
    at[1] + (y - z * 0.25) * size,
    at[2] + (z * ct - x * st) * size,
  ];
  const m = model.round(petal);
  // Two broad petals to the sides, three narrow ones between and under them.
  for (const [a, long, wide] of [
    [0, 0.55, 0.2],
    [2.15, 0.55, 0.19],
    [-2.15, 0.55, 0.19],
    [1.2, 0.6, 0.36],
    [-1.2, 0.6, 0.36],
  ] as const) {
    const rows = Array.from({ length: 6 }, (_, j) => {
      const t = j / 5;
      const w = wide * Math.sin(Math.PI * (0.08 + 0.92 * t ** 0.8)) ** 0.7;
      return Array.from({ length: 4 }, (__, i): V3 => {
        const u = (i / 3) * 2 - 1;
        const [x, y] = [u * w, t * long];
        return put(
          x * Math.cos(a) + y * Math.sin(a),
          y * Math.cos(a) - x * Math.sin(a),
          0.16 * t * t - 0.1 * u * u * t + (wide > 0.3 ? 0.04 : 0),
        );
      });
    });
    m.grid(rows);
    m.grid(rows.toReversed());
  }
  ball(model.round(s.gold), put(0, -0.02, 0.1), [0.07 * size, 0.08 * size, 0.09 * size], 8);
  ball(
    model.round(petal === s.pale ? s.orchid : s.blood),
    put(0, -0.17, 0.13),
    [0.11 * size, 0.13 * size, 0.1 * size],
    8,
  );
}

/** Orchids on arching sprays. */
export function orchid(s: Stock, high: number, seed: number, petal: MaterialId): Grown {
  const model = new Grown();
  const luck = random(seed);
  for (let i = 0; i < 6; i++)
    ribbon(
      model,
      s.deep,
      bow(i * 1.05 + 0.4, high * 0.32, high * 0.2, high * 0.05, 6),
      [0, 1, 0.3],
      high * 0.06,
      oval,
      {
        cup: 0.4,
      },
    );
  for (const side of seed % 2 ? [1, -1] : [1]) {
    const path = Array.from({ length: 13 }, (_, i): V3 => {
      const t = i / 12;
      return [
        side * high * 0.55 * t ** 2.2,
        high * (1.2 * t - 0.32 * t ** 3),
        0.2 * t * high * 0.4,
      ];
    });
    limb(model.round(s.stem), path, (t) => high * (0.012 - 0.006 * t), 6);
    for (let k = 5; k < 13; k++) {
      const p = path[k]!;
      const size = high * (0.17 - 0.007 * (k - 5));
      const drop = (k % 2 ? 0.05 : -0.09) * high;
      bloom(
        model,
        s,
        [p[0] + 0.02, p[1] + drop, p[2] + 0.06 * high],
        size,
        petal,
        (luck() - 0.5) * 0.9,
      );
    }
  }
  return model;
}

/** Bird of paradise: grey-green paddles and heads of flame. */
export function crane(s: Stock, high: number, seed: number): Grown {
  const model = new Grown();
  const luck = random(seed);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const h = high * (0.7 + 0.35 * luck());
    const path = Array.from({ length: 11 }, (_, k): V3 => {
      const t = k / 10;
      const r = high * 0.32 * t ** 1.7;
      return [Math.sin(a) * r, h * t * (1 - 0.12 * t), Math.cos(a) * r * 0.7];
    });
    limb(model.round(s.stem), path.slice(0, 7), (t) => high * (0.016 - 0.006 * t), 6);
    ribbon(model, s.deep, path.slice(5), [Math.sin(a) * 0.4, 0.4, 1], high * 0.09, oval, {
      cup: 0.35,
    });
  }
  for (let i = 0; i < 3; i++) {
    const [x, h] = [(i - 1) * high * 0.24, high * (0.82 + 0.16 * luck())];
    const way = i % 2 ? 1 : -1;
    const top: V3 = [x, h, high * 0.16];
    limb(
      model.round(s.stem),
      [[0, 0, 0], [x * 0.6, h * 0.5, high * 0.1], top],
      [0.05, 0.05, 0.05],
      6,
    );
    const q = high * 0.2;
    limb(
      model.round(s.jug),
      [
        top,
        [top[0] + way * q * 0.5, h + q * 0.08, top[2]],
        [top[0] + way * q * 1.25, h + q * 0.12, top[2]],
      ],
      [q * 0.08, q * 0.12, 0.004],
      8,
    );
    for (let k = 0; k < 5; k++) {
      const b = 0.25 + k * 0.32;
      const foot: V3 = [top[0] + way * q * (0.2 + 0.09 * k), h + q * 0.12, top[2]];
      const tip: V3 = [
        foot[0] + way * Math.cos(b) * q * 0.9,
        foot[1] + Math.sin(b) * q * 1.05,
        top[2] + (k % 2 ? 0.06 : -0.06),
      ];
      limb(
        model.round(k === 2 ? s.orchid : s.flame),
        [foot, [(foot[0] + tip[0]) / 2, (foot[1] + tip[1]) / 2 + 0.03, foot[2]], tip],
        [q * 0.03, q * 0.075, 0.004],
        5,
      );
    }
  }
  return model;
}

/** Pitchers that hang from tendrils: `n` of them, the origin is where they hang. */
export function pitchers(s: Stock, n: number, seed: number): Grown {
  const model = new Grown();
  const luck = random(seed);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + 0.5;
    const [x, z] = [Math.sin(a) * 0.75, Math.cos(a) * 0.5];
    const drop = -0.9 - luck() * 1.3;
    const q = 0.75 + 0.4 * luck();
    ribbon(model, s.green, bow(a, 1.5, 0.35, -0.5, 7), [0, 1, 0.4], 0.24, oval, { cup: 0.3 });
    limb(
      model.round(s.stem),
      [
        [0, 0, 0],
        [x * 1.4, 0, z * 1.4],
        [x * 1.7, drop * 0.6, z * 1.6],
        [x * 1.4, drop - q * 1.05, z * 1.4],
        [x, drop - q * 1.02, z],
      ],
      [0.03, 0.025, 0.02, 0.025, 0.04],
      5,
    );
    const at: V3 = [x, drop - q, z];
    turned(
      model.round(s.jug),
      at,
      [
        [-0.04 * q, 0.02],
        [0.06 * q, 0.16 * q],
        [0.3 * q, 0.25 * q],
        [0.55 * q, 0.2 * q],
        [0.85 * q, 0.19 * q],
        [q, 0.23 * q],
      ],
      14,
    );
    turned(
      model.round(s.blood),
      at,
      [
        [0.98 * q, 0.22 * q],
        [0.98 * q, 0.29 * q],
        [1.03 * q, 0.3 * q],
        [1.05 * q, 0.24 * q],
        [1.0 * q, 0.17 * q],
        [0.7 * q, 0.14 * q],
        [0.7 * q, 0],
      ],
      14,
    );
    heart(
      model,
      s.wine,
      {
        at: [x, drop + 0.04, z - 0.24 * q],
        way: [0, 0.75, 0.6],
        face: [0, 0.5, 0.6],
        long: 0.6 * q,
        wide: 0.24 * q,
        droop: 0,
      },
      0.6,
    );
  }
  return model;
}

/** A curtain of creepers that hang from the origin. */
export function creepers(s: Stock, wide: number, long: number, n: number, seed: number): Grown {
  const model = new Grown();
  const luck = random(seed);
  for (let i = 0; i < n; i++) {
    const x = (n > 1 ? i / (n - 1) - 0.5 : 0) * wide + (luck() - 0.5) * 0.3;
    const l = long * (0.45 + 0.55 * luck());
    const path = Array.from({ length: 9 }, (_, k): V3 => {
      const t = k / 8;
      return [x + 0.12 * Math.sin(t * 6 + i), -l * t, 0.1 * Math.sin(t * 5 + i * 2)];
    });
    limb(model.round(s.stem), path, (t) => 0.026 - 0.014 * t, 4);
    const count = Math.round(l * 3.4);
    for (let k = 1; k <= count; k++) {
      const p = path[Math.min(8, Math.round((k / count) * 8))]!;
      const side = k % 2 ? 1 : -1;
      const size = 0.34 * (1 - 0.4 * (k / count)) * (0.8 + 0.4 * luck());
      heart(
        model,
        k % 7 === 6 ? s.lime : s.green,
        {
          at: [p[0], -l * (k / count) + 0.05, p[2]],
          way: [side * 0.7, -0.6, 0.35],
          face: [side * 0.1, 0.35, 1],
          long: size,
          wide: size * 0.46,
          droop: 0.1,
        },
        0.34,
      );
    }
  }
  return model;
}

/** Grey moss that hangs in beards. */
export function beard(s: Stock, long: number, seed: number): Grown {
  const model = new Grown();
  const luck = random(seed);
  for (let i = 0; i < 26; i++) {
    const [x, z] = [(luck() - 0.5) * 0.9, (luck() - 0.5) * 0.5];
    const l = long * (0.35 + 0.65 * luck());
    limb(
      model.round(s.silver),
      Array.from({ length: 6 }, (_, k): V3 => {
        const t = k / 5;
        return [
          x * (1 - 0.5 * t) + 0.12 * Math.sin(t * 7 + i),
          -l * t,
          z + 0.1 * Math.cos(t * 6 + i),
        ];
      }),
      (t) => 0.045 * (1 - t) + 0.006,
      3,
    );
  }
  return model;
}
