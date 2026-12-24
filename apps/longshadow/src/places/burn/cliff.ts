/** The rock over the mine: beds of broken blocks with ledges that hang over, and what fell from them. */
import { add, scale, type V3 } from "@vektor/shell";
import { luck, noise } from "../kit/ruin";
import { along, type Ctx, rock, tri, UP } from "./shapes";

/** Half the width of the mouth and its height. */
const MOUTH = 2;
const LINTEL = 3.6;

/** One side of a box of rock: its middle line at `o`, `half` metres to both sides along `u`, looking to `n`. */
interface Side {
  o: V3;
  u: V3;
  n: V3;
  half: number;
  /** Heights above the floor of the mouth. */
  from: number;
  to: number;
  seed: number;
}

const rumpled = (p: V3): V3 => add(p, scale([noise(p), noise([p[2], p[0], p[1]]), noise(p)], 0.12));

/**
 * The skin of a box: faces pushed about by where their points are. It lies behind the blocks and closes the joints.
 */
function core(ctx: Ctx, level: "near" | "far", min: V3, max: V3, skip: (p: V3) => boolean): void {
  const stock = ctx.stock("burnRed", level);
  const cell = level === "near" ? 0.9 : 1.8;
  for (let axis = 0; axis < 3; axis++)
    for (const end of [0, 1]) {
      // Nobody sees it from below.
      if (axis === 1 && end === 0) continue;
      const [a, b] = [(axis + 1) % 3, (axis + 2) % 3];
      const n = Math.ceil((max[a]! - min[a]!) / cell);
      const m = Math.ceil((max[b]! - min[b]!) / cell);
      const flat = (i: number, j: number): V3 => {
        const p = [0, 0, 0];
        p[axis] = end ? max[axis]! : min[axis]!;
        p[a] = min[a]! + ((max[a]! - min[a]!) * i) / n;
        p[b] = min[b]! + ((max[b]! - min[b]!) * j) / m;
        return p as unknown as V3;
      };
      for (let i = 0; i < n; i++)
        for (let j = 0; j < m; j++) {
          if (skip(flat(i + 0.5, j + 0.5))) continue;
          const c = [flat(i, j), flat(i + 1, j), flat(i + 1, j + 1), flat(i, j + 1)].map(rumpled);
          if (!end) c.reverse();
          const [p, q, r, s] = c as [V3, V3, V3, V3];
          tri(stock, p, q, r);
          tri(stock, p, r, s);
        }
    }
}

/** A block of one bed: a broken front, and its ledge, underside and ends running back into the rock. */
function block(
  ctx: Ctx,
  { o, u, n }: Side,
  [s0, s1]: readonly [number, number],
  [y0, y1]: readonly [(s: number) => number, (s: number) => number],
  out: number,
  most: number,
  seed: number,
  pale: boolean,
): void {
  const stock = ctx.stock(pale ? "burnStone" : "burnRed");
  const wide = Math.max(1, Math.round((s1 - s0) / 0.34));
  const high = Math.max(1, Math.round((y1(s0) - y0(s0)) / 0.3));
  // The face is tilted and split once, so that no two blocks catch the light alike.
  const lean = (luck(seed, 3) - 0.5) * 0.3;
  const turn = (luck(seed, 4) - 0.5) * 0.3;
  const split = luck(seed, 5);
  const at = (i: number, j: number): V3 => {
    const a = Math.min(1, Math.max(0, (i - 1) / wide));
    const b = Math.min(1, Math.max(0, (j - 1) / high));
    const back = i === 0 || j === 0 || i === wide + 2 || j === high + 2;
    const edge = a === 0 || a === 1 || b === 0 || b === 1;
    let s = s0 + (s1 - s0) * a;
    let y = y0(s) + (y1(s) - y0(s)) * b;
    if (edge) {
      s += (a === 0 ? 1 : a === 1 ? -1 : 0) * 0.09 * luck(seed, i, j);
      y += (b === 0 ? 1 : b === 1 ? -1 : 0) * 0.09 * luck(seed, j, i);
    }
    const w = along(o, u, s, UP, y, n, 0);
    const d = back
      ? -1
      : Math.min(
          most,
          out +
            lean * (a - 0.5) +
            turn * (b - 0.5) +
            (a + 0.3 * b > split + 0.15 ? -0.11 : 0) +
            0.13 * noise(scale(w, 1.3)) +
            0.07 * noise(scale(w, 3.7)) -
            (edge ? 0.06 + 0.16 * luck(seed, i, j + 7) : 0),
        );
    return along(o, u, s, UP, y, n, d);
  };
  for (let j = 0; j < high + 2; j++)
    for (let i = 0; i < wide + 2; i++) {
      const [p, q, r, s] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      tri(stock, p, q, r);
      tri(stock, p, r, s);
    }
}

