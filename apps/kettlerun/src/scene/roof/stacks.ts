/** What stands upright: chimneys and the clock tower. */
import type { V3 } from "@vektor/shell";
import type { Draft, Solid } from "../../core/level";
import { turned } from "../../look/forms";
import { type Model, random } from "../../look/kit";
import { moss, type Stock, window } from "./stock";

/** A clay pot with a rolled rim, black inside; `y` is its foot. */
export function flue(
  model: Model,
  s: Stock,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  sides = 20,
): void {
  turned(
    model.round(s.pots),
    [x, y, z],
    [
      [0, r * 1.12],
      [h * 0.08, r * 1.12],
      [h * 0.13, r * 0.98],
      [h * 0.78, r * 0.8],
      [h * 0.8, r * 0.95],
      [h * 0.86, r * 1.0],
      [h * 0.9, r * 0.84],
      [h * 0.97, r * 0.9],
      [h, r * 0.84],
      [h * 0.97, r * 0.72],
      [h * 0.7, r * 0.68],
    ],
    sides,
  );
  model.flat(s.iron).box([x, y + h * 0.72, z], [r * 0.5, 0.01, r * 0.5]);
}

/** Two halves of depth: of the shaft and, further out, of the slab on it. */
const DEEP = 1.45;
const LIP = 1.85;

/** A brick stack with a corbelled head. Over a warm one there is a grate, flush with its top. */
export function chimney(model: Model, s: Stock, b: Solid, draft?: Draft): void {
  const luck = random(Math.floor(b.x));
  const top = b.y + b.h;
  const [cx, half] = [b.x + b.w / 2, b.w / 2];
  const hangs = b.y > 5 && b.h < 9 && b.h > 4;
  const brick = model.flat(s.brick);
  const shaft = top - 1.5;
  brick.box([cx, (shaft + b.y) / 2, 0], [half, (shaft - b.y) / 2, DEEP], 0.05);
  // Corbels: each course a little further out, with a row of headers standing forward.
  const course = (y: number, high: number, out: number, m = brick): void =>
    m.box([cx, y + high / 2, 0], [half + out * 0.16, high / 2, DEEP + out], 0.035);
  course(top - 1.5, 0.3, 0.08);
  for (let x = b.x + 0.3; x < b.x + b.w - 0.15; x += 0.55)
    model
      .flat(luck() < 0.3 ? s.soot : s.brick)
      .box([x, top - 1.06, DEEP + 0.08], [0.15, 0.15, 0.16], 0.03);
  course(top - 1.22, 0.32, 0.06, model.flat(s.soot));
  course(top - 0.91, 0.28, 0.24);
  course(top - 0.64, 0.28, 0.33);
  // The slab on top, with a hole where air comes out.
  const slab = model.flat(s.pale);
  const y = top - 0.18;
  if (draft) {
    const [w, d] = [half - 0.42, 0.62];
    const side = (half - w) / 2;
    for (const k of [-1, 1]) {
      slab.box([cx + k * (half + 0.05 - side), y, 0], [side, 0.18, LIP], 0.05);
      slab.box([cx, y, (k * (LIP + d)) / 2], [w + 0.05, 0.18, (LIP - d) / 2], 0.05);
    }
    model.flat(s.ember).box([cx, top - 0.5, 0], [w, 0.01, d]);
    const bars = model.round(s.iron);
    for (let i = 0; i <= 8; i++) {
      const x = cx - w + (2 * w * i) / 8;
      bars.pipe(
        [
          [x, top - 0.05, -d - 0.06],
          [x, top - 0.05, d + 0.06],
        ],
        0.05,
        6,
      );
    }
    for (const z of [-d, 0, d])
      bars.pipe(
        [
          [cx - w - 0.05, top - 0.06, z],
          [cx + w + 0.05, top - 0.06, z],
        ],
        0.055,
        6,
      );
  } else slab.box([cx, y, 0], [half + 0.05, 0.18, LIP], 0.06);
  // Pots stand at its back edge, clear of the way.
  const pots = b.w > 3 ? 3 : 2;
  for (let i = 0; i < pots; i++) {
    const x = b.x + (b.w * (i + 0.5)) / pots;
    model.flat(s.mortar).box([x, top + 0.06, -1.28], [0.42, 0.1, 0.42], 0.08);
    flue(model, s, x, top + 0.1, -1.28, 0.36, 1.2 + luck() * 0.7);
  }
  moss(model, s, [b.x + 0.4, top - 0.02, 1.4], 0.26, Math.floor(b.x));
  moss(model, s, [b.x + b.w - 0.6, top - 1.0, DEEP + 0.3], 0.18, Math.floor(b.x) + 9);
  if (b.h < 4) {
    // Lead where it comes out of the ridge.
    model.flat(s.zinc).box([cx, b.y - 0.1, 0.5], [half + 0.12, 0.35, DEEP - 0.3], 0.05);
    return;
  }
  // An iron band, tightened with a screw.
  const band = top - 3.4;
  model.flat(s.iron).box([cx, band, 0], [half + 0.035, 0.12, DEEP + 0.035], 0.02);
  model.flat(s.iron).box([cx - half * 0.4, band, DEEP + 0.1], [0.12, 0.2, 0.1], 0.03);
  if (!hangs) return;
  // Under it one walks through: it stands on a stone beam and on the wall behind.
  model.flat(s.sandstone).box([cx, b.y + 0.35, 0], [half + 0.06, 0.35, DEEP + 0.12], 0.06);
  brick.box([cx, b.y - 4.4, -2.5], [half, 4.5, 1.1], 0.05);
  for (const k of [-1, 1])
    model.round(s.iron).pipe(
      [
        [cx + k * (half - 0.25), b.y, 0.9],
        [cx + k * (half - 0.25), b.y - 0.7, -0.6],
        [cx + k * (half - 0.25), b.y - 2, -1.4],
      ],
      0.09,
      8,
    );
}

