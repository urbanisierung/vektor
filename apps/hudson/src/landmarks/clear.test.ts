/** The map's own houses: none stands inside a model. Low ones may, they are not seen there. */
import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { COLUMNS, cornerOf, readTile, UNIT } from "@vektor/newyork/tile";
import { expect, it } from "vite-plus/test";
import { NEW_YORK } from "../places/new-york";
import { PLACES } from "../places";

const cities = new URL("../../../../packages/cities/data/", import.meta.url);

/** Upright boxes that reach far up: x, z, half width, half depth, sine and cosine of their turn, top. */
function uprights(id: string) {
  const bytes = new Uint8Array(gunzipSync(readFileSync(new URL(`${id}/landmarks.bin`, cities))));
  const all = new DataView(bytes.buffer);
  return Array.from({ length: all.getUint32(4, true) }, (_, i) => {
    const n = Array.from({ length: 10 }, (__, k) => all.getFloat32(8 + i * 44 + k * 4, true));
    const [x, y, z, a, b, c, qx, qy, qz, qw] = n as [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    return {
      x,
      z,
      a,
      c,
      top: y + b,
      upright: Math.abs(qx) + Math.abs(qz) < 1e-4,
      sin: 2 * qy * qw,
      cos: 1 - 2 * qy * qy,
    };
  }).filter((s) => s.upright);
}

it.each(PLACES.filter((p) => p !== NEW_YORK).map((p) => p.id))("%s", { timeout: 120_000 }, (id) => {
  const solids = uprights(id);
  const inside: string[] = [];
  for (let row = 0; row < COLUMNS; row++)
    for (let column = 0; column < COLUMNS; column++) {
      const [x0, z0] = cornerOf(column, row);
      const here = solids.filter(
        (s) => Math.abs(s.x - x0 - 512) < 700 && Math.abs(s.z - z0 - 512) < 700,
      );
      const url = new URL(`${id}/tiles/${column}_${row}.bin`, cities);
      if (here.length === 0 || !existsSync(url)) continue;
      const { buildings: b } = readTile(new Uint8Array(gunzipSync(readFileSync(url))));
      let [ring, point] = [0, 0];
      for (let i = 0; i < b.rings.length; i++) {
        const size = b.sizes[ring]!;
        let [x, z] = [0, 0];
        for (let k = 0; k < size; k++) {
          x += b.points[(point + k) * 2]! / UNIT / size;
          z += b.points[(point + k) * 2 + 1]! / UNIT / size;
        }
        for (let r = 0; r < b.rings[i]!; r++) point += b.sizes[ring++]!;
        const high = b.top[i]! / 10;
        if (b.mark[i] || high < 15) continue;
        [x, z] = [x + x0, z + z0];
        const hit = here.some((s) => {
          const [dx, dz] = [x - s.x, z - s.z];
          return Math.abs(dx * s.cos - dz * s.sin) < s.a && Math.abs(dx * s.sin + dz * s.cos) < s.c;
        });
        if (hit) inside.push(`${high} m at ${Math.round(x)}, ${Math.round(z)}`);
      }
    }
  expect(inside).toEqual([]);
});
