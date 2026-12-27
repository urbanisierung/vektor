/** The house over it: back wall with niches, barred windows, piers and ribs, the roof, walls that hang from it. */
import type { V3 } from "@vektor/shell";
import type { Level } from "../../core/level";
import { type Kit, Model, random } from "../../look/kit";
import {
  BACK,
  BAY,
  BAYS,
  type Bay,
  DEEP,
  FRONT,
  NICHE,
  PANE,
  type Palette,
  ROOF,
  SUN,
  WALL,
  WATER,
} from "./plan";

type P2 = readonly [number, number];
const X: V3 = [1, 0, 0];
const Y: V3 = [0, 1, 0];
const Z: V3 = [0, 0, 1];

/** A box by its ends. */
export function slab(
  model: Model,
  material: Palette["wall"],
  [x0, x1]: P2,
  [y0, y1]: P2,
  [z0, z1]: P2,
  bevel = 0,
): void {
  model
    .flat(material)
    .box(
      [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
      [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2],
      bevel,
    );
}

/** The outline of an arch from left to right, around its middle at the springing. */
const arch = (half: number, rise: number, n: number): P2[] =>
  Array.from({ length: n + 1 }, (_, i): P2 => {
    const a = Math.PI * (1 - i / n);
    return [Math.cos(a) * half, Math.sin(a) * rise];
  });

/** Bricks on edge around an arch, none quite like the other. */
function voussoirs(
  model: Model,
  p: Palette,
  [x, y, z]: V3,
  [half, rise]: P2,
  n: number,
  wide: number,
  r: () => number,
): void {
  const [inner, outer] = [arch(half, rise, n), arch(half + wide, rise + wide, n)];
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [inner[i]!, inner[i + 1]!, outer[i + 1]!, outer[i]!];
    const m: P2 = [(a[0] + b[0] + c[0] + d[0]) / 4, (a[1] + b[1] + c[1] + d[1]) / 4];
    const k = 0.93;
    const out = [a, b, c, d].map((q): P2 => [m[0] + (q[0] - m[0]) * k, m[1] + (q[1] - m[1]) * k]);
    model.flat(r() < 0.6 ? p.ring : p.ring2).prism(out, [x, y, z + 0.03 + 0.06 * r()], X, Y, 0.1);
  }
}

function wallOf(model: Model, p: Palette, { x, y, window }: Bay, r: () => number): void {
  const { half, spring, rise } = NICHE;
  const [l, h] = [x - BAY / 2, x + BAY / 2];
  const z: P2 = [BACK - 0.6, WALL];
  // Solid all the way back beside the niche, under it and over its arch.
  slab(model, p.wall, [l, x - half], [DEEP, ROOF + 1], z);
  slab(model, p.wall, [x + half, h], [DEEP, ROOF + 1], z);
  slab(model, p.wall, [x - half, x + half], [DEEP, y - 0.3], z);
  const mid = (BACK + WALL) / 2;
  const bow = arch(half, rise, 18);
  const crown = y + spring;
  for (let i = 0; i < 18; i++) {
    const [a, b] = [bow[i]!, bow[i + 1]!];
    model
      .flat(p.wall)
      .prism(
        [a, b, [b[0], ROOF + 1 - crown], [a[0], ROOF + 1 - crown]],
        [x, crown, mid],
        X,
        Y,
        (WALL - BACK) / 2,
      );
  }
  // Its sill of stone, and what closes it at the back.
  for (let i = 0; i < 4; i++) {
    const w = (half * 2) / 4;
    const at = x - half + w * i;
    slab(
      model,
      p.stone,
      [at + 0.02, at + w - 0.02],
      [y - 0.3, y - 0.02 * r()],
      [BACK, WALL + 0.16],
      0.05,
    );
  }
  const back: P2 = [BACK - 0.6, BACK];
  const [side, top] = [half + 0.1, crown + rise + 0.1];
  if (!window) slab(model, p.dim, [x - side, x + side], [y - 0.4, top], back);
  else {
    const [wl, wr, wb, wt] = [x - PANE.w, x + PANE.w, y + PANE.y - PANE.h, y + PANE.y + PANE.h];
    slab(model, p.dim, [x - side, wl], [y - 0.4, top], back);
    slab(model, p.dim, [wr, x + side], [y - 0.4, top], back);
    slab(model, p.dim, [wl, wr], [y - 0.4, wb], back);
    slab(model, p.dim, [wl, wr], [wt, top], back);
    slab(model, p.stone, [wl - 0.3, wr + 0.3], [wb - 0.28, wb], [BACK - 0.3, BACK + 0.22], 0.05);
    slab(model, p.stone, [wl - 0.35, wr + 0.35], [wt, wt + 0.4], [BACK - 0.3, BACK + 0.08], 0.05);
    for (let i = 1; i < 5; i++)
      model.round(p.iron).pipe(
        [
          [wl + (i * PANE.w * 2) / 5, wb - 0.1, BACK - 0.3],
          [wl + (i * PANE.w * 2) / 5, wt + 0.1, BACK - 0.3],
        ],
        0.075,
        7,
      );
    slab(
      model,
      p.iron,
      [wl, wr],
      [y + PANE.y - 0.06, y + PANE.y + 0.06],
      [BACK - 0.36, BACK - 0.24],
    );
  }
  voussoirs(model, p, [x, crown, WALL], [half + 0.02, rise + 0.02], 23, 0.85, r);
}

