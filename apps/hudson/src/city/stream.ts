/** Which tiles of the city are here, and how much of each: `buildBlock` has four levels, one per ring. */
import { packOf } from "@vektor/newyork/pack";
import { CITY_REACH, type CityBlock, type Engine, type StreetTile } from "@vektor/engine";
import type { City } from "@vektor/hudson-wasm";
import {
  COLUMNS,
  type Delivery,
  HALF,
  type Order,
  RANGES,
  type Skyline,
  TILE,
  type TallOrder,
  type Town,
  WHOLE,
} from "@vektor/newyork";

/** A tile changes its ring only when it is this much beyond the border, so that it does not flicker. */
const SLACK = 500;
/** Half a tile's diagonal, the slack and a little time to load. */
const AHEAD = 1300;
/** Orders under way at a time. */
const BUSY = 8;
/** Tiles the sim needs around the aircraft, see `RING` in crates/hudson. */
const SOLID = 2;

interface Held {
  ring: number;
  block: CityBlock | null;
  /** On its way to the GPU: until then `old` is shown. */
  old: CityBlock | null;
  /** Null in the farthest ring: there the land's own cover is enough. */
  ground: StreetTile | null;
  ordered: boolean;
  solid: boolean;
}

/** Up to which distance from the camera to a tile's middle each level is loaded. */
export const ringsFor = (reach: number): readonly number[] =>
  [WHOLE, RANGES[1], RANGES[2], RANGES[3]].map((seen) => seen * reach + AHEAD);

export function ringOf(rings: readonly number[], distance: number, now: number): number {
  for (let ring = 0; ring < rings.length; ring++) {
    const slack = now < 0 ? 0 : ring >= now ? SLACK : -SLACK;
    if (distance <= rings[ring]! + slack) return ring;
  }
  return -1;
}

