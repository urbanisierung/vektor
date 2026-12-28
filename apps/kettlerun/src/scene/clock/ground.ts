/** What one stands on: piers of brick with caps of stone, baulks and ledges of oak, a block of brass. */
import { breathe, type V3 } from "@vektor/shell";
import type { Ledge, Level, Solid } from "../../core/level";
import { ball } from "../../look/forms";
import { type Kit, Model, random } from "../../look/kit";
import {
  BACK,
  chain,
  DEEP,
  FRONT,
  FRONTS,
  knob,
  type P2,
  type Palette,
  slab,
  WALL,
  Y,
  Z,
} from "./plan";

const THICK = 0.46;

/** Stones up the edges of a pier, long and short by turns. */
function quoins(
  model: Model,
  p: Palette,
  [x0, x1]: P2,
  [y0, y1]: P2,
  r: () => number,
  sides: readonly number[],
): void {
  const n = Math.max(1, Math.round((y1 - y0) / 0.86));
  const h = (y1 - y0) / n;
  const most = (x1 - x0) / 2 - 0.03;
  for (let i = 0; i < n; i++)
    for (const s of sides) {
      const w = Math.min(most, i % 2 ? 0.6 : 1.05);
      const x: P2 = s < 0 ? [x0 - 0.03, x0 + w] : [x1 - w, x1 + 0.03];
      slab(
        model,
        r() < 0.75 ? p.stone : p.dull,
        x,
        [y0 + h * i + 0.015, y0 + h * (i + 1) - 0.015],
        [FRONT - 1, FRONT + 0.05 + 0.04 * r()],
        0.05,
      );
    }
}

/** An anchor that holds a beam behind the brick: a plate like an S. */
function anchor(model: Model, p: Palette, x: number, y: number, size: number): void {
  const path = Array.from({ length: 17 }, (_, i): V3 => {
    const t = (i / 16) * 2 - 1;
    const a = t * 2.5;
    return [x + Math.sin(a) * 0.34 * size, y + t * 0.85 * size, FRONT + 0.1];
  });
  model.round(p.iron).pipe(path, 0.075 * size, 7);
  knob(
    model,
    p.iron,
    [x, y],
    [
      [FRONT, 0.2 * size],
      [FRONT + 0.15, 0.2 * size],
      [FRONT + 0.22, 0.12 * size],
      [FRONT + 0.24, 0],
    ],
    12,
  );
}

/** Slabs from the front to the back; the first row is light and worn: here one walks. */
function caps(model: Model, p: Palette, [x0, x1]: P2, top: number, r: () => number): void {
  const rows = [FRONT + 0.16, -0.7, -2.5, BACK];
  for (let j = 0; j < 3; j++) {
    let x = x0 - (j === 0 ? 0.1 : 0);
    const end = x1 + (j === 0 ? 0.1 : 0);
    while (x < end - 0.01) {
      let w = 1.9 + 1.7 * r();
      if (end - x - w < 1.3) w = end - x;
      const y = top - (j === 0 ? 0.01 : 0.03) * r();
      const front = rows[j]! - (j === 0 ? 0.04 * r() : 0.03);
      slab(
        model,
        j === 0 ? p.cap : p.stone,
        [x + 0.022, x + w - 0.022],
        [top - THICK, y],
        [rows[j + 1]! + 0.03, front],
        0.06,
      );
      x += w;
    }
  }
}

function pier(model: Model, p: Palette, s: Solid, level: Level, r: () => number): void {
  const [x0, x1, top] = [s.x, s.x + s.w, s.y + s.h];
  const low = Math.max(s.y, top - 15);
  slab(model, p.front, [x0, x1], [low, top - THICK], [BACK, FRONT]);
  slab(model, p.dim, [x0 + 0.06, x1 - 0.06], [top - THICK, top - 0.08], [BACK + 0.05, FRONT]);
  // Sides that touch the next pier are not seen.
  const open = [-1, 1].filter(
    (k) =>
      !level.solids.some(
        (q) =>
          q !== s &&
          q.stuff === "brick" &&
          (k < 0
            ? Math.abs(q.x + q.w - x0) < 0.02 && q.y + q.h >= top
            : Math.abs(q.x - x1) < 0.02 && q.y + q.h >= top && q.y <= s.y),
      ),
  );
  quoins(model, p, [x0, x1], [low, top - THICK], r, open);
  if (
    !level.solids.some(
      (q) => q !== s && q.stuff === "brick" && q.y === top && q.x <= x0 && q.x + q.w >= x1,
    )
  )
    caps(model, p, [x0, x1], top, r);
  // A band under the cap that throws a shadow, and the anchors.
  slab(
    model,
    p.dull,
    [x0 - 0.05, x1 + 0.05],
    [top - THICK - 0.26, top - THICK],
    [BACK, FRONT + 0.09],
    0.05,
  );
  if (s.w > 7)
    for (let x = x0 + 3.2; x < x1 - 2; x += 8.4) {
      // Where a train of wheels turns there is no room.
      if (FRONTS.every(([q, , side]) => (x - q) * side < -2.4 || (x - q) * side > 6.4))
        anchor(model, p, x, top - 1.75, 0.8);
    }
}

