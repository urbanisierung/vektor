import { CityWall } from "@vektor/engine";
import { areaOf, chance, rectangle, Shape } from "../pitch";
import { Building, cornerOf, UNIT } from "../tile";
import type { Dress } from "./index";
import { streets } from "./paris";

/** Kinds of city_town.wgsl. */
const Kind = {
  glass: 73,
  home: 64,
  terrace: 65,
  villa: 66,
  cube: 67,
  block: 68,
  slab: 69,
  flats: 70,
  office: 72,
  works: 74,
  hall: 75,
} as const;
/** What walls are made of there. */
const Wall = {
  plaster: 0,
  brick: 1,
  timber: 2,
  boards: 3,
  concrete: 4,
  metal: 5,
  ashlar: 6,
  cladding: 7,
} as const;

export const rgb = (hex: number): number =>
  (((hex >> 19) & 31) << 11) | (((hex >> 10) & 63) << 5) | ((hex >> 3) & 31);
/** Bitumen, gravel, some with plants. */
const FLAT = [0x8b8880, 0x7b7974, 0x9a968c, 0x6f7060, 0x77805c].map(rgb);
const PALE = [0xd9d6cc, 0xc9c6bd, 0xdedbd2, 0xb9bcbc].map(rgb);
const METAL = [0xb4bbbd, 0x8f9aa0, 0xc6c4ba, 0x6f8494].map(rgb);

/** x, z, metres around. */
export type Quarter = readonly [number, number, number];
/** What tells one country of plaster and tiled roofs from another. */
export interface Look {
  plaster: readonly number[];
  tiles: readonly number[];
  /** Of churches, courts and old schools. */
  stone: readonly number[];
  /** Quarters of closed rows. */
  rows: readonly Quarter[];
  /** Hearts of old towns with houses of oak and plaster. */
  old: readonly Quarter[];
  /** How steep roofs are against those of the Upper Rhine; 1 if left out. */
  steep?: number;
  /** Share of small houses and sheds made of dark boards. */
  boards?: { share: number; colours: readonly number[] };
  /** The rows are all under tiles: what is flat on the map there gets their colour, whatever it was told. */
  clay?: boolean;
  /** Share of the houses in closed rows that carry a terrace instead of a pitched roof, and what it is laid with. */
  terraces?: { share: number; colours: readonly number[] };
  /** Share of the houses built of bare brick, and its colours. */
  brick?: { share: number; colours: readonly number[] };
  /** Roofs of zinc as in Paris: steep below, almost flat above, on deep and crooked houses, too; what is flat is of zinc as well. */
  mansard?: boolean;
  /** Share of the houses in closed rows that are built of blocks of `stone`; 0.16 if left out. */
  ashlar?: number;
  /** Where towers are of glass, in these colours. */
  glass?: { quarters: readonly Quarter[]; colours: readonly number[] };
  /** Where every small house has a strong colour of its own. */
  bright?: { quarters: readonly Quarter[]; colours: readonly number[] };
}

const pickOf = (list: readonly number[], share: number): number =>
  list[Math.min(list.length - 1, Math.floor(share * list.length))]!;
const within = (list: readonly Quarter[], x: number, z: number) =>
  list.some(([a, c, reach]) => Math.hypot(x - a, z - c) < reach);

/**
 * Plaster under tiled roofs, closed rows in the old quarters, oak and plaster in the old towns, flat roofs only on what is large, high or new.
 */
