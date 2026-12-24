import { expect, it } from "vite-plus/test";
import { coverBeach, withBeach } from "./beach";
import { Area, COVER_SIDE, TILE, type Tile } from "./tile";

const none = { areas: { rings: [], sizes: [], points: [], kind: [] } } as unknown as Tile;

const at = (x: number, z: number) =>
  Math.round((z + 20480) / 20) * COVER_SIDE + Math.round((x + 20480) / 20);

it("lays sand only into the tiles by the sea, cut at their borders", () => {
  expect(withBeach(none, 20, 20)).toBe(none);
  const { areas } = withBeach(none, 20, Math.floor((17500 + 20480) / TILE));
  expect([...areas.kind]).toEqual([Area.sand]);
  expect(areas.points.length).toBe(areas.sizes[0]! * 2);
  for (const v of areas.points) expect(v >= 0 && v <= TILE * 8).toBe(true);
});

it("leaves the water of the coarse map", () => {
  const cover = new Uint8Array(COVER_SIDE ** 2);
  cover[at(0, 17400)] = Area.water;
  coverBeach(cover);
  expect([cover[at(0, 17400)], cover[at(100, 17400)], cover[at(100, 17000)]]).toEqual([
    Area.water,
    Area.sand,
    0,
  ]);
});
