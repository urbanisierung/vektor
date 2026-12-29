/** Loads tiles off the main thread: `new Worker(new URL("@vektor/newyork/worker"...))`. */
import type { CityBlockDesc, StreetTileDesc } from "@vektor/engine";
import { buildBlock } from "./block";
import { FRONTS } from "./fronts";
import { buildGround } from "./ground";
import { partOf } from "./pack";
import { unpackTall } from "./tall";
import { strip } from "./bare";
import { MODELLED } from "./modelled";
import { COLUMNS, cornerOf, MARKED, readTile, type Tile, type Town, UNIT, unpack } from "./tile";

export interface Order {
  id: number;
  url: string;
  /** The file is a pack, see `pack.ts`: which of its tiles. */
  part?: number;
  column: number;
  row: number;
  /** How far away it is, see `buildBlock`. */
  level: 0 | 1 | 2 | 3;
  /** Buildings to leave out: x and z of the first point of the outline, metres. */
  gone: readonly (readonly [number, number])[];
  /** The middle of a way, x and z, metres: raised roads and rails that run along it, less than 7 m away, are left out. */
  bare?: readonly (readonly [number, number])[];
  /** Not New York. */
  town?: Town;
  /** Send the unpacked file back too, for the sim. */
  raw: boolean;
}
/** Instead of a tile: `tall.bin`, answered by a `Skyline`. */
export interface TallOrder {
  tall: string;
  gone: Order["gone"];
  town?: Town;
}
/** The tallest buildings of all tiles, at level 3. */
export interface Skyline {
  skyline: { id: number; block: CityBlockDesc }[];
  error?: string;
}
export interface Delivery {
  id: number;
  block: CityBlockDesc | null;
  ground: StreetTileDesc | null;
  raw?: Uint8Array<ArrayBuffer>;
  error?: string;
}

/** Marks the buildings of `gone` as if a model took their place. */
function clear(tile: Tile, column: number, row: number, gone: Order["gone"]): Tile {
  if (gone.length === 0) return tile;
  const { rings, sizes, points, mark } = tile.buildings;
  const [x0, z0] = cornerOf(column, row);
  let [ring, at] = [0, 0];
  for (let b = 0; b < rings.length; b++) {
    const [x, z] = [x0 + points[at * 2]! / UNIT, z0 + points[at * 2 + 1]! / UNIT];
    if (gone.some(([px, pz]) => Math.hypot(px - x, pz - z) < 2))
      mark[b] = MODELLED.values().next().value!;
    for (let r = rings[b]!; r > 0; r--) at += sizes[ring++]!;
  }
  return tile;
}

/** A tile as the city wants it. */
const dressed = (tile: Tile, column: number, row: number, town?: Town): Tile =>
  town?.front ? FRONTS[town.front](tile, column, row) : tile;

const scope = self as unknown as {
  addEventListener(kind: "message", listen: (event: MessageEvent<Order | TallOrder>) => void): void;
  postMessage(message: Delivery | Skyline, transfer: Transferable[]): void;
};
const deliverTall = async ({ tall, gone, town }: TallOrder): Promise<void> => {
  const skyline: Skyline["skyline"] = [];
  try {
    for (const [id, tile] of unpackTall(await unpack(await fetch(tall)))) {
      const [column, row] = [id % COLUMNS, Math.floor(id / COLUMNS)];
      const block = buildBlock(
        dressed(clear(readTile(tile), column, row, gone), column, row, town),
        column,
        row,
        3,
        town && MARKED,
      );
      if (block) skyline.push({ id, block });
    }
    scope.postMessage(
      { skyline },
      skyline.map(({ block }) => block.data.buffer),
    );
  } catch (error) {
    scope.postMessage({ skyline: [], error: String(error) }, []);
  }
};
/** The packs asked for last: a neighbour often comes from the same one. */
const packs = new Map<string, Promise<Uint8Array<ArrayBuffer>>>();
const packAt = (url: string): Promise<Uint8Array<ArrayBuffer>> => {
  const known = packs.get(url);
  if (known) return known;
  const coming = fetch(url).then(async (response) => {
    if (!response.ok) throw new Error(`${url}: ${response.status}`);
    return new Uint8Array(await response.arrayBuffer());
  });
  coming.catch(() => packs.delete(url));
  packs.set(url, coming);
  if (packs.size > 4) packs.delete(packs.keys().next().value!);
  return coming;
};
const deliver = async ({
  id,
  url,
  part,
  column,
  row,
  level,
  gone,
  bare = [],
  town,
  raw,
}: Order): Promise<void> => {
  try {
    const bytes = await unpack(
      part === undefined ? await fetch(url) : partOf(await packAt(url), part),
    );
    const own = dressed(clear(readTile(bytes), column, row, gone), column, row, town);
    const tile = strip(own, cornerOf(column, row), bare);
    const block = buildBlock(tile, column, row, level, town && MARKED);
    const ground = level < 3 ? buildGround(tile, column, row, level === 0, undefined, town) : null;
    const transfer: Transferable[] = block ? [block.data.buffer] : [];
    if (ground) {
      const { areas, roads, roadCells, fields, walls, wallCells, shores, decks, tops, roofs } =
        ground;
      for (const a of [
        areas,
        roads,
        roadCells,
        fields,
        walls,
        wallCells,
        shores,
        decks,
        tops,
        roofs,
      ])
        transfer.push(a.buffer);
    }
    if (raw) transfer.push(bytes.buffer);
    scope.postMessage({ id, block, ground, ...(raw && { raw: bytes }) }, transfer);
  } catch (error) {
    scope.postMessage({ id, block: null, ground: null, error: String(error) }, []);
  }
};
scope.addEventListener(
  "message",
  ({ data }) => void ("tall" in data ? deliverTall(data) : deliver(data)),
);