/** Beds of uneven thickness from the foot to the top, each broken into blocks of its own lengths. */
function beds(ctx: Ctx, side: Side, x: number, floor: number, z: number): void {
  const { o, u, half, from, to, seed } = side;
  const cuts = [from];
  for (let i = 0; cuts.at(-1)! < to; i++) {
    const last = cuts.at(-1)!;
    let next = last + 0.35 + 1.5 * luck(seed, i) ** 1.5;
    // A bed ends at the lintel, and none is a sliver at the top.
    if (last < LINTEL && next > LINTEL - 0.3) next = LINTEL;
    if (to - next < 0.5) next = to;
    cuts.push(next);
  }
  for (let k = 0; k + 1 < cuts.length; k++) {
    const [low, top] = [cuts[k]!, cuts[k + 1]!];
    // The same wavy line bounds the bed above and the one below.
    const wave = (height: number, s: number): number => {
      const w = along(o, u, s, UP, height, side.n, 0);
      const free = height > from && height < to && Math.abs(height - LINTEL) > 0.01 ? 1 : 0;
      return floor + height + free * 0.2 * noise([w[0] * 0.45, height * 3, w[2] * 0.45]);
    };
    const lines: [(s: number) => number, (s: number) => number] = [
      (s) => wave(low, s) - floor,
      (s) => wave(top, s) - floor,
    ];
    // Hard beds stand out as ledges, soft ones are worn back. Where she walks they stay close to the solid.
    const hard = luck(seed, k, 11) > 0.5;
    const high = low > LINTEL - 0.1;
    const stand = hard
      ? (high ? 0.45 : 0.06) + 0.3 * luck(seed, k, 12)
      : -0.08 - 0.22 * luck(seed, k, 13);
    const pale = hard && luck(seed, k, 14) > 0.72;
    // Ends that differ from bed to bed, so that no corner is a ruler's line.
    let s = -half - (high ? 0.7 * luck(seed, k, 15) - 0.15 : 0.1);
    const end = half + (high ? 0.7 * luck(seed, k, 16) - 0.15 : 0.1);
    for (let i = 0; s < end - 0.05; i++) {
      let long = 0.4 + 3 * luck(seed, k, i + 20) ** 2;
      if (end - s - long < 0.5) long = end - s;
      const w = along(o, u, s + long / 2, UP, 0, side.n, 0);
      // Now and then a block has come out.
      let stands = stand + 0.3 * (luck(seed, k, i + 60) - 0.5);
      if (luck(seed, k, i + 80) < 0.09) stands -= 0.35;
      const spans: [number, number][] = [[s, s + long]];
      const west = side.n[0] < 0;
      const beside =
        west && Math.abs(w[2] - z) < MOUTH + 1 + long / 2 && low < LINTEL + 0.4 && w[0] < x + 1;
      if (west && low < LINTEL - 0.1) {
        // The mouth stays open.
        const [a, b] = [-MOUTH, MOUTH];
        spans.length = 0;
        if (s < a) spans.push([s, Math.min(a, s + long)]);
        if (s + long > b) spans.push([Math.max(b, s), s + long]);
      }
      for (const [a, b] of spans) {
        if (b - a < 0.12) continue;
        block(
          ctx,
          side,
          [a + 0.02, b - 0.02 - 0.05 * luck(seed, k, i)],
          [(t) => floor + lines[0](t), (t) => floor + lines[1](t)],
          stands,
          beside ? 0.04 : high ? 0.95 : 0.3,
          seed + k * 97 + i * 13 + a,
          pale,
        );
      }
      s += long;
    }
  }
}