export const tiled = (look: Look): Dress => {
  const { plaster: PLASTER, tiles: TILES, stone: STONE, rows: ROWS, old: OLD } = look;
  const { steep: tilt = 1, boards, brick, bright, clay = false, terraces } = look;
  const { mansard = false, ashlar = 0.16 } = look;
  return (tile, column, row) => {
    const b = tile.buildings;
    const near = streets(tile.roads);
    const [x0, z0] = cornerOf(column, row);
    const edges = new Uint8Array(b.points.length / 2);
    let [ring, at] = [0, 0];
    for (let i = 0; i < b.rings.length; i++) {
      const size = b.sizes[ring]!;
      const from = at;
      const outline = b.points.subarray(from * 2, (from + size) * 2);
      for (let r = b.rings[i]!; r > 0; r--) at += b.sizes[ring++]!;
      if (b.mark[i]) continue;
      // The same in every tile and on every load.
      const seed = (Math.imul(outline[0]!, 40503) ^ Math.imul(outline[1]!, 7919) ^ size) >>> 0;
      const own = (n: number): number => chance(seed, n + 80);
      let [cx, cz] = [x0, z0];
      for (let k = 0; k < size; k++) {
        cx += outline[k * 2]! / size / UNIT;
        cz += outline[k * 2 + 1]! / size / UNIT;
      }
      const high = b.top[i]! / 10;
      const kind = b.kind[i]!;
      const area = areaOf(outline as unknown as number[]) / 2 / UNIT / UNIT;
      const known = b.colour[i]! > 0;
      // Who drew the map often wrote "red" for tiles: no roof is as red as that.
      if (b.roofColour[i]! >> 11 > 22 && ((b.roofColour[i]! >> 5) & 63) < 22) b.roofColour[i] = 0;
      const roofed = clay && kind !== Building.garage && within(ROWS, cx, cz);
      if (roofed && b.roofColour[i]) {
        const told = b.roofColour[i]!;
        // Red has to lead and blue comes last: anything else is no tile.
        const green = ((told >> 5) & 63) / 2;
        if (told >> 11 < green + 3 || (told & 31) > green + 1) b.roofColour[i] = 0;
      }
      const paint = (colour: number): void => {
        if (!known) b.colour[i] = colour;
      };
      const flat = (): void => {
        if (!b.roofColour[i]) b.roofColour[i] = pickOf(roofed ? TILES : FLAT, own(1));
      };

      if (kind === Building.garage || high < 3.2) {
        paint(pickOf(PALE, own(2)));
        flat();
        continue;
      }
      const box = rectangle(outline as unknown as number[]);
      const short = box.short / UNIT;
      const full = area / ((box.long / UNIT) * short || 1);
      const lone = b.roof[i] === Shape.flat && b.base[i] === 0;
      /** Tiles on it: the map knows the height of the ridge, which is now above the walls. */
      const pitch = (shape: number, steep: number, most: number): void => {
        if (!b.roofColour[i]) b.roofColour[i] = pickOf(TILES, own(1));
        if (!lone) return;
        const rise = Math.min(most, short * steep * tilt, high * 0.62);
        if (rise < 1.4) return;
        b.roof[i] = shape;
        b.roofHeight[i] = Math.round(rise * 10);
        b.top[i]! += Math.round(rise * 4);
      };

      const wooden = boards !== undefined && high < 12 && area < 420 && own(9) < boards.share;
      if (wooden && (kind === Building.shed || own(10) < 0.5)) {
        // Barns, huts and houses of dark larch.
        b.kind[i] = Kind.home;
        b.material[i] = Wall.boards;
        paint(pickOf(boards.colours, own(2)));
        if (full > 0.5) pitch(Shape.gabled, 0.5, 5);
        else flat();
        continue;
      }
      if (kind === Building.shed) {
        const steel = area > 700 || own(3) < 0.6;
        b.kind[i] = steel ? Kind.hall : Kind.works;
        b.material[i] = steel ? Wall.metal : Wall.brick;
        paint(steel ? pickOf(METAL, own(2)) : pickOf(STONE, own(2)));
        if (!steel && full > 0.7) pitch(Shape.gabled, 0.3, 4);
        else flat();
        continue;
      }
      if (high > 38 && look.glass && own(3) < 0.8 && within(look.glass.quarters, cx, cz)) {
        b.kind[i] = Kind.glass;
        b.material[i] = Wall.cladding;
        b.colour[i] = pickOf(look.glass.colours, own(4));
        flat();
        continue;
      }
      if (high > 38) {
        b.kind[i] = own(3) < 0.6 ? Kind.slab : Kind.office;
        b.material[i] = own(4) < 0.6 ? Wall.concrete : Wall.cladding;
        paint(pickOf(PALE, own(2)));
        flat();
        continue;
      }
      if (kind === Building.civic) {
        // Old ones of red stone under tiles, those of the sixties flat and of concrete.
        const old = area < 900 && full > 0.5 && own(3) < 0.6;
        b.kind[i] = old ? Kind.block : Kind.office;
        b.material[i] = old ? Wall.ashlar : own(4) < 0.5 ? Wall.concrete : Wall.plaster;
        paint(pickOf(old ? STONE : PALE, own(2)));
        if (old) pitch(Shape.hipped, 0.42, 8);
        else flat();
        continue;
      }
      const rows = within(ROWS, cx, cz);
      // Doors and shops look at the street.
      let [front, best, most] = [-1, 0, 0];
      if (area > 45)
        for (let k = 0; k < size; k++) {
          const n = (k + 1) % size;
          const [ax, az] = [outline[k * 2]! / UNIT, outline[k * 2 + 1]! / UNIT];
          const [dx, dz] = [outline[n * 2]! / UNIT - ax, outline[n * 2 + 1]! / UNIT - az];
          const long = Math.hypot(dx, dz);
          if (long < 2.5) continue;
          const street = near(ax + dx / 2, az + dz / 2, dz / long, -dx / long);
          if (!street) continue;
          if (rows && high > 9 && own(5) < (street === 2 ? 0.7 : 0.15))
            edges[from + k] = CityWall.shops;
          if (street > best || (street === best && long > most))
            [front, most, best] = [k, long, street];
        }
      if (front >= 0) edges[from + front]! |= CityWall.front;

      b.material[i] = Wall.plaster;
      const strong =
        bright !== undefined && high < 13 && area < 260 && within(bright.quarters, cx, cz);
      if (strong) b.colour[i] = pickOf(bright.colours, own(2));
      else if (brick && own(12) < brick.share) {
        b.material[i] = Wall.brick;
        paint(pickOf(brick.colours, own(2)));
      }
      paint(pickOf(PLASTER, own(2)));
      if (high < 14 && area < 260 && within(OLD, cx, cz) && own(6) < 0.55) {
        b.kind[i] = Kind.terrace;
        b.material[i] = Wall.timber;
        if (!known) b.colour[i] = PLASTER[Math.floor(own(2) * 3)]!;
        pitch(Shape.gabled, 0.55, 6.5);
      } else if (high < 10.5 && area < 330) {
        // One and two families. The youngest are white boxes.
        const young = own(3) > 0.93;
        b.kind[i] = young ? Kind.cube : area > 170 ? Kind.villa : Kind.home;
        if (young) flat();
        else if (full > 0.5) pitch(own(7) < 0.8 ? Shape.gabled : Shape.hipped, 0.44, 5.5);
        else flat();
      } else if (rows && high > 8 && high < (mansard ? 33 : 26) && area < (mansard ? 4200 : 1100)) {
        b.kind[i] = Kind.block;
        if (own(4) < ashlar) {
          b.material[i] = Wall.ashlar;
          if (!known) b.colour[i] = pickOf(STONE, own(8));
        }
        if (terraces && own(11) < terraces.share) {
          if (!b.roofColour[i]) b.roofColour[i] = pickOf(terraces.colours, own(1));
        } else if (mansard) {
          if (!b.roofColour[i]) b.roofColour[i] = pickOf(TILES, own(1));
          if (lone && area < 1500 && full > 0.3) {
            b.roof[i] = Shape.mansard;
            b.roofHeight[i] = Math.round(10 * Math.min(5, 2.2 + short * 0.12));
            b.top[i]! += 12;
          }
        } else if (short < 24 && full > 0.45)
          pitch(own(7) < 0.75 ? Shape.gabled : Shape.hipped, 0.38, 6);
        else flat();
      } else if (area > 1300 || high > 21 || short > 20 || full < 0.5) {
        const work = own(3) < 0.45;
        b.kind[i] = work ? Kind.office : high > 14 ? Kind.slab : Kind.flats;
        if (high > 14 && !work) b.material[i] = own(4) < 0.5 ? Wall.concrete : Wall.plaster;
        flat();
      } else {
        // Flats in rows with grass between them, three storeys under a tiled roof.
        b.kind[i] = own(3) < 0.75 ? Kind.home : Kind.flats;
        if (own(4) < 0.72) pitch(Shape.gabled, 0.36, 4.8);
        else flat();
      }
    }
    return { ...tile, buildings: { ...b, edges } };
  };
};
