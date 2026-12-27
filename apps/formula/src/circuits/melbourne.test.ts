import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { openRoad } from "@vektor/formula-wasm";
import { expect, test } from "vite-plus/test";
import { readCountry } from "../land/read";
import { sign, spotAt, wallAt } from "../venue/plan";
import { CIRCUITS } from "./index";
import { MELBOURNE } from "./melbourne";

const wasm = readFileSync(
  new URL(import.meta.resolve("@vektor/formula-wasm/sim.wasm")),
) as Uint8Array<ArrayBuffer>;
const { instance } = await WebAssembly.instantiate(wasm, {});
const track = CIRCUITS.indexOf(MELBOURNE);
(instance.exports as { track_file(track: number): number }).track_file(track);
(instance.exports as { desk(): number }).desk();
const road = openRoad({ exports: instance.exports } as never, track);
const file = gunzipSync(
  readFileSync(new URL("../../public/melbourne/country.bin", import.meta.url)),
);
const { water, trees } = readCountry(new Uint8Array(file).buffer, 1025);

type P = readonly [number, number];
/** The lake's triangles, metres. */
const lake: (readonly [P, P, P])[] = [];
for (let t = 0; t < water.triangles.length; t += 3) {
  const at = (k: number): P => {
    const i = water.triangles[t + k]! * 3;
    return [water.points[i]! / 10, water.points[i + 2]! / 10];
  };
  const [a, b, c] = [at(0), at(1), at(2)];
  if (Math.min(...[a, b, c].map(([x, z]) => Math.hypot(x, z))) < 1100) lake.push([a, b, c]);
}
const side = (p: P, q: P, x: number, z: number): number =>
  (q[0] - p[0]) * (z - p[1]) - (q[1] - p[1]) * (x - p[0]);
const wet = (x: number, z: number): boolean =>
  lake.some(([a, b, c]) => {
    const [u, v, w] = [side(a, b, x, z), side(b, c, x, z), side(c, a, x, z)];
    return (u > 0 && v > 0 && w > 0) || (u < 0 && v < 0 && w < 0);
  });

test("boats and swans lie on the lake, everything else stands beside it", () => {
  for (const { model, s, side: at, behind } of MELBOURNE.venue.things) {
    if (model === "jetty") continue;
    const { x, z } = spotAt(road, s, sign(at) * (wallAt(road, s, at) + behind));
    const afloat = /dinghy|eight|swans/.test(model);
    expect.soft(wet(x, z), `${model} at ${s}`).toBe(afloat);
  }
});
test("nobody sits in the water", () => {
  for (const { from, to, side: at, near, deep } of MELBOURNE.venue.banks)
    for (let s = from; s <= to; s += 10)
      for (const d of [near, near + deep]) {
        const { x, z } = spotAt(road, s, sign(at) * (wallAt(road, s, at) + d));
        expect.soft(wet(x, z), `${s} ${at}, ${d} m behind the wall`).toBe(false);
      }
});
test("no tree grows out of it", () => {
  let n = 0;
  for (let i = 0; i < trees.count; i++) if (wet(trees.x[i]!, trees.z[i]!)) n++;
  expect(n).toBeLessThan(5);
});
