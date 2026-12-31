/** Draws a level: houses, snow, things. What is drawn here is what the rules know and what the scene shows. */
import type { Decor, Door, HouseStyle, Level, P, Stock, Way } from "./level";
import { crowd } from "./level";
import { M } from "./tuning";

export type Roof = "flat" | "gable" | "steep" | "left" | "right" | "step" | "none";
export interface HouseLook {
  roof?: Roof;
  style?: HouseStyle;
  hue?: number;
  windows?: boolean;
  /** Where the house begins, if not at the bottom. */
  from?: number;
}

/** Whether a point lies in an outline. */
export function inside(points: readonly P[], x: number, y: number): boolean {
  let yes = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[i]!;
    const [bx, by] = points[j]!;
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) yes = !yes;
  }
  return yes;
}

export class Draft {
  readonly cells: Uint8Array;
  readonly level: Level;
  private seed = 1;

  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.cells = new Uint8Array(w * h);
    this.level = {
      id: "",
      name: "",
      part: 0,
      w,
      h,
      cells: this.cells,
      doors: [],
      beds: [],
      cats: [],
      bells: [],
      cocks: [],
      draughts: [],
      lines: [],
      lifts: [],
      hands: [],
      saws: [],
      storks: [],
      decor: [],
      stock: {},
      need: 1,
      par: 0,
      plan: [],
      says: "",
    };
  }
  /** Fills cells whose middle lies in the outline; soft things only where air is. */
  poly(m: number, points: readonly P[], over = m === M.hard || m === M.air): this {
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]);
    const [x0, x1] = [Math.max(0, Math.floor(Math.min(...xs))), Math.min(this.w - 1, Math.ceil(Math.max(...xs)))]; // prettier-ignore
    const [y0, y1] = [Math.max(0, Math.floor(Math.min(...ys))), Math.min(this.h - 1, Math.ceil(Math.max(...ys)))]; // prettier-ignore
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const i = y * this.w + x;
        if (!over && this.cells[i] !== M.air) continue;
        if (inside(points, x + 0.5, y + 0.5)) this.cells[i] = m;
      }
    return this;
  }
  box(m: number, x: number, y: number, w: number, h: number): this {
    return this.poly(m, [
      [x, y],
      [x + w, y],
      [x + w, y + h],
      [x, y + h],
    ]);
  }
  snow(x: number, y: number, w: number, h: number): this {
    return this.box(M.snow, x, y, w, h);
  }
  thatch(x: number, y: number, w: number, h: number): this {
    return this.box(M.thatch, x, y, w, h);
  }
  loose(points: readonly P[]): this {
    return this.poly(M.loose, points);
  }
  glass(x: number, y: number, w: number, h = 1): this {
    return this.box(M.glass, x, y, w, h);
  }
  board(x: number, y: number, w: number, h = 1): this {
    return this.box(M.board, x, y, w, h);
  }
  water(x: number, y: number, w: number, h: number): this {
    return this.box(M.water, x, y, w, h);
  }
  /** Takes everything away. */
  hole(x: number, y: number, w: number, h: number): this {
    return this.box(M.air, x, y, w, h);
  }
  /** Something built: solid for good. */
  body(points: P[], style: HouseStyle = "stone", windows = false, hue = 0): this {
    this.poly(M.hard, points);
    const twice = points.reduce((sum, [x, y], i) => {
      const [u, v] = points[(i + 1) % points.length]!;
      return sum + x * v - u * y;
    }, 0);
    this.level.decor.push({ kind: "body", style, points: twice < 0 ? points.toReversed() : points, hue, windows, seed: this.seed++ }); // prettier-ignore
    return this;
  }
  wall(x: number, y: number, w: number, h: number, style: HouseStyle = "stone"): this {
    return this.body(
      [
        [x, y],
        [x + w, y],
        [x + w, y + h],
        [x, y + h],
      ],
      style,
    );
  }
  /** A house `w` wide whose walls are `h` high; the roof comes on top. */
  house(x: number, w: number, h: number, look: HouseLook = {}): this {
    const { roof = "gable", style = "plaster", windows = true, from = 0 } = look;
    const hue = look.hue ?? this.seed % 6;
    const r = x + w;
    const top: P[] =
      roof === "gable"
        ? [
            [r, h],
            [x + w / 2, h + w / 4],
            [x, h],
          ]
        : roof === "steep"
          ? [
              [r, h],
              [x + w / 2, h + w / 2],
              [x, h],
            ]
          : roof === "left"
            ? [
                [r, h],
                [x, h + w / 2],
              ]
            : roof === "right"
              ? [
                  [r, h + w / 2],
                  [x, h],
                ]
              : roof === "step"
                ? steps(x, w, h)
                : [
                    [r, h],
                    [x, h],
                  ];
    return this.body([[x, from], [r, from], ...top], style, windows, hue);
  }
  /** Only to look at, behind the others. */
  behind(x: number, w: number, h: number, look: HouseLook = {}): this {
    const cells = this.cells.slice();
    this.house(x, w, h, look);
    this.cells.set(cells);
    (this.level.decor.at(-1) as Extract<Decor, { kind: "body" }>).back = true;
    return this;
  }
  prop(kind: Exclude<Decor["kind"], "body" | "chimney">, x: number, y: number): this {
    this.level.decor.push({ kind, x, y });
    return this;
  }
  chimney(x: number, y: number, smoke = true): this {
    this.level.decor.push({ kind: "chimney", x, y, smoke });
    return this;
  }
  door(x: number, y: number, dir: Way, count: number, every: number, from = 60): this {
    this.level.doors.push({ x, y, dir, count, every, from } satisfies Door);
    return this;
  }
  bed(x: number, y: number, room?: number): this {
    this.level.beds.push(room === undefined ? { x, y } : { x, y, room });
    return this;
  }
  cat(x: number, y: number): this {
    this.level.cats.push({ x, y });
    return this;
  }
  bell(x: number, y: number, r = 24): this {
    this.level.bells.push({ x, y, r });
    return this;
  }
  cock(x: number, y: number, r: number, every: number, at = every): this {
    this.level.cocks.push({ x, y, r, every, at });
    return this;
  }
  draught(x0: number, x1: number, y0: number, y1: number): this {
    this.level.draughts.push({ x0, x1, y0, y1 });
    return this;
  }
  line(x1: number, y1: number, x2: number, y2: number): this {
    this.level.lines.push({ x1, y1, x2, y2 });
    return this;
  }
  lift(x1: number, y1: number, x2: number, y2: number, w: number, pace = 6, rest = 150): this {
    this.level.lifts.push({ x1, y1, x2, y2, w, pace, rest });
    return this;
  }
  hand(x: number, y: number, len: number, every: number, at = 0, both = false): this {
    this.level.hands.push({ x, y, len, every, at, both });
    return this;
  }
  saw(x: number, y: number, len: number, tilt: Way): this {
    this.level.saws.push({ x, y, len, tilt });
    return this;
  }
  stork(x: number, y: number, tx: number, ty: number, dir: Way): this {
    this.level.storks.push({ x, y, tx, ty, dir });
    return this;
  }
}
/** Stepped gable: two up, three along. */
function steps(x: number, w: number, h: number): P[] {
  const out: P[] = [[x + w, h]];
  const n = Math.max(1, Math.floor((w - 6) / 6));
  for (let k = 0; k < n; k++) out.push([x + w - 3 * k - 3, h + 2 * k], [x + w - 3 * k - 3, h + 2 * k + 2]); // prettier-ignore
  for (let k = n - 1; k >= 0; k--)
    out.push([x + 3 * k + 3, h + 2 * k + 2], [x + 3 * k + 3, h + 2 * k]);
  out.push([x, h]);
  return out;
}

export interface Recipe {
  id: string;
  name: string;
  says: string;
  /** Default 128 by 72. */
  size?: [number, number];
  stock: Stock;
  /** Default: all but one or two. */
  need?: number;
  par: number;
  draw(t: Draft): void;
  plan: string[];
}
export function build(recipe: Recipe, part: number): Level {
  const t = new Draft(...(recipe.size ?? [128, 72]));
  recipe.draw(t);
  const { level } = t;
  const { id, name, says, stock, par, plan } = recipe;
  const all = crowd(level);
  return Object.assign(level, { id, name, says, stock, par, plan, part, need: recipe.need ?? Math.max(1, Math.floor(all * 0.8)) }); // prettier-ignore
}
