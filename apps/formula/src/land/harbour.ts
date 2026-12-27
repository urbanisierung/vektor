/** A harbour: quay walls out of country.bin with their paving, bollards and ladders, and the boats that lie there and move a little. */
import { type Engine, isLean } from "@vektor/engine";
import type { V3 } from "@vektor/shell/shape";
import type { Ground, Part } from "../part";
import { SURFACES } from "../surfaces";
import { cast, Kit, paint, type Piece, STEEL, type Stuff } from "../venue/kit";
import { heightAt } from "../venue/ground";
import { dice } from "../venue/plan";
import { BOATS, type BoatName } from "./boats";
import { builtIn } from "./walks";
import { addPieces, COPING, FLAGS } from "./terraces";

/** One point of a wall, metres. */
interface Edge {
  x: number;
  z: number;
  y: number;
  /** Metres of paving behind it. */
  wide: number;
  /** Unit, towards the water. */
  out: readonly [number, number];
}
export type Quay = readonly Edge[];

const WALL = cast([0.5, 0.45, 0.37]);
/** Where the water reaches: green and dark. */
const TIDE = cast([0.12, 0.13, 0.085]);
const IRON = paint([0.03, 0.035, 0.04], 0.5, 0.3);

export function readQuays(lists: readonly number[][]): Quay[] {
  return lists.map((list) => {
    const points = Array.from({ length: list.length / 4 }, (_, i) =>
      list.slice(i * 4, i * 4 + 4).map((v) => v / 10),
    );
    return points.map(([x, z, y, wide], i): Edge => {
      const [a, b] = [points[Math.max(0, i - 1)]!, points[Math.min(points.length - 1, i + 1)]!];
      const [dx, dz] = [b[0]! - a[0]!, b[1]! - a[1]!];
      const run = Math.hypot(dx, dz) || 1;
      // Going along the wall the water lies on the right.
      return { x: x!, z: z!, y: y!, wide: wide!, out: [-dz / run, dx / run] };
    });
  });
}

export function buildQuays(quays: readonly Quay[], sea: number, lean: boolean): Piece[] {
  const kit = new Kit(lean);
  for (const quay of quays) {
    let along = 0;
    for (let i = 1; i < quay.length; i++) {
      const [a, b] = [quay[i - 1]!, quay[i]!];
      const at = (e: Edge, off: number, y: number): V3 => [
        e.x + e.out[0] * off,
        y,
        e.z + e.out[1] * off,
      ];
      const run = Math.hypot(b.x - a.x, b.z - a.z);
      const out: V3 = [a.out[0] + b.out[0], 0, a.out[1] + b.out[1]];
      const face = (stuff: Stuff, lo: number, hi: (e: Edge) => number): void =>
        kit.of(stuff).facing([at(a, 0, lo), at(b, 0, lo), at(b, 0, hi(b)), at(a, 0, hi(a))], out);
      face(TIDE, sea - 3, () => sea + 0.45);
      face(WALL, sea + 0.45, (e) => e.y - 0.3);
      const strip = (stuff: Stuff, from: number, to: (e: Edge) => number, y: number): void =>
        kit
          .of(stuff)
          .facing(
            [
              at(a, from, a.y + y),
              at(b, from, b.y + y),
              at(b, -to(b), b.y + y),
              at(a, -to(a), a.y + y),
            ],
            [0, 1, 0],
          );
      strip(COPING, 0.12, () => 0.6, 0.02);
      strip(FLAGS, -0.6, (e) => e.wide, 0);
      kit
        .of(COPING)
        .facing(
          [
            at(a, 0.12, a.y - 0.3),
            at(b, 0.12, b.y - 0.3),
            at(b, 0.12, b.y + 0.02),
            at(a, 0.12, a.y + 0.02),
          ],
          out,
        );
      if (lean) continue;
      const before = along;
      along += run;
      if (Math.floor(before / 13) !== Math.floor(along / 13)) {
        // A bollard, and a fender of old tyres below.
        const [x, , z] = at(b, -0.55, 0);
        kit.of(IRON).lathe(
          [x, b.y, z],
          [
            [0, 0.2],
            [0.3, 0.13],
            [0.36, 0.24],
            [0.46, 0.2],
            [0.48, 0],
          ],
          7,
        );
        kit.of(IRON).bar(at(b, 0.16, sea + 0.5), at(b, 0.16, b.y - 0.35), 0.5, 0.2);
      }
      if (Math.floor(before / 47) !== Math.floor(along / 47)) {
        const steel = kit.of(STEEL);
        const [dx, dz] = [(b.x - a.x) / run, (b.z - a.z) / run];
        const rung = (side: number, y: number): V3 => {
          const p = at(a, 0.22, y);
          return [p[0] + dx * side, y, p[2] + dz * side];
        };
        for (const side of [-0.25, 0.25])
          steel.bar(rung(side, sea - 0.5), rung(side, a.y + 0.8), 0.06);
        for (let y = sea; y < a.y; y += 0.32) steel.bar(rung(-0.25, y), rung(0.25, y), 0.04);
      }
    }
  }
  return kit.pieces();
}

