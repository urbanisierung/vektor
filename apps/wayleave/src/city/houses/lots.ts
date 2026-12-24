/** The buildings of an order as lots that know their neighbours and the streets around them. */
import { Building, Lacks, LaidRoad, PLOT, ROAD_WIDTHS } from "@vektor/wayleave-wasm";
import type { Order } from "../order";
import { type Lot, State } from "./kit";

/** Metres from a lot's side to the kerb of a street that makes it a corner. */
const CORNER = 12;

/** x, z along every road, each with the road's half width. */
function kerbs(words: Uint32Array<ArrayBuffer>): number[] {
  const f = new Float32Array(words.buffer, words.byteOffset, words.length);
  const out: number[] = [];
  for (let at = 0; at < words.length; at += LaidRoad.words) {
    const c = f.subarray(at + LaidRoad.curveF, at + LaidRoad.curveF + 6);
    const parts = Math.max(1, Math.ceil(f[at + LaidRoad.lengthF]! / 6));
    const half = (ROAD_WIDTHS[words[at + LaidRoad.look]! & 0xff] ?? 9) / 2;
    for (let i = 0; i <= parts; i++) {
      const t = i / parts;
      const s = 1 - t;
      out.push(
        s * s * c[0]! + 2 * s * t * c[2]! + t * t * c[4]!,
        s * s * c[1]! + 2 * s * t * c[3]! + t * t * c[5]!,
        half,
      );
    }
  }
  return out;
}

export function lotsOf({ buildings: words, own, roads }: Order): Lot[] {
  const f = new Float32Array(words.buffer, words.byteOffset, words.length);
  const lots: Lot[] = [];
  for (let at = 0; at < words.length; at += Building.words) {
    const size = words[at + Building.size]!;
    const look = words[at + Building.look]!;
    const zone = size >>> 24;
    const [bx, bz] = [f[at + Building.backF]!, f[at + Building.backF + 1]!];
    const road = words[at + Building.road]!;
    lots.push({
      id: words[at + Building.id]!,
      x: f[at + Building.xF]!,
      y: f[at + Building.yF]!,
      z: f[at + Building.zF]!,
      bx,
      bz,
      wide: (size & 0xff) * PLOT,
      deep: ((size >> 8) & 0xff) * PLOT,
      zone,
      item: (size >> 16) & 0xff,
      level: Math.min(Math.max(look & 0xff, 1), 5),
      floors: Math.max((look >> 8) & 0xff, 1),
      seed: look >>> 16,
      built: f[at + Building.builtF]!,
      state: stateOf(words[at + Building.state]!),
      road,
      // Both sides of a straight road: which way is back tells them apart.
      street: (Math.imul(road * 2 + (bx + bz * 1.618 > 0 ? 1 : 0) + 1, 0x9e3779b1) >>> 12) ^ zone,
      left: null,
      right: null,
      leftStreet: false,
      rightStreet: false,
    });
  }
  const streets = kerbs(roads);
  for (let i = 0; i < own; i++) {
    const lot = lots[i]!;
    /** Middle of the front half of one side; -1 left. */
    const beside = (side: number, out: number, v: number): [number, number] => {
      const u = side * (lot.wide / 2 + out);
      const b = v - lot.deep / 2;
      return [lot.x - lot.bz * u + lot.bx * b, lot.z + lot.bx * u + lot.bz * b];
    };
    const neighbour = (side: number): Lot | null => {
      const [x, z] = beside(side, 0, 0);
      for (const other of lots) {
        if (other === lot || Math.abs(other.x - x) + Math.abs(other.z - z) > 60) continue;
        // Its front corner on our side against ours, and no bend between.
        const u = -side * (other.wide / 2);
        const b = -other.deep / 2;
        const [ox, oz] = [
          other.x - other.bz * u + other.bx * b,
          other.z + other.bx * u + other.bz * b,
        ];
        if (Math.hypot(ox - x, oz - z) < 1.2 && other.bx * lot.bx + other.bz * lot.bz > 0.97)
          return other;
      }
      return null;
    };
    const street = (side: number): boolean => {
      const [x, z] = beside(side, 0, lot.deep * 0.6);
      for (let k = 0; k < streets.length; k += 3)
        if (Math.hypot(streets[k]! - x, streets[k + 1]! - z) < streets[k + 2]! + CORNER)
          return true;
      return false;
    };
    lot.left = neighbour(-1);
    lot.right = neighbour(1);
    lot.leftStreet = !lot.left && street(-1);
    lot.rightStreet = !lot.right && street(1);
  }
  return lots;
}

/** The worst shows. */
const stateOf = (word: number): number =>
  word & (Lacks.ruin | Lacks.burning)
    ? State.burnt
    : word & Lacks.people
      ? State.empty
      : word & Lacks.power
        ? State.noPower
        : State.fine;
