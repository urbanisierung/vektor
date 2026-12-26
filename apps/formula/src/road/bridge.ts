/**
 * Where a circuit crosses itself: the deck that carries the upper road, the walls it rests on, what they do to the land, and what they
 * hide from the television's cameras. All of it follows from the two pieces of road.
 */
import { type Engine, isLean, type MaterialId } from "@vektor/engine";
import { ANSWER, type Road } from "@vektor/formula-wasm";
import type { V3 } from "@vektor/shell/shape";
import type { Ground } from "../part";
import { SURFACES } from "../surfaces";
import { Print, printed } from "../venue/brands";
import { heightAt } from "../venue/ground";
import { cast, DARK, Kit, paint, type Piece, print, STEEL } from "../venue/kit";
import { sidesOf, sinkAt } from "./lay";

/** Metres along the road to the middle of the bridge: on it, and below it. `bridge` in crates/formula/tracks/<name>.json. */
export interface Crossing {
  readonly over: number;
  readonly under: number;
}

/** Of the faces of its walls behind the lower road's barriers. */
const CLEAR = 1.3;
/** The deck lies so far on its walls. */
const SEAT = 0.95;
/** The deck's edge behind the upper road's barrier. */
const EDGE = 0.44;
/** Beams and slab, metres under the middle of the road. */
const BEAM = 0.65;
const SLAB = 0.37;
/** The walls go on beside the bridge and hold the slope: their length, their height at the end, and how far back the paving goes. */
const WING = 8;
const LOW_END = 1;
const PAVED = 6.5;
/** How far the walls reach into the ground. */
const FOOT = 1.4;

type Place = readonly [s: number, d: number];
export interface Bridge {
  readonly crossing: Crossing;
  /** Of the upper road: here its ground ends at the barriers. */
  readonly tight: { from: number; to: number };
  /** x, y, z of a place on or beside the road. */
  at(place: Place): V3;
  /** Where the upper road at `d` metres crosses the line that runs `q` metres beside the lower one: metres along both. */
  meet(d: number, q: number): { s: number; u: number };
  /** Metres from the middle of the upper road to the deck's edge. */
  half(s: number, side: -1 | 1): number;
  /** From the middle of the lower road to the face of the wall on that side. */
  face: Record<-1 | 1, number>;
}

export function planBridge(road: Road, crossing: Crossing): Bridge {
  const sides = sidesOf(road);
  const ask = ([s, d]: Place): V3 => {
    const found = road.at([((s % road.length) + road.length) % road.length, d]);
    return [found[0]!, found[1]!, found[2]!];
  };
  const { over, under } = crossing;
  const wall = (s: number, side: number): number => sides.value(s, side > 0, "wall");
  // Points of the lower road's middle, to find places beside it.
  const span = 60;
  const asked: number[] = [];
  for (let u = -span; u <= span; u++) asked.push(under + u, 0);
  // A copy: the next question overwrites the answer.
  const line = road.at(asked).slice();
  const beside = (x: number, z: number): Place => {
    let best: Place = [0, 0];
    let near = Infinity;
    for (let i = 0; i < span * 2; i++) {
      const [ax, az] = [line[i * ANSWER]!, line[i * ANSWER + 2]!];
      const [bx, bz] = [line[(i + 1) * ANSWER]! - ax, line[(i + 1) * ANSWER + 2]! - az];
      const run = Math.hypot(bx, bz);
      const t = Math.max(0, Math.min(1, ((x - ax) * bx + (z - az) * bz) / (run * run)));
      const [ox, oz] = [x - ax - bx * t, z - az - bz * t];
      const far = Math.hypot(ox, oz);
      if (far >= near) continue;
      near = far;
      best = [under - span + i + t, far * Math.sign(bx * oz - bz * ox)];
    }
    return best;
  };
  const meet = (d: number, q: number): { s: number; u: number } => {
    const off = (s: number): number => {
      const [x, , z] = ask([s, d]);
      return beside(x, z)[1] - q;
    };
    let [a, b] = [over - 45, over + 45];
    const rises = off(b) > off(a);
    for (let k = 0; k < 24; k++) {
      const middle = (a + b) / 2;
      if (off(middle) < 0 === rises) a = middle;
      else b = middle;
    }
    const [x, , z] = ask([a, d]);
    return { s: a, u: beside(x, z)[0] };
  };
  const widest = (side: number): number => {
    let most = 0;
    for (let u = -24; u <= 24; u += 4) most = Math.max(most, wall(under + u, side));
    return most + CLEAR;
  };
  const face = { [-1]: widest(-1), 1: widest(1) } as Record<-1 | 1, number>;
  const ends = ([-1, 1] as const).flatMap((q) =>
    [-9, 9].map((d) => meet(d, q * (face[q] + PAVED)).s),
  );
  return {
    crossing,
    tight: { from: Math.min(...ends), to: Math.max(...ends) },
    at: ask,
    meet,
    half: (s, side) => wall(s, side) + EDGE,
    face,
  };
}