/** Outside: a bright day, and the weeds that stand before the window. */
function outside(kit: Kit, p: Palette): void {
  const model = new Model();
  const r = random(5);
  for (const { x, y, window } of BAYS) {
    if (!window) continue;
    const at = y + PANE.y;
    slab(model, p.day, [x - 3.4, x + 3.4], [at - 2.5, at + 2.5], [BACK - 3, BACK - 2.9]);
    for (let i = 0; i < 11; i++) {
      const [bx, tall, lean] = [x - 1.5 + 3 * r(), 0.5 + 1 * r(), 0.7 * (r() - 0.5)];
      const foot = at - PANE.h - 0.1;
      const z = BACK - 0.8 - r() * 0.5;
      model
        .flat(p.weed)
        .tri([bx - 0.05, foot, z], [bx + 0.05, foot, z], [bx + lean, foot + tall, z]);
    }
  }
  kit.place(model, false);
}

/** Piers between the niches, with a stone to stand on for the ribs that carry the roof. */
function piers(model: Model, p: Palette, r: () => number): void {
  for (let i = 0; i <= BAYS.length; i++) {
    const x = i * BAY - BAY;
    const y = Math.max(BAYS[i - 1]?.y ?? 0, BAYS[i]?.y ?? 0) + NICHE.spring;
    const [front, w] = [WALL + 0.7, 1.05];
    slab(model, p.wall, [x - w, x + w], [DEEP, y], [WALL, front], 0.04);
    slab(model, p.stone, [x - w - 0.2, x + w + 0.2], [y, y + 0.34], [WALL, front + 0.2], 0.06);
    slab(model, p.stone, [x - w - 0.08, x + w + 0.08], [y - 0.2, y], [WALL, front + 0.09], 0.04);
    slab(model, p.wall, [x - w, x + w], [y + 0.34, ROOF], [WALL, WALL + 0.3]);
    // The rib: bricks along a quarter of an ellipse, from the wall to the roof over the way.
    const n = 13;
    const at = (k: number, out: number): P2 => {
      const a = (k / n) * (Math.PI / 2);
      return [
        WALL + (4.7 - out) * (1 - Math.cos(a)) + out,
        y + 0.34 + (ROOF - y - 0.2 - out) * Math.sin(a),
      ];
    };
    for (let k = 0; k < n; k++) {
      const out: P2[] = [at(k + 0.03, 0), at(k + 0.97, 0), at(k + 0.97, 0.8), at(k + 0.03, 0.8)];
      model.flat(r() < 0.6 ? p.ring : p.ring2).prism(out, [x, 0, 0], Z, Y, 0.62 + 0.05 * r());
    }
  }
}

/** What is left of the plaster over the arches. */
function plaster(model: Model, p: Palette, r: () => number): void {
  for (const { x, y } of BAYS)
    for (let k = 0; k < 3; k++) {
      const [cx, cy] = [x - 3.4 + 3.4 * k + r(), y + 8.4 + 2.4 * r() + (k === 1 ? 0.6 : 0)];
      const [w, h] = [1 + 1.1 * r(), 0.5 + 0.7 * r()];
      const out = Array.from({ length: 15 }, (_, i): P2 => {
        const a = (i / 15) * Math.PI * 2;
        const q = 0.75 + 0.4 * r();
        return [Math.cos(a) * w * q, Math.sin(a) * h * q];
      });
      // Not convex: a fan from its middle.
      out.forEach((a, i) => {
        const b = out[(i + 1) % out.length]!;
        if (cy + h * 1.2 < ROOF - 0.4)
          model.flat(p.plaster).prism([[0, 0], a, b], [cx, cy, WALL], X, Y, 0.05);
      });
    }
}

/** Unseen, behind the house: keeps the sun out of the air there, but for what falls into the windows. */
function shade(model: Model, p: Palette): void {
  const [z, far] = [BACK - 7, 7];
  const [dx, dy] = [(-SUN[0] / SUN[2]) * far, (-SUN[1] / SUN[2]) * far];
  const put = (x: P2, y: P2): void => slab(model, p.black, x, y, [z - 0.5, z]);
  for (const { x, y, window } of BAYS) {
    const [l, h] = [x - BAY / 2 + dx, x + BAY / 2 + dx];
    if (!window) {
      put([l, h], [DEEP - 4, 34]);
      continue;
    }
    const [cx, cy, w, v] = [x + dx, y + PANE.y + dy, PANE.w + 0.5, PANE.h + 0.6];
    put([l, cx - w], [DEEP - 4, 34]);
    put([cx + w, h], [DEEP - 4, 34]);
    put([cx - w, cx + w], [DEEP - 4, cy - v]);
    put([cx - w, cx + w], [cy + v, 34]);
  }
}