export interface Berth {
  boat: BoatName;
  x: number;
  z: number;
  yaw: number;
}
/** Boats side by side with their stern to the wall, where there is water enough before it. */
export function berthsOf(
  quays: readonly Quay[],
  places: readonly (readonly [number, number, number, number])[],
  /** Whether a hull floats there. */
  floats: (x: number, z: number) => boolean,
): Berth[] {
  const roll = dice(43);
  const out: Berth[] = [];
  const edges = quays.flat();
  /** Metres to the nearest wall in front of a place, up to `most`. */
  const room = (
    x: number,
    z: number,
    [ox, oz]: readonly [number, number],
    most: number,
    half: number,
  ): boolean => {
    for (const e of edges) {
      const [dx, dz] = [e.x - x, e.z - z];
      const ahead = dx * ox + dz * oz;
      if (ahead > 2.5 && ahead < most && Math.abs(dx * oz - dz * ox) < half) return false;
    }
    return true;
  };
  const taken: { x: number; z: number; r: number }[] = [];
  for (const quay of quays) {
    let free = 0;
    for (let i = 1; i < quay.length - 1; i++) {
      const [a, b] = [quay[i]!, quay[i + 1]!];
      const run = Math.hypot(b.x - a.x, b.z - a.z);
      free += run;
      const place = places.find(([x, z, r]) => Math.hypot(a.x - x, a.z - z) < r);
      if (!place || roll() > place[3]) continue;
      // Around a corner they would lie across each other.
      const next = quay[Math.min(quay.length - 1, i + 3)]!;
      const last = quay[Math.max(0, i - 3)]!;
      if (
        next.out[0] * a.out[0] + next.out[1] * a.out[1] < 0.96 ||
        last.out[0] * a.out[0] + last.out[1] * a.out[1] < 0.96
      )
        continue;
      const names = (Object.keys(BOATS) as BoatName[]).filter((name) => BOATS[name].moored);
      const boat = names[Math.floor(roll() ** 1.2 * names.length)]!;
      const { long, wide } = BOATS[boat];
      if (free < wide / 2) continue;
      const off = long / 2 + 1.6;
      const [x, z] = [a.x + a.out[0] * off, a.z + a.out[1] * off];
      if (!room(a.x, a.z, a.out, long * 1.45 + 4, wide / 2 + 2)) continue;
      // Circles along both hulls: neighbours may touch fenders, no more.
      const own = [-0.36, 0, 0.36].map((t) => ({
        x: x + a.out[0] * long * t,
        z: z + a.out[1] * long * t,
        r: wide / 2 + 0.45,
      }));
      if (!own.every((p) => floats(p.x, p.z))) continue;
      if (own.some((p) => taken.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < p.r + q.r)))
        continue;
      taken.push(
        ...own,
        ...[-0.18, 0.18, 0.46].map((t) => ({
          x: x + a.out[0] * long * t,
          z: z + a.out[1] * long * t,
          r: wide / 2 + 0.45,
        })),
      );
      free = -wide / 2;
      // Its bow, +x of the model, points out.
      out.push({ boat, x, z, yaw: Math.atan2(-a.out[1], a.out[0]) });
    }
  }
  return out;
}