const FRONT = 2.2;
const BACK = -5.5;

/** One piece of moulding around the tower: courses of height and overhang from below. */
function moulding(
  model: Model,
  s: Stock,
  b: Solid,
  y: number,
  steps: readonly (readonly [number, number])[],
): void {
  let h = y;
  const z = (FRONT + BACK) / 2;
  steps.forEach(([high, out], i) => {
    model
      .flat(i === steps.length - 1 ? s.pale : s.sandstone)
      .box(
        [b.x + b.w / 2, h + high / 2, z],
        [b.w / 2 + Math.min(0.07, out * 0.2), high / 2, (FRONT - BACK) / 2 + out],
        0.05,
      );
    h += high;
  });
}

/** Ten to seven, on enamel lit from behind. */
function dial(
  model: Model,
  s: Stock,
  x: number,
  y: number,
  z: number,
  r: number,
  face: number,
  dark: number,
): void {
  const stone = model.round(s.sandstone);
  const ring = (lines: readonly (readonly [number, number])[], m = stone): void =>
    m.grid(
      lines.map(([k, out]) =>
        Array.from({ length: 56 }, (_, i): V3 => {
          const a = (i / 56) * Math.PI * 2;
          return [x + Math.cos(a) * k, y + Math.sin(a) * k, z + out];
        }),
      ),
      true,
    );
  ring([
    [r + 0.62, -0.1],
    [r + 0.62, 0.2],
    [r + 0.5, 0.32],
    [r + 0.34, 0.32],
    [r + 0.26, 0.22],
    [r + 0.12, 0.24],
    [r, 0.08],
  ]);
  ring(
    [
      [r + 0.02, 0.08],
      [r * 0.5, 0.1],
      [0, 0.11],
    ],
    model.round(face as never),
  );
  const ink = model.flat(dark as never);
  const bar = (
    a: number,
    from: number,
    to: number,
    w0: number,
    w1: number,
    out: number,
    m = ink,
  ): void => {
    const [c, n] = [Math.sin(a), Math.cos(a)];
    m.prism(
      [
        [-w0, from],
        [w0, from],
        [w1, to],
        [-w1, to],
      ],
      [x, y, z + out],
      [n, -c, 0],
      [c, n, 0],
      0.03,
    );
  };
  for (let i = 0; i < 60; i++)
    bar((i / 60) * Math.PI * 2, r * 0.93, r * (i % 5 ? 0.96 : 0.975), 0.02, 0.02, 0.12);
  // Roman numerals: strokes that stand towards the middle.
  const NUMERALS = ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
  NUMERALS.forEach((text, i) => {
    const a = (i / 12) * Math.PI * 2;
    const [c, n] = [Math.sin(a), Math.cos(a)];
    const wide = { I: 0.13, V: 0.34, X: 0.36 } as Record<string, number>;
    let at = -[...text].reduce((sum, k) => sum + wide[k]!, 0) / 2;
    for (const k of text) {
      const w = wide[k]!;
      const stroke = (p: number, q: number, thick: number): void => {
        const [low, high] = [r * 0.68, r * 0.88];
        ink.prism(
          [
            [at + w / 2 + p - thick, low],
            [at + w / 2 + p + thick, low],
            [at + w / 2 + q + thick, high],
            [at + w / 2 + q - thick, high],
          ],
          [x, y, z + 0.13],
          [n, -c, 0],
          [c, n, 0],
          0.02,
        );
      };
      if (k === "I") stroke(0, 0, 0.034);
      else if (k === "V") {
        stroke(0, -0.12, 0.034);
        stroke(0, 0.12, 0.02);
      } else {
        stroke(0.12, -0.12, 0.036);
        stroke(-0.12, 0.12, 0.02);
      }
      at += w;
    }
  });
  const hour = ((6 + 50 / 60) / 12) * Math.PI * 2;
  const minute = (50 / 60) * Math.PI * 2;
  bar(hour, -0.5, r * 0.36, 0.05, 0.16, 0.24);
  bar(hour, r * 0.36, r * 0.58, 0.16, 0.01, 0.24);
  bar(minute, -0.7, r * 0.84, 0.09, 0.03, 0.31);
  ink.box([x, y, z + 0.24], [0.13, 0.13, 0.14], 0.05);
}