/** A wall that hangs from above: stone along its lower edge, and behind the way it goes on down. */
function hanging(model: Model, p: Palette, s: Solid, floor: number, r: () => number): void {
  const [x0, x1, top] = [s.x, s.x + s.w, Math.min(s.y + s.h, s.y + 16)];
  slab(model, p.front, [x0, x1], [s.y + 0.44, top - THICK], [BACK, FRONT]);
  quoins(model, p, [x0, x1], [s.y + 0.44, top - THICK], r, [-1, 1]);
  caps(model, p, [x0, x1], top, r);
  const n = Math.max(1, Math.round(s.w / 1.5));
  for (let i = 0; i < n; i++)
    slab(
      model,
      p.cap,
      [x0 + (s.w / n) * i + 0.012, x0 + (s.w / n) * (i + 1) - 0.012],
      [s.y, s.y + 0.44],
      [-1.75, FRONT + 0.1],
      0.06,
    );
  slab(model, p.dim, [x0 + 0.03, x1 - 0.03], [floor, s.y + 0.44], [BACK, -1.72]);
}

/** Straps of iron around a post. */
function strapped(
  model: Model,
  p: Palette,
  [x0, x1]: P2,
  [z0, z1]: P2,
  at: readonly number[],
  w = 0.13,
): void {
  for (const y of at) {
    slab(model, p.iron, [x0 - 0.05, x1 + 0.05], [y - w, y + w], [z0 - 0.05, z1 + 0.06], 0.02);
    for (let i = 0; i < 3; i++)
      knob(
        model,
        p.iron,
        [x0 + ((i + 0.5) / 3) * (x1 - x0), y],
        [
          [z1 + 0.05, 0.075],
          [z1 + 0.11, 0.06],
          [z1 + 0.13, 0],
        ],
        8,
      );
  }
}

function baulk(model: Model, p: Palette, s: Solid): void {
  const [x0, x1, y0, y1] = [s.x, s.x + s.w, s.y, s.y + s.h];
  if (s.h < 3) {
    // Two sawn logs, one across the other.
    const half = s.h / 2;
    slab(model, p.oak, [x0 + 0.05, x1 - 0.05], [y0, y0 + half - 0.02], [-1.5, 1.3], 0.07);
    for (let i = 0; i < 2; i++) {
      const w = s.w / 2;
      slab(
        model,
        p.top,
        [x0 + w * i + 0.01, x0 + w * (i + 1) - 0.01],
        [y0 + half, y1],
        [-1.7, 1.5],
        0.07,
      );
      // Rings of the end that looks at the camera.
      for (const q of [0.4, 0.22])
        knob(
          model,
          p.dark,
          [x0 + w * (i + 0.5), y0 + half * 1.5],
          [
            [1.5, q],
            [1.512, q - 0.012],
            [1.512, q - 0.028],
            [1.5, q - 0.04],
          ],
          20,
        );
    }
    for (const x of [x0 + 0.35, x1 - 0.35])
      slab(model, p.iron, [x - 0.1, x + 0.1], [y0, y0 + half], [1.3, 1.36], 0.015);
    return;
  }
  // A post, its corners taken off, with a cap.
  slab(model, p.oak, [x0, x1], [y0 + 0.5, y1 - 0.36], [-1.35, 1.35], 0.16);
  slab(model, p.dark, [x0 - 0.08, x1], [y0, y0 + 0.5], [-1.6, 1.55], 0.08);
  slab(model, p.top, [x0, x1], [y1 - 0.36, y1], [-1.6, 1.6], 0.05);
  strapped(model, p, [x0, x1], [-1.35, 1.35], [y0 + 1.6, y0 + 3.5, y1 - 1.3]);
}

function brassBlock(model: Model, p: Palette, s: Solid): void {
  const [x0, x1, y0, y1] = [s.x, s.x + s.w, s.y, s.y + s.h];
  const [xm, ym] = [(x0 + x1) / 2, (y0 + y1) / 2];
  slab(model, p.brass, [x0, x1], [y0 + 0.24, y1], [-1.4, 1.4], 0.1);
  slab(model, p.old, [x0 - 0.06, x1 + 0.06], [y0, y0 + 0.26], [-1.5, 1.5], 0.06);
  // A sunk panel with a star turned into it.
  for (const [q, w] of [
    [0.62, 0.05],
    [0.5, 0.025],
  ] as const)
    knob(
      model,
      p.gold,
      [xm, ym + 0.1],
      [
        [1.4, q + w],
        [1.45, q + w * 0.6],
        [1.45, q - w * 0.6],
        [1.4, q - w],
      ],
      40,
    );
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const long = k % 2 ? 0.26 : 0.42;
    model.flat(p.gold).prism(
      [
        [0, -0.07],
        [long, 0],
        [0, 0.07],
      ],
      [xm, ym + 0.1, 1.42],
      [Math.cos(a), Math.sin(a), 0],
      [-Math.sin(a), Math.cos(a), 0],
      0.03,
    );
  }
  for (const x of [x0 + 0.2, x1 - 0.2])
    for (const y of [y0 + 0.46, y1 - 0.2])
      knob(
        model,
        p.steel,
        [x, y],
        [
          [1.4, 0.1],
          [1.46, 0.09],
          [1.47, 0],
        ],
        10,
      );
}

