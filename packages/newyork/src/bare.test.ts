import { expect, it } from "vite-plus/test";
import { strip } from "./bare";
import type { Tile } from "./tile";

it("leaves out what runs along on a bridge, not what crosses or lies on the ground", () => {
  const way = (x0: number, z0: number, x1: number, z1: number) => [x0 * 8, z0 * 8, x1 * 8, z1 * 8];
  const roads = {
    sizes: Uint16Array.of(2, 2, 2, 2),
    points: Int16Array.from([
      ...way(5, 0, 5, 40),
      ...way(5, 0, 5, 40),
      ...way(-30, 20, 30, 20),
      ...way(12, 0, 12, 40),
    ]),
    height: Int16Array.of(200, 210, 0, 0, 200, 200, 200, 200),
    bridge: new Uint8Array(4),
  };
  const middle = Array.from({ length: 11 }, (_, i) => [100, 100 + i * 4] as const);
  strip({ roads } as unknown as Tile, [100, 100], middle);
  expect([...roads.bridge].map(Boolean)).toEqual([true, false, false, false]);
});