/** The clock tower: its top is a place to walk on, the belfry stands behind that. */
export function tower(model: Model, s: Stock, b: Solid, face: number, dark: number): void {
  const top = b.y + b.h;
  const cx = b.x + b.w / 2;
  const z = (FRONT + BACK) / 2;
  model
    .flat(s.brick)
    .box([cx, (b.y + top - 0.5) / 2, z], [b.w / 2, b.h / 2 - 0.25, (FRONT - BACK) / 2]);
  // Quoins, long and short by turns.
  const stone = model.flat(s.sandstone);
  for (let y = b.y, i = 0; y < top - 2.4; y += 1.05, i++)
    for (const k of [-1, 1]) {
      const w = i % 2 ? 0.95 : 0.6;
      stone.box([cx + k * (b.w / 2 - w + 0.05), y + 0.5, FRONT - 0.5], [w, 0.49, 0.6], 0.05);
    }
  moulding(model, s, b, top - 1.5, [
    [0.3, 0.14],
    [0.42, 0.06],
    [0.24, 0.24],
    [0.2, 0.42],
    [0.34, 0.62],
  ]);
  for (let x = b.x + 0.5; x < b.x + b.w - 0.2; x += 0.75)
    stone.box([x, top - 0.92, FRONT + 0.16], [0.17, 0.15, 0.2], 0.03);
  moulding(model, s, b, top - 12.6, [
    [0.24, 0.12],
    [0.2, 0.26],
  ]);
  dial(model, s, cx, top - 6.6, FRONT, 3.2, face, dark);
  for (const k of [-1, 1]) {
    window(model, s, [cx + k * 4.2, top - 16.6, FRONT], 1.1, 2.8);
    // Slits beside the clock.
    model.flat(s.iron).box([cx + k * 5, top - 3.6, FRONT], [0.16, 0.7, 0.03]);
  }
  for (const [x, y] of [
    [b.x + 1.4, top],
    [b.x + b.w - 1, top],
    [b.x + 6, top],
  ] as const)
    moss(model, s, [x, y - 0.02, 2.4], 0.26, Math.floor(x));
  belfry(model, s, cx, top, -7);
}

