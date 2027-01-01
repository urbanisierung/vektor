import { expect, test } from "vite-plus/test";
import { MASSIFS as BERNESE } from "../jungfrau/peaks";
import { MASSIFS as VALAIS } from "../matterhorn/peaks";
import { heightOf, type Massif, massif, walls } from "./massif";
import { Kit } from "./model";

const all: [string, Massif][] = [...Object.entries(BERNESE), ...Object.entries(VALAIS)];

test.each(all)("%s: its foot goes into the map all around", (_, m) => {
  const last = m.ground[0]!.length - 1;
  const over = m.ground.map((row, i) =>
    Math.round(heightOf(m, i * 10, last * m.step)[0] - row[last]!),
  );
  expect(Math.max(...over), over.join(" ")).toBeLessThan(-20);
});

test.each(all)("%s: snow is no stuff of its own, its edge is left to the pixels", (_, m) => {
  const kit = new Kit();
  massif(kit, [m.x, 3000, m.z], m);
  const pieces = kit.pieces();
  expect(new Set(pieces.map(({ stuff }) => stuff))).toEqual(new Set([m.rock]));
  const near = pieces.find(({ level }) => level === "near")!.vertices;
  const lies = Array.from({ length: near.length / 8 }, (__, i) => near[i * 8 + 7]!);
  expect(lies.some((t) => t > 0.3) && lies.some((t) => t < -0.3)).toBe(true);
  expect(lies.every((t) => Math.abs(t) < 3)).toBe(true);
});

test("walls reach once around, from ridge to ridge", () => {
  for (const [, m] of all) {
    const around = walls(m.ridges, 220);
    around.forEach(([, to], i) => expect(around[i + 1]?.[0] ?? around[0]![0] + 220).toBe(to));
    expect(Math.max(...around.map(([a, b]) => b - a))).toBeLessThanOrEqual(56);
  }
});