/** Stones up the edges of a wall, long and short by turns: what one kicks off has to be seen. */
export function quoins(
  model: Model,
  p: Palette,
  [x0, x1]: P2,
  [y0, y1]: P2,
  r: () => number,
  sides: readonly number[] = [-1, 1],
): void {
  const n = Math.max(1, Math.round((y1 - y0) / 0.8));
  const h = (y1 - y0) / n;
  const most = (x1 - x0) / 2 - 0.05;
  for (let i = 0; i < n; i++)
    for (const s of sides) {
      const w = Math.min(most, i % 2 ? 0.55 : 0.95);
      const x: P2 = s < 0 ? [x0 - 0.04, x0 + w] : [x1 - w, x1 + 0.04];
      const y: P2 = [y0 + h * i + 0.015, y0 + h * (i + 1) - 0.015];
      slab(model, p.edge, x, y, [FRONT - (i % 2 ? 1 : 0.6), FRONT + 0.03 + 0.03 * r()], 0.045);
    }
}

/** Brick that comes down from the roof, with stone along its lower edge; behind the way it goes down to the floor. */
function hanging(
  model: Model,
  p: Palette,
  x: number,
  w: number,
  base: number,
  floor: number,
): void {
  slab(model, p.wall, [x, x + w], [base + 0.42, ROOF], [WALL, FRONT]);
  quoins(model, p, [x, x + w], [base + 0.42, ROOF], random(Math.round(x)));
  const n = Math.max(1, Math.round(w / 2));
  for (let i = 0; i < n; i++)
    slab(
      model,
      p.kerb,
      [x + (w / n) * i + 0.01, x + (w / n) * (i + 1) - 0.01],
      [base, base + 0.42],
      [-1.75, FRONT + 0.06],
      0.05,
    );
  slab(model, p.dim, [x + 0.03, x + w - 0.03], [floor, base + 0.42], [WALL, -1.7]);
}

export function buildWalls(kit: Kit, level: Level, p: Palette): void {
  const model = new Model();
  const r = random(11);
  for (const bay of BAYS) wallOf(model, p, bay, r);
  piers(model, p, r);
  plaster(model, p, r);
  shade(model, p);
  const [roof] = level.solids.filter((s) => s.y === ROOF);
  if (roof) {
    const [l, h] = [roof.x, roof.x + roof.w];
    slab(model, p.dim, [l, h], [ROOF, ROOF + roof.h], [WALL, FRONT]);
    // Joists behind the way.
    for (let x = l + 2; x < h; x += 4)
      slab(model, p.dark, [x - 0.35, x + 0.35], [ROOF - 0.8, ROOF], [WALL, -2.4], 0.05);
    slab(model, p.dark, [l, h], [ROOF - 0.35, ROOF], [-2.6, -2.1], 0.05);
    for (const [a, b] of [
      [l - 2, l],
      [h - 2, h],
    ] as const)
      slab(model, p.wall, [a, b], [DEEP, ROOF], [WALL, FRONT + 1]);
  }
  for (const s of level.solids) {
    if (s.stuff !== "brick" || s.y <= 0 || s.y >= ROOF) continue;
    const under = level.solids.find(
      (f) => f.y === DEEP && f.x <= s.x + 0.1 && f.x + f.w >= s.x + s.w - 0.1,
    );
    hanging(model, p, s.x, s.w, s.y, under ? under.y + under.h : DEEP);
  }
  // Between the two that stand close: the back of the flue.
  slab(model, p.wall, [193.5, 196.3], [9.8, ROOF], [-3.4, -2.6]);
  // Drains: a low arch over the water in every gap between the floors.
  const floors = level.solids.filter((s) => s.y === DEEP).toSorted((a, b) => a.x - b.x);
  floors.forEach((s, i) => {
    const next = floors[i + 1];
    if (!next) return;
    const [a, b] = [s.x + s.w, next.x];
    if (b - a < 3 || level.ramps.some((q) => q.x === a)) return;
    slab(model, p.water, [a - 0.1, b + 0.1], [WATER - 0.3, WATER], [WALL, 4]);
    // Under the niches, clear of the piers.
    const under = BAYS.map((q) => q.x).filter((x) => x > a + 2 && x < b - 2);
    for (const x of under.length > 0 ? under : [(a + b) / 2]) {
      const half = Math.min(1.7, (b - a) / 2 - 0.6);
      const bow = arch(half, half * 0.8, 12);
      model
        .flat(p.black)
        .prism([...bow, [half, -1.5], [-half, -1.5]], [x, WATER + 0.6, WALL], X, Y, 0.05);
      voussoirs(model, p, [x, WATER + 0.6, WALL], [half, half * 0.8], 11, 0.5, r);
    }
  });
  kit.place(model);
  outside(kit, p);
}