/** Eight pillars, a bell, a copper dome with a lantern on it. */
function belfry(model: Model, s: Stock, x: number, y: number, z: number): void {
  const [r, turn] = [3.6, Math.PI / 8];
  const m = model.flat(s.sandstone);
  const eight = (
    profile: readonly (readonly [number, number])[],
    of: Model["flat"],
    material = s.sandstone,
  ): void => {
    const t = of.call(model, material);
    for (let i = 1; i < profile.length; i++) {
      const [[y0, r0], [y1, r1]] = [profile[i - 1]!, profile[i]!];
      for (let k = 0; k < 8; k++) {
        const [a, b] = [(k / 8) * Math.PI * 2 + turn, ((k + 1) / 8) * Math.PI * 2 + turn];
        const p = (q: number, h: number, w: number): V3 => [
          x + Math.sin(q) * w,
          y + h,
          z + Math.cos(q) * w,
        ];
        const out = (a + b) / 2;
        t.face(
          r1 > 0.001
            ? [p(a, y0, r0), p(b, y0, r0), p(b, y1, r1), p(a, y1, r1)]
            : [p(a, y0, r0), p(b, y0, r0), p(a, y1, r1)],
          [
            Math.sin(out),
            y1 === y0 ? Math.sign(r0 - r1) * 9 : (r0 - r1) / Math.abs(y1 - y0),
            Math.cos(out),
          ],
        );
      }
    }
  };
  eight(
    [
      [-1, r + 0.3],
      [0.6, r + 0.3],
      [0.6, r],
      [1.3, r],
      [1.3, 0],
    ],
    model.flat,
  );
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + turn;
    m.box(
      [x + Math.sin(a) * (r - 0.35), y + 3.4, z + Math.cos(a) * (r - 0.35)],
      [0.36, 2.3, 0.36],
      0.06,
      a,
    );
    m.box(
      [x + Math.sin(a) * (r - 0.35), y + 5.1, z + Math.cos(a) * (r - 0.35)],
      [0.48, 0.16, 0.48],
      0.05,
      a,
    );
  }
  // Rounded arches between them: a ring with steps.
  eight(
    [
      [5.7, r - 0.7],
      [5.7, r - 0.05],
      [6.5, r - 0.05],
      [6.5, r + 0.25],
      [6.8, r + 0.45],
      [7.0, r + 0.45],
      [7.0, 0],
    ],
    model.flat,
  );
  eight(
    [
      [7.0, r + 0.25],
      [7.7, r - 0.1],
      [8.6, r - 0.5],
      [9.5, r - 1.3],
      [10.1, r - 2.2],
      [10.3, 0.9],
      [11.8, 0.85],
      [11.9, 1.1],
      [12.5, 0.8],
      [13.6, 0.12],
      [15.6, 0.02],
    ],
    model.flat,
    s.copper,
  );
  turned(
    model.round(s.copper),
    [x, y + 2.7, z],
    [
      [0, 1.32],
      [0.1, 1.36],
      [0.5, 1.05],
      [1.3, 0.82],
      [1.8, 0.62],
      [2.05, 0.2],
      [2.4, 0.1],
    ],
    22,
  );
  model.flat(s.beam).box([x, y + 5.3, z], [r - 0.5, 0.2, 0.2], 0.04);
}

/** Sandstone standing out of the wall on its right, on two consoles. */
export function sill(model: Model, s: Stock, x: number, y: number, w: number): void {
  model.flat(s.pale).box([x + w / 2, y - 0.17, 0], [w / 2, 0.17, 1.35], 0.05);
  model.flat(s.sandstone).box([x + w / 2 + 0.1, y - 0.44, 0], [w / 2 - 0.12, 0.12, 1.2], 0.04);
  const outline: [number, number][] = [[0, 0]];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    outline.push([
      -2.7 * (1 - t) ** 1.0 * (1 - 0.25 * Math.sin(t * Math.PI)),
      -0.25 - 1.7 * t ** 1.3 - 0.16 * Math.sin(t * Math.PI * 2),
    ]);
  }
  for (const z of [-0.8, 0.8])
    model.flat(s.sandstone).prism(outline, [x + w, y - 0.5, z], [1, 0, 0], [0, 1, 0], 0.22);
  moss(model, s, [x + 0.5, y - 0.03, 1.1], 0.2, 5);
}
