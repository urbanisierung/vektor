/** A hall as it is written down, and as the rules read it. A letter is a metre wide and high; what it stands for says the legend. */
import type { FoeKind } from "./tuning";

export type HallId =
  | "gate"
  | "gallery"
  | "ball"
  | "kitchen"
  | "organ"
  | "library"
  | "bears"
  | "aqueduct"
  | "garden"
  | "clock"
  | "roofs"
  | "heart"
  /** Of the climb of the day, and of the lesson. */
  | "tower"
  | "lesson";

/** What the picture makes of a piece of ice. */
export type IceLook = "wall" | "block" | "bridge" | "snow" | "column" | "wreck" | "frame";
export type Thing =
  /** Solid from one minute to another. `thin`: the ember melts it, too. */
  | { kind: "ice"; from?: number; to?: number; thin?: boolean; look?: IceLook; slick?: boolean }
  /** Thin floor, cell by cell: breaks underfoot from the minute `crack` on, is gone at `to`. */
  | { kind: "floor"; crack: number; to: number }
  | { kind: "door"; to: number }
  | { kind: "gate"; hold: number }
  | { kind: "plate"; opens: string; frozen?: number }
  | { kind: "cascade"; to: number }
  | { kind: "icicle"; from: number; to: number }
  | { kind: "skate"; long: number; beat: number; at?: number; swing?: number; from?: number; to?: number; bell?: boolean } // prettier-ignore
  | { kind: "piston"; beat: number; down: number; at?: number; from?: number; to?: number }
  | { kind: "breath"; beat: number; on: number; at?: number; push?: number; to?: number }
  | { kind: "brazier" }
  | { kind: "guest"; who: number }
  | { kind: "bird"; id: number }
  | { kind: "exit"; to: HallId | "dawn"; way: -1 | 1 }
  | { kind: "foe"; foe: FoeKind; from?: number; to?: number }
  | { kind: "eskil" }
  | { kind: "start" };
export type Kind = Thing["kind"];
/** Water between two uprights and over a floor. `level`: pairs of minute and height, in between it rises evenly. */
export interface Pool {
  x: number;
  y: number;
  w: number;
  level: readonly (readonly [minute: number, y: number])[];
  /** It runs, and puts the ember out. */
  cold?: boolean;
}
export interface HallPlan {
  id: HallId;
  name: string;
  /** Top row first. `#` stone, `%` stone as smooth as glass, blank air. */
  map: string;
  legend: Readonly<Record<string, Thing>>;
  pools?: readonly Pool[];
  /** Metres that lie before the hall as it was drawn, and where its two halves meet. */
  shift?: number;
  seam?: number;
}
export interface Placed {
  spec: Thing;
  kind: Kind;
  letter: string;
  /** Lower left corner and size, metres. */
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Hall {
  id: HallId;
  name: string;
  w: number;
  h: number;
  /** 0 air, 1 stone, 2 smooth. Row by row from below. */
  stone: Uint8Array;
  things: Placed[];
  pools: readonly Pool[];
  start: { x: number; y: number };
  shift: number;
  seam: number;
  /** Index of the thing that fills a cell, -1 for none; only of those that can be solid. */
  owner: Int16Array;
}

const SOLID: ReadonlySet<Kind> = new Set(["ice", "floor", "door", "gate", "piston"]);
/** Things that take a cell each, however many stand side by side. */
const SINGLE: ReadonlySet<Kind> = new Set(["floor", "icicle", "skate", "plate", "brazier", "guest", "bird", "foe", "start"]); // prettier-ignore
export const canBeSolid = (kind: Kind): boolean => SOLID.has(kind);

export function build(plan: HallPlan): Hall {
  const rows = plan.map
    .replace(/^\n/, "")
    .replace(/\n\s*$/, "")
    .split("\n");
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const at = (x: number, y: number): string => rows[h - 1 - y]?.[x] ?? " ";
  const stone = new Uint8Array(w * h);
  const owner = new Int16Array(w * h).fill(-1);
  const things: Placed[] = [];
  const seen = new Uint8Array(w * h);
  let start: Hall["start"] | null = null;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const c = at(x, y);
      if (c === " ") continue;
      if (c === "#" || c === "%") {
        stone[y * w + x] = c === "#" ? 1 : 2;
        continue;
      }
      if (seen[y * w + x]) continue;
      const spec = plan.legend[c];
      if (!spec) throw new Error(`${plan.id}: "${c}" at ${x},${y} is not in the legend`);
      let [wide, high] = [1, 1];
      if (!SINGLE.has(spec.kind)) {
        while (at(x + wide, y) === c) wide++;
        while (Array.from({ length: wide }, (_, i) => at(x + i, y + high)).every((v) => v === c))
          high++;
      }
      for (let j = 0; j < high; j++)
        for (let i = 0; i < wide; i++) {
          seen[(y + j) * w + x + i] = 1;
          if (SOLID.has(spec.kind)) owner[(y + j) * w + x + i] = things.length;
        }
      if (spec.kind === "start") start = { x: x + 0.5, y };
      else things.push({ spec, kind: spec.kind, letter: c, x, y, w: wide, h: high });
    }
  if (!start) throw new Error(`${plan.id}: no start`);
  return { id: plan.id, name: plan.name, w, h, stone, things, pools: plan.pools ?? [], start, shift: plan.shift ?? 0, seam: plan.seam ?? w, owner }; // prettier-ignore
}
export function levelOf(pool: Pool, minute: number): number {
  const { level } = pool;
  let before = level[0]!;
  for (const point of level) {
    if (minute < point[0]) {
      const k = (minute - before[0]) / (point[0] - before[0] || 1);
      return k <= 0 ? before[1] : before[1] + (point[1] - before[1]) * k;
    }
    before = point;
  }
  return before[1];
}