/** The paved slope behind the wall beside the bridge: rows away from the lower road, points away from the upper one. */
function slopeOf(bridge: Bridge, ground: Ground, bank: -1 | 1, side: -1 | 1) {
  const { face, meet, half, at: upper, at: lower } = bridge;
  const front = meet(side * 8.5, bank * face[bank]);
  const edge = side * half(front.s, side);
  const corner = meet(edge, bank * face[bank]);
  const away = Math.sign(corner.u - meet(-edge, bank * face[bank]).u);
  const last = corner.u + away * WING;
  const [rows, points] = [6, 6];
  const out: V3[][] = [];
  const foot: V3[] = [];
  for (let r = 0; r <= rows; r++) {
    const back = r === 0 ? 0 : 0.4 + ((PAVED - 0.4) * (r - 1)) / (rows - 1);
    const q = bank * (face[bank] + back);
    const near = meet(edge - side * 0.25, q);
    const row: V3[] = [];
    for (let i = 0; i <= points; i++) {
      const v = i / points;
      const u = near.u + (last - near.u) * v;
      const [x, low, z] = lower([u, q]);
      if (r === 0) foot.push([x, low, z]);
      const top = upper([corner.s, edge])[1] + 0.12;
      const lowFront = foot[i]![1];
      const high = top + (lowFront + LOW_END - top) * v;
      // Behind its coping the slope runs to the land, whatever height that has.
      const far = lower([u, bank * (face[bank] + PAVED)]);
      const land = heightAt(ground, far[0], far[2]) + 0.04;
      const t = Math.max(0, (back - 0.4) / (PAVED - 0.4));
      const road = v === 0 ? upper([near.s, edge])[1] - 0.05 : Infinity;
      row.push([x, Math.min(road, high + (land - high) * t), z]);
    }
    out.push(row);
  }
  return { rows: out, foot };
}

/** Takes the land away from in front of the walls and from under the paving. */
export function carve(bridge: Bridge, ground: Ground): void {
  const { face, meet, at: lower, at: upper } = bridge;
  const places: V3[] = [];
  for (const bank of [-1, 1] as const) {
    const edges = ([-1, 1] as const).map((side) => meet(side * 8.5, bank * face[bank]).u);
    const [from, to] = [Math.min(...edges) - WING, Math.max(...edges) + WING];
    for (let u = from; u <= to; u += 1)
      for (let q = face[bank] - 4; q <= face[bank] + 0.3; q += 0.8) {
        const [x, y, z] = lower([u, bank * Math.min(q, face[bank] + 0.1)]);
        places.push([x, y - 0.1, z]);
      }
    // What lies under the end of the deck is out of sight.
    for (let d = -8.4; d <= 8.4; d += 1.2)
      for (let back = 0; back <= SEAT + 0.6; back += 0.5) {
        const { s } = meet(d, bank * (face[bank] + back));
        const [x, y, z] = upper([s, d]);
        places.push([x, y - 2.2, z]);
      }
  }
  for (let round = 0; round < 6; round++) {
    const slopes: V3[] = [];
    for (const bank of [-1, 1] as const)
      for (const side of [-1, 1] as const) {
        const { rows } = slopeOf(bridge, ground, bank, side);
        for (let r = 1; r < rows.length; r++)
          for (let i = 1; i < rows[0]!.length; i++)
            for (const a of [0, 0.5, 1])
              for (const b of [0, 0.5, 1]) {
                // Its last row lies on the land.
                if (r === rows.length - 1 && a === 1) continue;
                const [x, y, z] = [0, 1, 2].map(
                  (k) =>
                    (rows[r - 1]![i - 1]![k]! * (1 - b) + rows[r - 1]![i]![k]! * b) * (1 - a) +
                    (rows[r]![i - 1]![k]! * (1 - b) + rows[r]![i]![k]! * b) * a,
                ) as [number, number, number];
                slopes.push([x, y - 0.03, z]);
              }
      }
    let found = false;
    for (const [x, y, z] of [...places, ...slopes]) if (sinkAt(ground, x, y, z)) found = true;
    if (!found) return;
  }
}

