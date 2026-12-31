/** Pictures without words: scratched with a fingernail into a frosted pane, line by line, with a light behind it. */
import { Chance } from "../core/chance";
import { el } from "./dom";

type Point = readonly [x: number, y: number];
interface Stroke {
  points: Point[];
  wide: number;
  /** Filled as a surface instead of drawn as a line. */
  solid?: boolean;
}
export type SceneId = "sleigh" | "bargain" | "wall" | "ember" | "dancers" | "bear" | "hand" | "two" | "sleighs" | "feast" | "flood" | "crown"; // prettier-ignore

/** Draws on a pane 160 wide and 90 high. */
class Nail {
  readonly strokes: Stroke[] = [];
  private chance = new Chance(5);
  line(points: readonly Point[], wide = 0.55): this {
    this.strokes.push({ points: smooth(points), wide });
    return this;
  }
  /** Straight from point to point. */
  sharp(points: readonly Point[], wide = 0.55): this {
    this.strokes.push({ points: points.flatMap((p, i) => (i ? [p] : [p])), wide });
    return this;
  }
  surface(points: readonly Point[]): this {
    this.strokes.push({ points: [...smooth([...points, points[0]!])], wide: 0.3, solid: true });
    return this;
  }
  ring(x: number, y: number, r: number, wide = 0.55, from = 0, to = Math.PI * 2, flat = 1): this {
    const n = 26;
    this.strokes.push({ wide, points: Array.from({ length: n + 1 }, (_, i): Point => {
      const a = from + ((to - from) * i) / n;
      return [x + Math.cos(a) * r, y + Math.sin(a) * r * flat];
    }) }); // prettier-ignore
    return this;
  }
  /** Snow: short strokes along a line. */
  ground(y: number, a = 4, b = 156): this {
    const points: Point[] = [];
    for (let x = a; x <= b; x += 8) points.push([x, y + this.chance.next() * 1.6 - 0.8]);
    return this.line(points, 0.5);
  }
  flakes(count: number, low = 60): this {
    for (let i = 0; i < count; i++) {
      const [x, y] = [6 + this.chance.next() * 148, 5 + this.chance.next() * low];
      this.sharp([[x - 0.7, y], [x + 0.7, y]], 0.35).sharp([[x, y - 0.7], [x, y + 0.7]], 0.35); // prettier-ignore
    }
    return this;
  }
  fir(x: number, y: number, h: number): this {
    const p: Point[] = [[x, y - h]];
    for (let i = 1; i <= 4; i++) {
      const w = h * 0.075 * i;
      p.push([x + w, y - h + (h * i) / 4.6], [x + w * 0.45, y - h + (h * i) / 4.6 - 0.4]);
    }
    const left = p.slice(1).map(([a, b]): Point => [2 * x - a, b]).toReversed(); // prettier-ignore
    return this.sharp([...p, [x + 0.6, y], [x - 0.6, y], ...left, p[0]!], 0.4);
  }
  /** The palace: towers of different height, windows, a gate. */
  palace(x: number, y: number, s: number): this {
    for (const [dx, w, h] of [
      [-22, 7, 26],
      [-11, 8, 40],
      [2, 10, 54],
      [15, 8, 36],
      [26, 6, 22],
    ] as const) {
      const [a, b, t] = [x + dx * s, x + (dx + w) * s, y - h * s];
      this.sharp(
        [
          [a, y],
          [a, t],
          [(a + b) / 2, t - w * 1.5 * s],
          [b, t],
          [b, y],
        ],
        0.5,
      );
      this.sharp(
        [
          [a, t],
          [b, t],
        ],
        0.35,
      );
      for (let k = 1; k < h / 13; k++) this.sharp([[(a + b) / 2, t + k * 9 * s], [(a + b) / 2, t + (k * 9 + 3.4) * s]], 0.8); // prettier-ignore
    }
    return this.line([[x + 4 * s, y], [x + 4 * s, y - 7 * s], [x + 7 * s, y - 11 * s], [x + 10 * s, y - 7 * s], [x + 10 * s, y]], 0.5); // prettier-ignore
  }
  /** A person: feet at x, y, so high. `look` 1 to the right. */
  person(
    x: number,
    y: number,
    h: number,
    look: number,
    who: "sunniva" | "eskil" | "host" | "bare" | "guest",
    arm?: Point,
  ): this {
    // prettier-ignore
    const p = (a: number, b: number): Point => [x + a * h * look, y - b * h];
    this.ring(...p(0, 0.91), h * 0.068, 0.5);
    if (who === "host" || who === "bare") {
      // Tall, a crown of icicles, a cloak to the ground.
      if (who === "host") for (let i = -2; i <= 2; i++) this.sharp([p(i * 0.028, 0.97), p(i * 0.045, 1.1 + (i % 2 ? 0 : 0.05))], 0.5); // prettier-ignore
      this.line([p(0.02, 0.84), p(-0.1, 0.78), p(-0.17, 0.4), p(-0.24, 0.0)], 0.6);
      this.line([p(0.02, 0.84), p(0.09, 0.76), p(0.1, 0.4), p(0.13, 0.0)], 0.6);
      this.line([p(-0.24, 0), p(-0.06, 0.02), p(0.13, 0)], 0.5);
      this.line([p(-0.02, 0.74), p(-0.05, 0.4), p(-0.07, 0.06)], 0.35);
    } else {
      const wide = who === "sunniva" ? 0.13 : who === "guest" ? 0.17 : 0.09;
      const hem = who === "eskil" ? 0.42 : who === "guest" ? 0.03 : 0.3;
      this.line([p(0, 0.84), p(-0.08, 0.78), p(-0.06, 0.56), p(-wide, hem)], 0.55);
      this.line([p(0, 0.84), p(0.07, 0.78), p(0.055, 0.56), p(wide, hem)], 0.55);
      this.line([p(-wide, hem), p(0, hem - 0.02), p(wide, hem)], 0.5);
      if (hem > 0.1) {
        this.sharp([p(-0.04, hem), p(-0.055, 0), p(-0.005, 0)], 0.6);
        this.sharp([p(0.04, hem), p(0.05, 0), p(0.1, 0)], 0.6);
      }
      if (who === "sunniva") this.line([p(-0.04, 0.88), p(-0.1, 0.78), p(-0.09, 0.62), p(-0.13, 0.5)], 0.7); // prettier-ignore
      if (who === "eskil") this.line([p(-0.07, 0.95), p(0, 0.995), p(0.075, 0.94)], 0.6);
    }
    const hand: Point = arm ?? p(0.12, 0.46);
    const from = p(0.02, 0.76);
    return this.line([from, [(from[0] + hand[0]) / 2 - 0.02 * h, (from[1] + hand[1]) / 2 + 0.05 * h], hand], 0.6); // prettier-ignore
  }
  lantern(x: number, y: number, s = 1): this {
    this.sharp([[x - 1 * s, y + 0.6 * s], [x - 1 * s, y + 3.4 * s], [x + 1 * s, y + 3.4 * s], [x + 1 * s, y + 0.6 * s], [x, y - 0.4 * s], [x - 1 * s, y + 0.6 * s]], 0.4); // prettier-ignore
    this.surface([[x, y + 1 * s], [x + 0.5 * s, y + 2.4 * s], [x, y + 3 * s], [x - 0.5 * s, y + 2.4 * s]]); // prettier-ignore
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.2;
      this.sharp([[x + Math.cos(a) * 3 * s, y + 2 * s + Math.sin(a) * 3 * s], [x + Math.cos(a) * 4.6 * s, y + 2 * s + Math.sin(a) * 4.6 * s]], 0.4); // prettier-ignore
    }
    return this;
  }
  /** A reindeer before a sleigh, to the right. */
  sleigh(x: number, y: number, s = 1): this {
    const p = (a: number, b: number): Point => [x + a * s, y - b * s];
    this.line([p(-14, 0), p(4, 0), p(7, 2), p(6, 4.6)], 0.6).line([p(-13, 8), p(-12, 3), p(-2, 2.6), p(3, 5), p(5, 8)], 0.6); // prettier-ignore
    this.sharp([p(-10, 3), p(-11, 0)]).sharp([p(-1, 3), p(-0.5, 0)]);
    // The animal.
    this.line([p(18, 8), p(22, 9), p(27, 8.6), p(30, 11), p(31.5, 14), p(34, 13.6), p(33, 12), p(31, 10.6), p(29.6, 7), p(24, 5.8), p(18.5, 6), p(18, 8)], 0.55); // prettier-ignore
    for (const [a, b] of [[19, 17], [20.4, 22], [28, 26], [29, 31]] as const) this.sharp([p(a, 6), p((a + b) / 2, 3.2), p(b, 0)], 0.5); // prettier-ignore
    this.line([p(31.6, 14.4), p(30, 17), p(31, 20)], 0.45).sharp([p(30.2, 17), p(27.6, 19)], 0.4).line([p(32, 14.4), p(32.6, 17), p(35, 19)], 0.45); // prettier-ignore
    return this.line([p(5, 5), p(12, 7.6), p(20, 8)], 0.35);
  }
}
/** Rounded through all points. */
function smooth(p: readonly Point[]): Point[] {
  if (p.length < 3) return [...p];
  const out: Point[] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, d] = [p[i - 1] ?? p[i]!, p[i]!, p[i + 1]!, p[i + 2] ?? p[i + 1]!];
    for (let k = 0; k < 6; k++) {
      const t = k / 6;
      const f = (u: 0 | 1): number => 0.5 * (2 * b[u] + (c[u] - a[u]) * t + (2 * a[u] - 5 * b[u] + 4 * c[u] - d[u]) * t * t + (3 * b[u] - a[u] - 3 * c[u] + d[u]) * t ** 3); // prettier-ignore
      out.push([f(0), f(1)]);
    }
  }
  out.push(p.at(-1)!);
  return out;
}
const block = (n: Nail, x: number, y: number, w: number, h: number): Nail =>
  n.sharp([[x, y], [x + 1, y - h], [x + w - 2, y - h - 1], [x + w, y], [x, y]], 0.6).sharp([[x + 1, y - h], [x + 4, y - h - 4], [x + w + 1, y - h - 5], [x + w - 2, y - h - 1]], 0.45).sharp([[x + w + 1, y - h - 5], [x + w + 3, y - 3], [x + w, y]], 0.45); // prettier-ignore