/** A thick plank with iron at its ends, its top at `y`. */
export function board(
  model: Model,
  p: Palette,
  x: number,
  y: number,
  w: number,
  r: () => number,
): void {
  const rows = [-1.45, -0.5, 0.42, 1.32];
  for (let i = 0; i < 3; i++)
    slab(
      model,
      p.top,
      [x + 0.012 * r(), x + w - 0.012 * r()],
      [y - 0.3, y - 0.01 * r()],
      [rows[i]! + 0.012, rows[i + 1]! - 0.012],
      0.045,
    );
  // The beam under it.
  slab(model, p.oak, [x + 0.1, x + w - 0.1], [y - 0.82, y - 0.3], [-0.6, 0.78], 0.07);
  for (const q of [x + 0.42, x + w - 0.42]) {
    slab(model, p.iron, [q - 0.11, q + 0.11], [y - 0.87, y - 0.29], [-0.65, 0.84], 0.02);
    slab(model, p.iron, [q - 0.11, q + 0.11], [y - 0.36, y + 0.006], [1.27, 1.36], 0.02);
    for (const d of [-0.44, -0.7])
      knob(
        model,
        p.iron,
        [q, y + d],
        [
          [0.83, 0.06],
          [0.88, 0.05],
          [0.9, 0],
        ],
        8,
      );
  }
}

function ledgeOf(
  model: Model,
  p: Palette,
  l: Ledge,
  floor: number | undefined,
  r: () => number,
): void {
  board(model, p, l.x, l.y, l.w, r);
  for (const q of [l.x + 0.42, l.x + l.w - 0.42])
    if (floor === undefined) {
      // Over the gaps: chains that come down behind it.
      chain(model, p.iron, [q, l.y + 14, -1.62], 14.2);
      ball(model.round(p.iron), [q, l.y - 0.1, -1.6], [0.13, 0.13, 0.13], 10);
    } else {
      slab(model, p.dark, [q - 0.19, q + 0.19], [floor, l.y + 0.55], [-1.86, -1.48], 0.05);
      model.flat(p.dark).prism(
        [
          [-1.5, l.y - 1.9],
          [-1.5, l.y - 1.45],
          [-0.3, l.y - 0.8],
          [0.12, l.y - 0.8],
        ],
        [q, 0, 0],
        Z,
        Y,
        0.12,
      );
      slab(model, p.iron, [q - 0.24, q + 0.24], [floor, floor + 0.35], [-1.9, -1.44], 0.03);
    }
}

export async function buildGround(kit: Kit, level: Level, p: Palette): Promise<void> {
  const model = new Model();
  const r = random(23);
  for (const s of level.solids) {
    if (s.stuff === "beam") baulk(model, p, s);
    else if (s.stuff === "brass") brassBlock(model, p, s);
    else {
      const under = level.solids.find(
        (q) =>
          q.stuff === "brick" &&
          q !== s &&
          q.x <= s.x + 0.1 &&
          q.x + q.w >= s.x + s.w - 0.1 &&
          q.y + q.h < s.y,
      );
      if (s.y > DEEP && under) hanging(model, p, s, under.y + under.h, r);
      else pier(model, p, s, level, r);
    }
  }
  await breathe();
  for (const l of level.ledges) {
    const under = level.solids.filter((s) => s.y === DEEP && s.x <= l.x && s.x + s.w >= l.x + l.w);
    ledgeOf(model, p, l, under[0] && under[0].y + under[0].h, r);
  }
  // What the pendulums swing from: an arm of oak out of the wall, a cheek of iron on both sides of the rod.
  for (const f of level.foes) {
    if (f.kind !== "pendulum") continue;
    slab(model, p.oak, [f.x - 0.42, f.x + 0.42], [f.y + 0.3, f.y + 1.2], [WALL, 0.72], 0.08);
    slab(model, p.iron, [f.x - 0.47, f.x + 0.47], [f.y + 0.25, f.y + 1.25], [0.34, 0.6], 0.02);
    for (const z of [-0.3, 0.2])
      slab(model, p.iron, [f.x - 0.2, f.x + 0.2], [f.y - 0.26, f.y + 0.32], [z, z + 0.1], 0.03);
    knob(
      model,
      p.gold,
      [f.x, f.y],
      [
        [-0.36, 0],
        [-0.36, 0.1],
        [0.34, 0.1],
        [0.36, 0.2],
        [0.42, 0.18],
        [0.44, 0],
      ],
      16,
    );
  }
  await kit.settle(model);
}