export function createStream(
  engine: Engine,
  city: Pick<City, "tile">,
  /** Buildings left out, by the first point of their outline: something else stands there. */
  gone: Order["gone"] = [],
  /** Raised roads left out, see `Order`. */
  under: Order["bare"] = [],
  /** Another city than New York: where its files are, and which tiles there are. */
  { base = "", town, reach: most = Infinity }: { base?: string; town?: Town; reach?: number } = {},
) {
  const held = Array.from({ length: COLUMNS * COLUMNS }, (): Held => ({
    ring: -1,
    block: null,
    old: null,
    ground: null,
    ordered: false,
    solid: false,
  }));
  const workers = Array.from(
    { length: Math.min(4, Math.max(1, navigator.hardwareConcurrency - 1)) },
    () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }),
  );
  const rings = ringsFor(CITY_REACH[engine.context.quality.tier]);
  const orders = new Map<number, number>(); // ring by tile
  const failed = new Set<number>();
  let busy = 0;
  let frame = 0;
  // For stills in a hurry: `?reach=1500` loads no more than that, `?bare` leaves the buildings out.
  const wishes = new URLSearchParams(location.search);
  const reach = Number(wishes.get("reach") ?? Infinity);
  const bare = wishes.has("bare");

  let skyline = false; // the far ring is here, or has to be loaded tile by tile
  const swapping: Held[] = [];

  /** Shows `block` for a tile, and what was there until the new one is on the GPU. */
  const show = (tile: Held, block: CityBlock | null): void => {
    if (tile.old) tile.block?.remove();
    else tile.old = tile.block;
    tile.block = block;
    if (block && !block.ready && tile.old) {
      if (!swapping.includes(tile)) swapping.push(tile);
      return;
    }
    tile.old?.remove();
    tile.old = null;
  };
  const swap = (): void => {
    for (let i = swapping.length - 1; i >= 0; i--) {
      const tile = swapping[i]!;
      if (tile.block && !tile.block.ready) continue;
      tile.old?.remove();
      tile.old = null;
      swapping[i] = swapping[swapping.length - 1]!;
      swapping.pop();
    }
  };

  const receive = ({ data }: MessageEvent<Delivery | Skyline>): void => {
    if ("skyline" in data) {
      if (data.error) console.warn(data.error);
      else for (const tile of held) if (tile.ring < 0) tile.ring = 3; // most have nothing tall
      for (const { id, block } of data.skyline) {
        const tile = held[id]!;
        if (tile.ring === 3 && !tile.block && !bare) tile.block = engine.addCityBlock(block);
      }
      skyline = true;
      return;
    }
    busy--;
    const tile = held[data.id]!;
    const ring = orders.get(data.id)!;
    orders.delete(data.id);
    tile.ordered = false;
    if (data.error) {
      console.warn(data.error);
      failed.add(data.id);
      return;
    }
    show(tile, data.block && !bare ? engine.addCityBlock(data.block) : null);
    tile.ground?.remove();
    tile.ground = data.ground && engine.addStreetTile(data.ground);
    tile.ring = ring;
    if (data.raw) {
      city.tile(data.id % COLUMNS, Math.floor(data.id / COLUMNS), data.raw);
      tile.solid = true;
    }
  };
  for (const w of workers) w.addEventListener("message", receive);
  const tall: TallOrder = {
    gone,
    ...(town && { town }),
    tall: new URL(`${base}tall.bin`, document.baseURI).href,
  };
  workers[0]!.postMessage(tall, []);

  /** Orders the nearest tile that is missing. False: none. */
  const next = (): boolean => {
    const [x = 0, , z = 0] = engine.camera.position;
    let best = -1;
    let nearest = Infinity;
    let wanted = 0;
    for (let id = 0; id < held.length; id++) {
      const tile = held[id]!;
      const column = id % COLUMNS;
      const row = (id - column) / COLUMNS;
      const dx = (column + 0.5) * TILE - HALF - x;
      const dz = (row + 0.5) * TILE - HALF - z;
      const distance = Math.hypot(dx, dz);
      if (Math.max(Math.abs(dx + x), Math.abs(dz + z)) > most) continue;
      const ring = distance > reach ? -1 : ringOf(rings, distance, tile.ring);
      const solid = Math.max(Math.abs(dx), Math.abs(dz)) < (SOLID + 0.5) * TILE;
      if (!solid) tile.solid = false;
      if (ring < 0 && !tile.ordered) {
        show(tile, null);
        tile.ground?.remove();
        tile.ground = null;
        tile.ring = -1;
      }
      if (ring < 0 || tile.ordered || failed.has(id)) continue;
      if (ring === 3 && !skyline) continue;
      if (ring === tile.ring && (tile.solid || !solid)) continue;
      if (distance < nearest) {
        nearest = distance;
        best = id;
        wanted = ring;
      }
    }
    if (best < 0) return false;
    const column = best % COLUMNS;
    const row = (best - column) / COLUMNS;
    // New York lies there tile by tile, the other places in packs.
    const { name, part } = packOf(column, row);
    const file = base ? name : `${column}_${row}.bin`;
    const order: Order = {
      id: best,
      url: new URL(`${base}tiles/${file}`, document.baseURI).href,
      ...(base && { part }),
      column,
      row,
      level: wanted as Order["level"],
      gone,
      bare: under,
      ...(town && { town }),
      raw: nearest < (SOLID + 1) * TILE * 1.5,
    };
    held[best]!.ordered = true;
    orders.set(best, wanted);
    workers[best % workers.length]!.postMessage(order, []);
    busy++;
    return true;
  };

  const update = (): void => {
    swap();
    // Looking through all tiles costs a little: not in every frame.
    if (frame++ % 4 !== 0) return;
    for (let i = busy; i < BUSY; i++) if (!next()) break;
  };
  return {
    update,
    /** Loads all that the camera sees, for stills from where the query puts it. */
    async settle(params?: URLSearchParams): Promise<void> {
      const { VIEWS } = await import("../views");
      const pose = VIEWS[(params?.get("shot") ?? "").split(/[,@]/)[0]!];
      const eye = params?.get("eye")?.split(",").map(Number) ?? pose?.eye;
      if (eye) engine.camera.position.set(eye);
      frame = 0;
      for (;;) {
        frame = 0;
        update();
        if (skyline && orders.size === 0) return;
        await new Promise((done) => setTimeout(done, 20));
      }
    },
  };
}