const LIGHT = cast([0.5, 0.49, 0.46]);
const WALL = cast([0.4, 0.4, 0.375]);
const SOFFIT = cast([0.33, 0.33, 0.32]);
/** Concrete in the frames, long since full of moss. */
const MOSS = cast([0.17, 0.2, 0.1]);
const RUST = cast([0.2, 0.085, 0.035]);
const RAIN = cast([0.13, 0.13, 0.12]);
const JOINT = paint([0.03, 0.03, 0.032], 0.8);
/** The beams at the edges are of steel, painted once in the green of old Japanese bridges. */
const GREEN = paint([0.075, 0.2, 0.16], 0.55, 0.1);
/** Its bearings and drains. */
const IRON = paint([0.1, 0.06, 0.045], 0.8, 0.3);

const down = (p: V3, y: number): V3 => [p[0], p[1] + y, p[2]];

export function buildBridge(bridge: Bridge, ground: Ground, lean: boolean): Piece[] {
  const kit = new Kit(lean);
  const { at: upper, at: lower, meet, half, face } = bridge;
  const parts = lean ? 5 : 10;
  const seat = (bank: -1 | 1): number => bank * (face[bank] + SEAT);

  // The slab and its beams from below: lines along the road, each from wall to wall.
  const reach = Math.min(half(bridge.crossing.over, -1), half(bridge.crossing.over, 1)) - 0.45;
  const beams = 5;
  const profile: (readonly [d: number, drop: number])[] = [[-reach, SLAB]];
  for (let i = 0; i < beams; i++) {
    const c = (-0.5 + (i + 0.5) / beams) * 2 * reach;
    profile.push([c - 0.5, SLAB], [c - 0.32, BEAM], [c + 0.32, BEAM], [c + 0.5, SLAB]);
  }
  profile.push([reach, SLAB]);
  const [west, east] = meet(0, seat(-1)).s < meet(0, seat(1)).s ? [-1, 1] : ([1, -1] as const);
  const along = (d: number, drop: number): V3[] => {
    const [a, b] = [meet(d, seat(west as -1 | 1)).s, meet(d, seat(east as -1 | 1)).s];
    return Array.from({ length: parts + 1 }, (_, i) => {
      const s = a + ((b - a) * i) / parts;
      // The outermost lines lie in the beams at the edges.
      const side = d < 0 ? -1 : 1;
      const [x, , z] = upper([s, Math.abs(d) < reach ? d : side * (half(s, side) - 0.27)]);
      return [x, upper([s, 0])[1] - drop, z];
    });
  };
  const strip = (stuff: Parameters<Kit["of"]>[0], a: readonly V3[], b: readonly V3[], out: V3) => {
    const shape = kit.of(stuff);
    for (let i = 1; i < a.length; i++) shape.facing([a[i - 1]!, a[i]!, b[i]!, b[i - 1]!], out);
  };
  const lines = profile.map(([d, drop]) => along(d, drop));
  const right = (() => {
    const [a, b] = [upper([bridge.crossing.over, 0]), upper([bridge.crossing.over, 1])];
    return [b[0] - a[0], 0, b[2] - a[2]] as V3;
  })();
  for (let k = 1; k < lines.length; k++) {
    const slant = profile[k]![1] - profile[k - 1]![1];
    const tilt = Math.sign(slant) * -2;
    strip(SOFFIT, lines[k - 1]!, lines[k]!, [right[0] * tilt, -1, right[2] * tilt]);
  }

  // The edges: a beam of steel with ribs under a coping of concrete, stained below its drains.
  for (const side of [-1, 1] as const) {
    const out: V3 = [right[0] * side, 0, right[2] * side];
    const wide = half(bridge.crossing.over, side);
    const [a, b] = [
      meet(side * wide, seat(west as -1 | 1)).s,
      meet(side * wide, seat(east as -1 | 1)).s,
    ];
    const at = (s: number, off: number, y: number): V3 => {
      const [x, , z] = upper([s, side * (half(s, side) + off)]);
      return [x, y, z];
    };
    const steps = Array.from({ length: parts + 1 }, (_, i) => a + ((b - a) * i) / parts);
    const top = (s: number): number => upper([s, side * half(s, side)])[1] + 0.12;
    const low = (s: number): number => upper([s, 0])[1] - BEAM;
    const row = (off: number, y: (s: number) => number): V3[] => steps.map((s) => at(s, off, y(s)));
    const coping = (s: number): number => top(s) - 0.3;
    strip(LIGHT, row(-0.3, top), row(0.14, top), [0, 1, 0]);
    strip(LIGHT, row(0.14, top), row(0.14, coping), out);
    strip(LIGHT, row(0.14, coping), row(-0.02, coping), [0, -1, 0]);
    strip(GREEN, row(-0.02, coping), row(-0.02, low), out);
    strip(
      GREEN,
      row(0.1, (s) => low(s) + 0.03),
      row(-0.02, (s) => low(s) + 0.03),
      [0, 1, 0],
    );
    strip(
      GREEN,
      row(0.1, (s) => low(s) + 0.03),
      row(0.1, low),
      out,
    );
    strip(GREEN, row(0.1, low), row(-0.45, low), [0, -1, 0]);
    strip(
      GREEN,
      row(-0.45, low),
      row(-0.45, (s) => upper([s, 0])[1] - SLAB),
      [-out[0], 0, -out[2]],
    );
    const count = lean ? 7 : 14;
    for (let i = 1; i < count; i++) {
      const s = a + ((b - a) * i) / count;
      kit.of(GREEN).bar(at(s, 0.02, coping(s)), at(s, 0.02, low(s) + 0.02), 0.05, 0.09);
      if (lean || i % 3 !== 1) continue;
      // A drain, and what it did to the paint.
      kit
        .of(IRON)
        .bar(at(s + 0.4, 0.1, coping(s) + 0.02), at(s + 0.4, 0.1, coping(s) - 0.22), 0.07);
      for (const [w, long, off, stuff] of [
        [0.16, 0.95, 0, RUST],
        [0.07, 0.7, 0.2, RUST],
        [0.05, 0.85, -0.17, RAIN],
      ] as const) {
        const [y0, y1] = [coping(s) - 0.02, coping(s) - (coping(s) - low(s)) * long];
        const m = s + 0.4 + off;
        kit
          .of(stuff)
          .facing(
            [
              at(m - w / 2, -0.014, y0),
              at(m + w / 2, -0.014, y0),
              at(m + w / 6, -0.014, y1),
              at(m - w / 6, -0.014, y1),
            ],
            out,
          );
      }
    }
    // A sponsor for those below.
    const [m, w] = [bridge.crossing.over, 3.6];
    const board = (s: number, y: number, off: number): V3 => at(s, off, top(s) + y);
    const ends = side > 0 ? [m - w, m + w] : [m + w, m - w];
    kit
      .of(print)
      .face(
        [
          board(ends[0]!, 0.05, 0.2),
          board(ends[1]!, 0.05, 0.2),
          board(ends[1]!, 1.85, 0.2),
          board(ends[0]!, 1.85, 0.2),
        ],
        printed(Print.sponsor(side > 0 ? 2 : 6)),
      );
    kit
      .of(DARK)
      .facing(
        [
          board(m - w, 0.05, 0.17),
          board(m + w, 0.05, 0.17),
          board(m + w, 1.85, 0.17),
          board(m - w, 1.85, 0.17),
        ],
        [-out[0], 0, -out[2]],
      );
    for (const s of [m - w, m - w / 3, m + w / 3, m + w])
      kit.of(STEEL).bar(board(s, -0.2, 0.14), board(s, 1.9, 0.14), 0.05);
  }

  for (const bank of [-1, 1] as const) {
    const q = bank * face[bank];
    const spot = lower([bridge.crossing.under, q]);
    const inner = lower([bridge.crossing.under, q - bank]);
    const out: V3 = [inner[0] - spot[0], 0, inner[2] - spot[2]];
    // The wall under the deck: face, shelf with bearings, the wall behind them.
    const ds = Array.from({ length: 9 }, (_, i) => -1 + i / 4);
    const wide = (t: number): number => t * half(bridge.crossing.over, t < 0 ? -1 : 1);
    const on = (t: number, back: number): { p: V3; road: number } => {
      const { s } = meet(wide(t), q + bank * back);
      const [x, , z] = upper([s, wide(t)]);
      return { p: [x, 0, z], road: upper([s, 0])[1] };
    };
    const shelf = ds.map((t) => on(t, 0)).map(({ p, road }): V3 => [p[0], road - BEAM - 0.2, p[2]]);
    const feet = ds.map((t): V3 => {
      const { u } = meet(wide(t), q);
      return down(lower([u, q]), -FOOT);
    });
    const deep = ds
      .map((t) => on(t, SEAT))
      .map(({ p, road }): V3 => [p[0], road - BEAM - 0.2, p[2]]);
    strip(WALL, shelf, feet, out);
    strip(WALL, shelf, deep, [0, 1, 0]);
    strip(
      SOFFIT,
      deep,
      deep.map((p) => down(p, BEAM + 0.2 - SLAB + 0.1)),
      out,
    );
    if (!lean)
      for (let i = 0; i < beams; i++) {
        const c = (-0.5 + (i + 0.5) / beams) * 2 * reach;
        const { s } = meet(c, q + bank * 0.45);
        const [x, , z] = upper([s, c]);
        kit.of(IRON).box([x, upper([s, 0])[1] - BEAM - 0.1, z], [0.5, 0.2, 0.5]);
      }
    // The gap between road and deck: a comb of steel.
    const joint = [-1, -0.66, -0.33, 0, 0.33, 0.66, 1].map((t) => t * 4.95);
    for (const [back, wideness, stuff, y] of [
      [SEAT, 0.42, STEEL, 0.008],
      [SEAT + 0.17, 0.08, JOINT, 0.012],
    ] as const) {
      const edgeAt = (b: number): V3[] =>
        joint.map((d) => down(upper([meet(d, q + bank * b).s, d]), y));
      strip(stuff, edgeAt(back), edgeAt(back + wideness), [0, 1, 0]);
    }

    for (const side of [-1, 1] as const) {
      const { rows, foot } = slopeOf(bridge, ground, bank, side);
      const toes = foot.map((p) => down(p, -FOOT));
      strip(WALL, rows[0]!, toes, out);
      strip(LIGHT, rows[0]!, rows[1]!, [0, 1, 0]);
      for (let r = 2; r < rows.length; r++) strip(MOSS, rows[r - 1]!, rows[r]!, [0, 1, 0]);
      const last = rows.map((row) => row[row.length - 1]!);
      const [a, b] = [rows[0]![0]!, rows[0]![rows[0]!.length - 1]!];
      strip(
        WALL,
        last,
        last.map((p) => down(p, -FOOT - LOW_END)),
        [b[0] - a[0], 0, b[2] - a[2]],
      );
      // Frames of concrete hold it, as on every slope there.
      if (!lean) {
        for (const row of rows.slice(1))
          kit.of(WALL).bars(
            row.map((p) => down(p, 0.03)),
            0.24,
            0.16,
          );
        for (let i = 1; i < rows[0]!.length; i++)
          kit.of(WALL).bars(
            rows.slice(1).map((row) => down(row[i]!, 0.03)),
            0.24,
            0.16,
          );
      }
      // Joints and stains of the wall.
      const seams = kit.of(JOINT);
      for (let i = 0; i < foot.length - 1; i += 2) {
        const [hi, lo] = [rows[0]![i]!, foot[i]!];
        const next = rows[0]![i + 1]!;
        const run = Math.hypot(next[0] - hi[0], next[2] - hi[2]);
        const step = (m: number): V3 => [
          ((next[0] - hi[0]) / run) * m,
          0,
          ((next[2] - hi[2]) / run) * m,
        ];
        const norm = Math.hypot(out[0], out[2]);
        const off = (p: V3, m: number, y: number): V3 => {
          const [dx, , dz] = step(m);
          return [p[0] + dx + (out[0] / norm) * 0.012, y, p[2] + dz + (out[2] / norm) * 0.012];
        };
        seams.facing(
          [off(hi, 0, hi[1]), off(hi, 0.03, hi[1]), off(lo, 0.03, lo[1]), off(lo, 0, lo[1])],
          out,
        );
        if (lean) continue;
        for (const [m, w, share, stuff] of [
          [0.5, 0.3, 0.8, RAIN],
          [0.95, 0.14, 0.5, RUST],
        ] as const) {
          const top = hi[1] - 0.06 - (hi[1] - next[1]) * (m / run);
          const end = top - (top - lo[1]) * share;
          kit
            .of(stuff)
            .facing(
              [
                off(hi, m - w / 2, top),
                off(hi, m + w / 2, top),
                off(hi, m + w / 5, end),
                off(hi, m - w / 5, end),
              ],
              out,
            );
        }
      }
    }
  }
  return kit.pieces();
}

