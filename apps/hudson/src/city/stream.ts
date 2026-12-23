/** Which tiles of the city are here, and how much of each: near ones whole, far ones only what stands out. */
import type { CityBlock, Engine, StreetTile } from "@vektor/engine";
import type { City } from "@vektor/hudson-wasm";
import { COLUMNS, type Delivery, HALF, type Order, TILE } from "@vektor/newyork";

/** Up to this distance from the camera to a tile's middle, buildings from this height on. */
const RINGS = [
  { to: 4500, least: 0 },
  { to: 9000, least: 13 },
  { to: 22000, least: 32 },
] as const;
/** A tile changes its ring only when it is this much beyond the border, so that it does not flicker. */
const SLACK = 500;
/** Orders under way at a time. */
const BUSY = 8;
/** Tiles the sim needs around the aircraft, see `RING` in crates/hudson. */
const SOLID = 2;

interface Held {
  ring: number;
  block: CityBlock | null;
  ground: StreetTile | null;
  ordered: boolean;
  solid: boolean;
}

export function ringOf(distance: number, now: number): number {
  for (let ring = 0; ring < RINGS.length; ring++) {
    const slack = now < 0 ? 0 : ring >= now ? SLACK : -SLACK;
    if (distance <= RINGS[ring]!.to + slack) return ring;
  }
  return -1;
}

export function createStream(engine: Engine, city: City) {
  const held = Array.from({ length: COLUMNS * COLUMNS }, (): Held => ({
    ring: -1,
    block: null,
    ground: null,
    ordered: false,
    solid: false,
  }));
  const workers = Array.from(
    { length: Math.min(4, Math.max(1, navigator.hardwareConcurrency - 1)) },
    () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }),
  );
  const rings = new Map<number, number>();
  const failed = new Set<number>();
  let busy = 0;
  let frame = 0;
  // For stills in a hurry: `?reach=1500` loads no more than that, `?bare` leaves the buildings out.
  const wishes = new URLSearchParams(location.search);
  const reach = Number(wishes.get("reach") ?? Infinity);
  const bare = wishes.has("bare");

  const receive = ({ data }: MessageEvent<Delivery>): void => {
    busy--;
    const tile = held[data.id]!;
    const ring = rings.get(data.id)!;
    rings.delete(data.id);
    tile.ordered = false;
    if (data.error) {
      console.warn(data.error);
      failed.add(data.id);
      return;
    }
    tile.block?.remove();
    tile.block = data.block && !bare ? engine.addCityBlock(data.block) : null;
    tile.ground?.remove();
    tile.ground = data.ground && engine.addStreetTile(data.ground);
    tile.ring = ring;
    if (data.raw) {
      city.tile(data.id % COLUMNS, Math.floor(data.id / COLUMNS), data.raw);
      tile.solid = true;
    }
  };
  for (const w of workers) w.addEventListener("message", receive);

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
      const ring = distance > reach ? -1 : ringOf(distance, tile.ring);
      const solid = Math.max(Math.abs(dx), Math.abs(dz)) < (SOLID + 0.5) * TILE;
      if (!solid) tile.solid = false;
      if (ring < 0 && !tile.ordered) {
        tile.block?.remove();
        tile.block = null;
        tile.ground?.remove();
        tile.ground = null;
        tile.ring = -1;
      }
      if (ring < 0 || tile.ordered || failed.has(id)) continue;
      if (ring === tile.ring && tile.solid === solid) continue;
      if (distance < nearest) {
        nearest = distance;
        best = id;
        wanted = ring;
      }
    }
    if (best < 0) return false;
    const column = best % COLUMNS;
    const row = (best - column) / COLUMNS;
    const order: Order = {
      id: best,
      url: new URL(`tiles/${column}_${row}.bin`, document.baseURI).href,
      column,
      row,
      least: RINGS[wanted]!.least,
      raw: nearest < (SOLID + 1) * TILE * 1.5,
    };
    held[best]!.ordered = true;
    rings.set(best, wanted);
    workers[best % workers.length]!.postMessage(order, []);
    busy++;
    return true;
  };

  const update = (): void => {
    // Looking through all tiles costs a little: not in every frame.
    if (frame++ % 4 !== 0) return;
    for (let i = busy; i < BUSY; i++) if (!next()) break;
  };
  return {
    update,
    /** For stills: loads all that a view shows. `?shot` with a pose of its own needs the camera there first. */
    async settle(params: URLSearchParams): Promise<void> {
      const { VIEWS } = await import("../views");
      const pose = VIEWS[(params.get("shot") ?? "").split(",")[0]!];
      const eye = params.get("eye")?.split(",").map(Number) ?? pose?.eye;
      if (eye) engine.camera.position.set(eye);
      frame = 0;
      for (;;) {
        frame = 0;
        update();
        if (rings.size === 0) return;
        await new Promise((done) => setTimeout(done, 20));
      }
    },
  };
}