export function createHarbour(
  engine: Engine,
  ground: Ground,
  sea: number,
  lists: readonly number[][],
  places: readonly (readonly [number, number, number, number])[],
): Part {
  const lean = isLean(engine.context.quality.tier);
  const quays = readQuays(lists);
  addPieces(engine, buildQuays(quays, sea, lean), false);
  const berths = berthsOf(quays, places, (x, z) => heightAt(ground, x, z) < sea - 0.4);
  // Guests on the large ones: along the rails of the after decks.
  const { walks } = builtIn(ground);
  for (const { boat, x, z, yaw } of berths) {
    const decks = BOATS[boat].guests;
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    const spots = decks.flatMap(([from, to, side, y]) =>
      Array.from({ length: Math.round((to - from) / 0.8) }, (_, i) => {
        const [a, b] = [from + i * 0.8, side];
        return { x: x + c * a + s * b, y: sea + y, z: z - s * a + c * b, yaw: yaw + Math.PI / 2 };
      }),
    );
    if (spots.length) walks.push({ spots, crowd: 0.5 });
  }
  const groups = (Object.keys(BOATS) as BoatName[]).flatMap((name) => {
    const own = berths.filter(({ boat }) => boat === name);
    if (!own.length) return [];
    const { levels, long } = BOATS[name];
    const transforms = engine.createTransforms(own.length);
    const matrices = new Float32Array(own.length * 16);
    const instances = Uint32Array.from({ length: own.length }, (_, i) => i);
    let near = 0;
    for (const { to, build } of levels) {
      const kit = new Kit(lean);
      build(kit);
      for (const { stuff, ...mesh } of kit.pieces()) {
        const { surface, repeat: _, ...as } = stuff;
        engine.addBatch({
          mesh: engine.addMesh(mesh),
          material: engine.addMaterial({ ...as, layer: surface ? SURFACES[surface]! : -1 }),
          transforms,
          instances,
          near,
          far: lean ? to * 0.6 : to,
          castsShadow: near === 0,
        });
      }
      near = lean ? to * 0.6 : to;
    }
    return [{ own, transforms, matrices, long }];
  });
  let moved = -1;
  return {
    update(_dt, time) {
      // Slow enough for ten steps a second.
      const step = Math.floor(time * (lean ? 8 : 30));
      if (step === moved) return;
      moved = step;
      for (const { own, transforms, matrices, long } of groups) {
        const calm = Math.min(1, 9 / long);
        for (let i = 0; i < own.length; i++) {
          const { x, z, yaw } = own[i]!;
          const phase = x * 0.7 + z * 1.3;
          const roll = 0.045 * calm * Math.sin(time * (0.7 + 0.5 * calm) + phase);
          const heave = 0.09 * calm * Math.sin(time * 0.9 + phase * 1.7);
          const [c, s, cr, sr] = [Math.cos(yaw), Math.sin(yaw), Math.cos(roll), Math.sin(roll)];
          const o = i * 16;
          matrices[o] = c;
          matrices[o + 1] = 0;
          matrices[o + 2] = -s;
          matrices[o + 4] = s * sr;
          matrices[o + 5] = cr;
          matrices[o + 6] = c * sr;
          matrices[o + 8] = s * cr;
          matrices[o + 9] = -sr;
          matrices[o + 10] = c * cr;
          matrices[o + 12] = x;
          matrices[o + 13] = sea + heave;
          matrices[o + 14] = z;
          matrices[o + 15] = 1;
        }
        transforms.write(matrices);
      }
    },
  };
}