export function createBridge(engine: Engine, ground: Ground, bridge: Bridge): void {
  const transforms = engine.createTransforms(1);
  transforms.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
  const instances = new Uint32Array([0]);
  for (const piece of buildBridge(bridge, ground, isLean(engine.context.quality.tier))) {
    const { surface, repeat: _, ...as } = piece.stuff;
    const material: MaterialId = engine.addMaterial({
      ...as,
      layer: surface ? SURFACES[surface]! : -1,
    });
    engine.addBatch({ mesh: engine.addMesh(piece), material, transforms, instances });
  }
}

/** Whether the bridge is between two places: its deck with the barriers on it, and what its walls hold. */
export function shadeOf(bridge: Bridge): (a: V3, b: V3) => boolean {
  const { at: upper, meet, half, face, crossing } = bridge;
  /** Half spaces: a point is within if n * p <= w for all. */
  type Solid = (readonly [V3, number])[];
  const solid = (corners: readonly V3[], under: number): Solid => {
    const [a, b, c] = corners as [V3, V3, V3];
    const middle = [0, 2].map((k) => corners.reduce((sum, p) => sum + p[k]!, 0) / 4);
    const planes: Solid = corners.map((p, i) => {
      const q = corners[(i + 1) % 4]!;
      let n: V3 = [q[2] - p[2], 0, p[0] - q[0]];
      if (n[0] * (middle[0]! - p[0]) + n[2] * (middle[1]! - p[2]) > 0) n = [-n[0], 0, -n[2]];
      return [n, n[0] * p[0] + n[2] * p[2]] as const;
    });
    // The plane of the road through three of its corners.
    const [e, f] = [
      [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
    ] as [V3, V3];
    const det = e[0] * f[2] - e[2] * f[0];
    const slopeX = (e[1] * f[2] - e[2] * f[1]) / det;
    const slopeZ = (e[0] * f[1] - e[1] * f[0]) / det;
    const level = a[1] - slopeX * a[0] - slopeZ * a[2];
    planes.push([[-slopeX, 1, -slopeZ], level + 1.35], [[slopeX, -1, slopeZ], under - level]);
    return planes;
  };
  const corner = (side: -1 | 1, q: number): V3 => {
    const d = side * half(crossing.over, side);
    return upper([meet(d, q).s, d]);
  };
  const quad = (q0: number, q1: number): V3[] => [
    corner(-1, q0),
    corner(1, q0),
    corner(1, q1),
    corner(-1, q1),
  ];
  const solids = [
    solid(quad(-face[-1], face[1]), 1.2),
    solid(quad(-face[-1] - PAVED, -face[-1]), 8),
    solid(quad(face[1], face[1] + PAVED), 8),
  ];
  return (a, b) =>
    solids.some((planes) => {
      let [t0, t1] = [0, 1];
      for (const [n, w] of planes) {
        const from = n[0] * a[0] + n[1] * a[1] + n[2] * a[2] - w;
        const to = n[0] * b[0] + n[1] * b[1] + n[2] * b[2] - w;
        if (from > 0 && to > 0) return false;
        if (from > 0) t0 = Math.max(t0, from / (from - to));
        else if (to > 0) t1 = Math.min(t1, from / (from - to));
      }
      return t0 < t1;
    });
}