/** Angular pieces heaped along the foot of a side, the larger ones against the rock. */
function fallen(ctx: Ctx, { o, u, n, half, seed }: Side, mouth: boolean): void {
  const red = ctx.stock("burnRed");
  for (let i = 0; i < 90; i++) {
    let s = (luck(seed, i, 41) * 2 - 1) * (half + 0.4);
    if (mouth && Math.abs(s) < 3.9) s += Math.sign(s || 1) * 2.2;
    const far = luck(seed, i, 42) ** 2;
    const size = 0.05 + (i % 11 === 0 ? 0.3 : 0.17) * (1 - far) * (0.3 + luck(seed, i, 43));
    const d = (i % 11 === 0 ? 0 : 0.1) + 1.8 * far;
    const p = along(o, u, s, UP, 0, n, d);
    const y = ctx.ground(p[0], p[2]) + size * 0.25 + 0.14 * Math.max(0, 0.5 - d);
    rock(red, [p[0], y, p[2]], [size, size * 0.6, size * 0.8], i + seed, 2, i * 2.1);
  }
}

/**
 * Columns that have split off the face and lean against it, across several beds, and loose rock on the top: they break
 * the courses and the straight edges.
 */
function buttresses(ctx: Ctx, side: Side, floor: number, mouth: boolean): void {
  const { o, u, n, half, seed } = side;
  let s = -half;
  for (let i = 0; s < half - 0.6; i++) {
    const long = 0.6 + 1.1 * luck(seed, i, 51);
    const gap = 0.5 + 2.6 * luck(seed, i, 52);
    const tall = 1.4 + 3.6 * luck(seed, i, 53) ** 2;
    const [a, b] = [s + gap, Math.min(half + 0.1, s + gap + long)];
    s = b;
    if (b - a < 0.4 || (mouth && a < MOUTH + 1 && b > -MOUTH - 1)) continue;
    const slope = (luck(seed, i, 54) - 0.5) * 0.9;
    block(
      ctx,
      side,
      [a, b],
      [() => floor - 0.6, (t) => floor + tall + slope * (t - a)],
      0.3,
      0.34,
      seed * 3 + i,
      false,
    );
  }
  const red = ctx.stock("burnRed");
  for (let i = 0; i < 7; i++) {
    const size = 0.3 + 0.55 * luck(seed, i, 55);
    const p = along(o, u, (luck(seed, i, 56) * 2 - 1) * (half - 0.4), UP, floor + side.to, n, -0.5);
    rock(red, p, [size, size * 0.65, size * 0.8], seed + i, 4, i * 1.9);
  }
}

/** The mass over the mine: `x` its west face, `floor` of the mouth, `z` the middle of the mouth. */
export function cliff(ctx: Ctx, x: number, floor: number, z: number): void {
  const west: V3 = [-1, 0, 0];
  const tiers: readonly (readonly [number, number, number])[] = [
    // Set back from the solid, from, to. What is above 9 m steps back.
    [0, -1, 9],
    [1.1, 8.8, 9.9],
    [2.3, 9.7, 10.5],
  ];
  tiers.forEach(([back, from, to], t) => {
    const min: V3 = [x + back + 0.6, floor + from, z - 6 + back + 0.6];
    const max: V3 = [x + 9 - back - 0.3, floor + to - 0.05, z + 6 - back - 0.6];
    core(
      ctx,
      "near",
      min,
      max,
      (p) => t === 0 && p[0] < min[0] + 0.01 && Math.abs(p[2] - z) < 2.3 && p[1] < floor + 4,
    );
    const along9 = x + 4.5;
    const sides: Side[] = [
      { o: [x + back, 0, z], u: [0, 0, 1], n: west, half: 6 - back, from, to, seed: 5 + t * 50 },
      {
        o: [along9, 0, z - 6 + back],
        u: [-1, 0, 0],
        n: [0, 0, -1],
        half: 4.5 - back,
        from,
        to,
        seed: 17 + t * 50,
      },
      {
        o: [along9, 0, z + 6 - back],
        u: [1, 0, 0],
        n: [0, 0, 1],
        half: 4.5 - back,
        from,
        to,
        seed: 29 + t * 50,
      },
      // The back lies in the hill.
    ];
    for (const side of sides) beds(ctx, side, x, floor, z);
    if (t === 0) sides.slice(0, 3).forEach((side, i) => buttresses(ctx, side, floor, i === 0));
    if (t === 0) sides.slice(0, 3).forEach((side, i) => fallen(ctx, side, i === 0));
  });
  core(ctx, "far", [x, floor - 1, z - 6], [x + 9, floor + 9.5, z + 6], (p) => {
    return p[0] < x + 0.01 && Math.abs(p[2] - z) < 2 && p[1] < floor + 3.6;
  });
}