const SCENES: Readonly<Record<SceneId, (n: Nail) => void>> = {
  // Eskil goes to work at the palace; she stays at the door.
  sleigh(n) {
    n.ground(74).palace(126, 50, 0.5).fir(20, 74, 24).fir(33, 72, 16).fir(148, 74, 20);
    n.sleigh(84, 74, 1).person(79, 71.5, 17, 1, "eskil", [87, 62]);
    n.person(47, 74, 20, 1, "sunniva", [54, 54]).flakes(26, 44);
  },
  // The Host shakes his hand, and frost goes up his arm.
  bargain(n) {
    n.ground(82).person(58, 82, 48, 1, "eskil", [77, 56]).person(104, 82, 60, -1, "host", [77, 56]);
    for (let i = 0; i < 9; i++) {
      const [x, y] = [75 - i * 1.5, 56 - (i % 3) + i * 0.1];
      n.sharp([[x, y - 2.4], [x, y + 2.4]], 0.4).sharp([[x - 2, y - 1.2], [x + 2, y + 1.2]], 0.4).sharp([[x - 2, y + 1.2], [x + 2, y - 1.2]], 0.4); // prettier-ignore
    }
    n.line([[14, 82], [14, 24], [26, 10], [38, 24], [38, 82]], 0.6).line([[122, 82], [122, 24], [134, 10], [146, 24], [146, 82]], 0.6); // prettier-ignore
  },
  // He stands in the ice, dancers bow before him.
  wall(n) {
    n.ground(80);
    block(n, 66, 80, 28, 56).person(80, 74, 40, 1, "eskil", [90, 46]);
    for (const [x, look] of [[24, 1], [42, 1], [114, -1], [134, -1]] as const) n.person(x, 82, 30, look, "guest", [x + look * 9, 66]); // prettier-ignore
    for (let i = 0; i < 9; i++) n.sharp([[8 + i * 18, 4], [10 + i * 18, 14 + ((i * 7) % 9)], [12 + i * 18, 4]], 0.45); // prettier-ignore
  },
  // She takes the ember from the furnace.
  ember(n) {
    n.ground(82).line(
      [
        [88, 82],
        [86, 54],
        [100, 36],
        [118, 36],
        [132, 54],
        [130, 82],
      ],
      0.7,
    );
    n.line(
      [
        [98, 78],
        [97, 62],
        [109, 52],
        [121, 62],
        [120, 78],
        [98, 78],
      ],
      0.6,
    );
    for (const x of [103, 109, 115]) n.line([[x, 77], [x - 2.4, 71], [x + 0.4, 62 + Math.abs(x - 109) * 0.6], [x + 2.4, 71], [x, 77]], 0.6); // prettier-ignore
    n.person(64, 82, 46, 1, "sunniva", [83, 58]).lantern(84, 58, 1.7);
    n.sharp(
      [
        [104, 36],
        [104, 14],
        [114, 14],
        [114, 36],
      ],
      0.6,
    );
    n.sharp([[14, 22], [44, 22], [44, 50], [14, 50], [14, 22]], 0.6).sharp([[29, 22], [29, 50]], 0.5).sharp([[14, 36], [44, 36]], 0.5); // prettier-ignore
  },
  // After the ballroom: a dance that has stopped.
  dancers(n) {
    n.ground(82);
    for (const [x, s] of [
      [36, 40],
      [80, 50],
      [124, 40],
    ] as const) {
      n.person(x - s * 0.13, 82, s, 1, "guest", [x + s * 0.04, 82 - s * 0.74]);
      n.person(x + s * 0.14, 82, s * 1.05, -1, "eskil", [x - s * 0.04, 82 - s * 0.7]);
    }
    for (const x of [18, 58, 102, 142]) n.line([[x, 4], [x, 14]], 0.4).ring(x, 17, 6, 0.5, 0, Math.PI * 2, 0.35); // prettier-ignore
    n.flakes(14, 30);
  },
  // A bear small under a very large one of stars.
  bear(n) {
    n.ground(80);
    n.line([[86, 78], [84, 66], [90, 57], [104, 54], [120, 56], [128, 53], [136, 55], [141, 60], [136, 64], [130, 64], [129, 78]], 0.7); // prettier-ignore
    n.line(
      [
        [96, 78],
        [97, 68],
        [112, 67],
        [119, 69],
        [119, 78],
      ],
      0.55,
    ).ring(134, 58.4, 0.6, 0.6);
    n.person(52, 80, 25, 1, "sunniva", [62, 66]).lantern(63, 66, 1.1);
    const star: Point[] = [[28, 26], [42, 16], [56, 19], [68, 26], [72, 40], [94, 38], [98, 22], [68, 26]]; // prettier-ignore
    n.sharp(star, 0.25);
    for (const [x, y] of star) n.sharp([[x - 2, y], [x + 2, y]], 0.6).sharp([[x, y - 2], [x, y + 2]], 0.6); // prettier-ignore
  },
  // Before the heart: her hand on the ice, his on the other side.
  hand(n) {
    const palm = (x: number, k: number): void => {
      const p = (a: number, b: number): Point => [x + a * k, 50 + b];
      n.line([p(-2, 30), p(-3, 14), p(-9, 4), p(-13, -4), p(-11, -7), p(-5, -1), p(-6, -22), p(-3, -24), p(-1, -6), p(0, -29), p(3, -30), p(4, -6), p(8, -26), p(11, -25), p(9, -3), p(14, -16), p(17, -14), p(12, 6), p(9, 16), p(10, 30)], 0.7); // prettier-ignore
    };
    palm(48, 1);
    palm(112, -1);
    n.sharp([[78, 4], [80, 30], [77, 52], [80, 86]], 0.6).sharp([[84, 4], [82, 34], [85, 60], [83, 86]], 0.45).flakes(18, 80); // prettier-ignore
  },
  // Endings. The two walk home.
  two(n) {
    n.ground(76)
      .person(70, 76, 30, 1, "sunniva", [80, 60])
      .person(88, 76, 33, 1, "eskil", [80, 60]);
    n.fir(18, 76, 34).fir(32, 74, 22).fir(140, 76, 30).fir(152, 75, 20).flakes(20, 38);
    n.ring(120, 40, 9, 0.6);
    for (let i = 0; i < 12; i++) n.sharp([[120 + Math.cos(i * 0.5236) * 12, 40 + Math.sin(i * 0.5236) * 12], [120 + Math.cos(i * 0.5236) * 16, 40 + Math.sin(i * 0.5236) * 16]], 0.5); // prettier-ignore
  },
  // With guests: sleighs in a row.
  sleighs(n) {
    n.ground(80).ground(58, 60, 156);
    n.sleigh(44, 80, 1.25).person(35, 77, 20, 1, "eskil", [45, 66]).person(27, 77, 19, 1, "sunniva", [35, 66]); // prettier-ignore
    n.sleigh(112, 80, 1.1).person(104, 77.5, 17, 1, "guest").person(97, 77.5, 17, 1, "guest");
    n.sleigh(84, 58, 0.7).person(78, 56, 11, 1, "guest").palace(30, 44, 0.4).flakes(16, 34);
  },
  // All of them at one long table.
  feast(n) {
    n.sharp([[10, 62], [150, 62]], 0.8).sharp([[14, 62], [14, 82]], 0.6).sharp([[146, 62], [146, 82]], 0.6).ground(83); // prettier-ignore
    const who = ["guest", "eskil", "guest", "sunniva", "eskil", "guest", "eskil", "guest"] as const;
    for (const [i, w] of who.entries()) n.person(22 + i * 16.6, 84, 38 + ((i * 5) % 4), i < 4 ? 1 : -1, w, [27 + i * 16, 54 - (i % 3) * 5]); // prettier-ignore
    for (let i = 0; i < 7; i++) n.lantern(29 + i * 17, 7 + (i % 2) * 5, 1.2);
    n.line(
      [
        [6, 8],
        [40, 13],
        [80, 8],
        [120, 13],
        [154, 8],
      ],
      0.35,
    );
  },
  // Too late: only the points of the towers are above the water.
  flood(n) {
    for (const [x, h] of [[46, 14], [66, 26], [86, 36], [104, 20]] as const) n.sharp([[x - 4, 56], [x - 4, 56 - h * 0.4], [x, 56 - h], [x + 4, 56 - h * 0.4], [x + 4, 56]], 0.55); // prettier-ignore
    for (let k = 0; k < 5; k++) n.line(Array.from({ length: 12 }, (_, i): Point => [6 + i * 13.4, 57 + k * 6 + (i % 2 ? 1.1 : -1.1)]), 0.45); // prettier-ignore
    n.person(130, 56, 22, -1, "sunniva", [122, 44]).ground(56, 116, 156).ring(30, 24, 8, 0.6);
  },
  // The Host, spared: he takes off his crown.
  crown(n) {
    n.ground(80)
      .person(70, 80, 50, 1, "bare", [96, 50])
      .person(124, 80, 36, -1, "sunniva", [102, 56]);
    n.sharp(
      [
        [92, 50],
        [94, 42],
        [96, 48],
        [99, 40],
        [101, 48],
        [104, 42],
        [105, 51],
        [92, 51],
      ],
      0.6,
    );
    for (let i = 0; i < 6; i++)
      n.line(
        [
          [94 + i * 2, 54],
          [94 + i * 2, 58 + (i % 3) * 4],
        ],
        0.45,
      );
  },
};
/** Light behind the pane, by scene. */
const LIGHT: Readonly<Record<SceneId, readonly [string, string]>> = {
  sleigh: ["#ffd9a0", "#5f8ec8"],
  bargain: ["#e8f4ff", "#4f86cc"],
  wall: ["#cfe9ff", "#3f74c4"],
  ember: ["#ffc46a", "#c8572a"],
  dancers: ["#ffe2b4", "#6f8fd0"],
  bear: ["#dcebff", "#4a78c4"],
  hand: ["#ffd9a8", "#d2705a"],
  two: ["#fff0c4", "#f0a860"],
  sleighs: ["#fff0c4", "#ee9a70"],
  feast: ["#ffe0a0", "#d9703a"],
  flood: ["#fbe6c0", "#5fa6c8"],
  crown: ["#ffeede", "#d98a9a"],
};
export const SCENE_IDS = Object.keys(SCENES) as SceneId[];
export const strokesOf = (id: SceneId): readonly Stroke[] => {
  const n = new Nail();
  SCENES[id](n);
  return n.strokes;
};

