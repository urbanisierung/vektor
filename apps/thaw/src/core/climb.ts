/** The climb of the day: a tower whose floors follow from the date. Every kind of floor is passable, whichever lies above or below; `climb.test.ts` plays towers whole. */
import { Chance, seedOf } from "./chance";
import { build, type Hall, type HallPlan, type Thing } from "./hall";
import type { Draw } from "./halls";
import { draw } from "./halls";

const WIDE = 24;
const HIGH = 6;
export const FLOORS = 10;
export interface Tower {
  hall: Hall;
  /** Where one stands when a floor is done, from below; the last is the way out. */
  posts: { x: number; y: number }[];
  /** Minute of the hour at which it begins. */
  minute: number;
}
interface Floor {
  /** Between the columns 4 and 18, over a floor whose upper side is at height 1. */
  build(r: Draw): void;
  legend: Record<string, Thing>;
}
const pit = (r: Draw, x: number, w: number): void => r(" ", x, 0, w, 1);
/** Letters are renamed floor by floor, so that every one may use the same. */
const KINDS: readonly Floor[] = [
  // Thin ice over nothing.
  { build: (r) => r("a", 8, 0, 6), legend: { a: { kind: "floor", crack: 0, to: 99 } } },
  // A leap, a rest, a leap.
  { build: (r) => (pit(r, 5, 3), pit(r, 12, 4)), legend: {} },
  // Two pipes.
  {
    build: (r) => (r("a", 7, 1, 1, 5), r("b", 12, 1, 1, 5)),
    legend: { a: { kind: "piston", beat: 3, down: 1 }, b: { kind: "piston", beat: 3, down: 1, at: 0.45 } }, // prettier-ignore
  },
  // A pendulum over a gap.
  {
    build: (r) => (pit(r, 8, 2), r("a", 13, 5)),
    legend: { a: { kind: "skate", long: 4.3, beat: 2.7, swing: 0.75 } },
  },
  // Icicles, and ice under them.
  {
    build: (r) => (r("a", 9, 0, 3), r("b", 6, 5), r("b", 10, 5), r("b", 14, 5)),
    legend: { a: { kind: "floor", crack: 0, to: 99 }, b: { kind: "icicle", from: 0, to: 99 } },
  },
  // Wind, and what one could be blown into.
  {
    build: (r) => (r("a", 7, 1, 4, 3), pit(r, 12, 3)),
    legend: { a: { kind: "breath", beat: 4, on: 1.4, push: -1.8 } },
  },
  // A guard.
  { build: (r) => r("a", 12, 1), legend: { a: { kind: "foe", foe: "page" } } },
  { build: (r) => r("a", 11, 1), legend: { a: { kind: "foe", foe: "pike" } } },
  // Low under a beam.
  { build: (r) => (r("#", 7, 2, 6, 4), pit(r, 15, 2)), legend: {} },
  // Up and over.
  { build: (r) => (r("#", 8, 1, 2, 2), pit(r, 11, 3)), legend: {} },
  // A door of thin ice.
  {
    build: (r) => (r("a", 10, 1, 1, 5), r("b", 13, 0, 3)),
    legend: { a: { kind: "ice", thin: true, look: "wall" }, b: { kind: "floor", crack: 0, to: 99 } }, // prettier-ignore
  },
];
const guard = (n: number): boolean => n === 6 || n === 7;
export const FLOOR_KINDS = KINDS.length;

/** `kinds`: which floors, from below; else they are drawn by lot. */
export function towerOf(day: string, kinds?: readonly number[]): Tower {
  const chance = new Chance(seedOf(`climb ${day}`));
  const list: number[] = [...(kinds ?? [])];
  const last = (): number => list.at(-1) ?? -1;
  while (list.length < (kinds?.length ?? FLOORS)) {
    const k = chance.below(KINDS.length);
    // Never the same twice in a row, never guard upon guard.
    if (k !== last() && !(guard(k) && list.slice(-3).some(guard))) list.push(k);
  }
  const legend: Record<string, Thing> = {};
  const floors = list.length;
  const high = floors * HIGH + 7;
  const plan: HallPlan = draw("tower", "The Tower", WIDE, high, (r) => {
    r("#", 0, 0, WIDE, 1);
    for (let f = 0; f <= floors; f++) {
      const y = f * HIGH;
      // Every other floor is seen in a mirror: one goes to and fro.
      const flip = f % 2 === 1;
      const put: Draw = (c, x, dy, w = 1, h = 1) => {
        const own = c === "#" || c === " " ? c : String.fromCharCode(0x100 + f * 4 + c.charCodeAt(0) - 97); // prettier-ignore
        r(own, flip ? WIDE - x - w : x, y + dy, w, h);
      };
      if (f > 0) {
        r("#", 0, y, WIDE, 1);
        // Where one came up.
        r(" ", flip ? 20 : 1, y, 3, 1);
      }
      r("#", 0, y, 1, HIGH);
      r("#", WIDE - 1, y, 1, HIGH);
      if (f === floors) break;
      const kind = KINDS[list[f]!]!;
      kind.build(put);
      for (const [c, t] of Object.entries(kind.legend)) legend[String.fromCharCode(0x100 + f * 4 + c.charCodeAt(0) - 97)] = mirrored(t, flip); // prettier-ignore
      // The step from which one reaches the next.
      put("#", 19, 1, 4, 3);
      if (f % 3 === 0) r("B", flip ? WIDE - 6 : 5, y + 1);
    }
    r("S", 2, 1);
    const flip = floors % 2 === 1;
    r("E", flip ? 1 : WIDE - 3, floors * HIGH + 1, 2, 3);
  }, legend); // prettier-ignore
  const flip = floors % 2 === 1;
  const all: HallPlan = { ...plan, legend: { ...plan.legend, E: { kind: "exit", to: "dawn", way: flip ? -1 : 1 } } }; // prettier-ignore
  const posts = list.map((_, f) => ({ x: f % 2 ? 4.5 : WIDE - 4.5, y: (f + 1) * HIGH + 1 })); // prettier-ignore
  return { hall: build(all), posts, minute: 2 + chance.below(40) };
}
function mirrored(t: Thing, flip: boolean): Thing {
  return flip && t.kind === "breath" && t.push ? { ...t, push: -t.push } : t;
}