export interface Frost {
  readonly open: boolean;
  /** One pane after the other; `then` after the last, or when somebody goes on. */
  show(ids: readonly SceneId[], then: () => void): void;
  next(): void;
  /** Once per frame. */
  update(dt: number): void;
}
const [W, H] = [1280, 720];
/** Seconds of scratching, and of looking. */
const DRAWN = 4.6;
const LOOK = 2.2;
export function createFrost(root: HTMLElement, scratch: () => void): Frost {
  const pane = el("canvas", { width: W, height: H });
  const all = el("div", { cls: "frost", hidden: true, onclick: () => frost.next() }, pane, el("button", { type: "button", cls: "btn quiet" }, "Go on")); // prettier-ignore
  root.append(all);
  const c = pane.getContext("2d")!;
  let rime: HTMLCanvasElement | null = null;
  let list: SceneId[] = [];
  let then: (() => void) | null = null;
  let strokes: readonly Stroke[] = [];
  let [time, total, drawn, sounded] = [0, 1, 0, 0];
  /** The frost itself: feathers of ice over milky glass, made once. */
  const cover = (): HTMLCanvasElement => {
    const canvas = el("canvas", { width: W, height: H });
    const r = canvas.getContext("2d")!;
    const chance = new Chance(77);
    const g = r.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, W * 0.62);
    g.addColorStop(0, "#20394f");
    g.addColorStop(1, "#6d93b3");
    r.fillStyle = g;
    r.fillRect(0, 0, W, H);
    r.lineCap = "round";
    const feather = (x: number, y: number, a: number, long: number, depth: number): void => {
      let [px, py, turn] = [x, y, a];
      const bend = (chance.next() - 0.5) * 0.12;
      for (let i = 0; i < 9; i++) {
        const [nx, ny] = [px + (Math.cos(turn) * long) / 9, py + (Math.sin(turn) * long) / 9];
        r.globalAlpha = 0.1 + 0.05 * depth;
        r.lineWidth = 0.7 + depth * 0.7;
        r.beginPath();
        r.moveTo(px, py);
        r.lineTo(nx, ny);
        r.stroke();
        if (depth > 0) for (const s of [-1, 1]) feather(nx, ny, turn + s * 0.95, long * 0.3 * (1 - i / 11), depth - 1); // prettier-ignore
        [px, py] = [nx, ny];
        turn += bend;
      }
    };
    r.strokeStyle = "#eaf6ff";
    for (let i = 0; i < 46; i++) {
      const a = chance.next() * Math.PI * 2;
      feather(W / 2 + Math.cos(a) * W * 0.56, H / 2 + Math.sin(a) * H * 0.62, a + Math.PI + (chance.next() - 0.5) * 1.1, 150 + chance.next() * 230, 2); // prettier-ignore
    }
    r.globalAlpha = 1;
    return canvas;
  };
  const begin = (): void => {
    const id = list[0]!;
    rime ??= cover();
    c.globalCompositeOperation = "source-over";
    c.clearRect(0, 0, W, H);
    c.drawImage(rime, 0, 0);
    strokes = strokesOf(id);
    total = strokes.reduce((n, s) => n + s.points.length, 0);
    [time, drawn] = [0, 0];
    all.style.setProperty("--near", LIGHT[id][0]);
    all.style.setProperty("--far", LIGHT[id][1]);
    all.hidden = false;
    pane.style.animation = "none";
    void pane.offsetWidth;
    pane.style.animation = "";
  };
  /** Takes the frost away along all points from one count to another. */
  const cut = (from: number, to: number): void => {
    const k = W / 160;
    c.globalCompositeOperation = "destination-out";
    c.lineCap = c.lineJoin = "round";
    let n = 0;
    for (const s of strokes) {
      const [a, b] = [Math.max(0, from - n), Math.min(s.points.length, to - n)];
      n += s.points.length;
      if (b <= a) continue;
      if (s.solid && b < s.points.length) continue;
      c.beginPath();
      for (let i = s.solid ? 0 : Math.max(0, a - 1); i < b; i++) {
        const [x, y] = s.points[i]!;
        if (i === (s.solid ? 0 : Math.max(0, a - 1))) c.moveTo(x * k, y * k);
        else c.lineTo(x * k, y * k);
      }
      if (s.solid) c.fill();
      c.globalAlpha = 0.3;
      c.lineWidth = s.wide * k * 2.1;
      c.stroke();
      c.globalAlpha = 1;
      c.lineWidth = s.wide * k;
      c.stroke();
    }
  };
  const frost: Frost = {
    get open() {
      return !all.hidden;
    },
    show(ids, after) {
      list = [...ids];
      then = after;
      begin();
    },
    next() {
      if (all.hidden) return;
      list.shift();
      if (list.length > 0) {
        begin();
        return;
      }
      all.hidden = true;
      then?.();
    },
    update(dt) {
      if (all.hidden) return;
      time += Math.min(dt, 0.1);
      const to = Math.min(total, Math.floor((time / DRAWN) * total));
      if (to > drawn) {
        cut(drawn, to);
        drawn = to;
        if (time - sounded > 0.13 || time < sounded) {
          sounded = time;
          scratch();
        }
      }
      if (time > DRAWN + LOOK) frost.next();
    },
  };
  return frost;
}
