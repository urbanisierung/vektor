/** The models of every place but New York, whose are in models.test.ts. */
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vite-plus/test";
import { NEW_YORK } from "../places/new-york";
import { PLACES } from "../places";
import { inset } from "./karlsruhe/parts";
import { Kit } from "./kit/model";
import { solidsOf } from "./kit/solids";
import { STUFFS } from "./kit/stuffs";
import { landmarksOf } from "./sets";

const cities = new URL("../../../../packages/cities/", import.meta.url);

describe.each(PLACES.filter((p) => p !== NEW_YORK).map((p) => [p.id, p] as const))(
  "%s",
  (id, place) => {
    const { models } = landmarksOf(place);
    describe.each(models.map((m) => [m.id, m] as const))("%s", (_, model) => {
      const kit = new Kit();
      model.build(kit);

      it("is one of the sights and keeps the budget", () => {
        expect(place.sights.some((s) => s.id === model.id)).toBe(!model.scenery);
        const [near, far] = [kit.triangles("near"), kit.triangles("far")];
        expect(near).toBeLessThan(60_000);
        expect(far).toBeLessThan(5_000);
        expect(far).toBeGreaterThan(0);
      });
      it("has sound meshes", () => {
        for (const { stuff, vertices } of kit.pieces()) {
          expect(vertices.every(Number.isFinite), stuff).toBe(true);
          // That layer is loaded only where there are mountains.
          if (!place.peaks)
            expect((STUFFS[stuff] as { surface?: string }).surface, stuff).not.toBe("lm-dolomite");
          for (let i = 0; i < vertices.length; i += 8) {
            const long = Math.hypot(vertices[i + 3]!, vertices[i + 4]!, vertices[i + 5]!);
            if (Math.abs(long - 1) > 0.01) throw new Error(`${stuff}: normal of ${long}`);
          }
        }
      });
    });
    it("draws every building that the map leaves out", () => {
      const table = JSON.parse(readFileSync(new URL(`places/${id}.json`, cities), "utf8")) as {
        landmarks: { id: number }[];
      };
      const drawn = models.flatMap((m) => m.marks ?? []).toSorted((a, b) => a - b);
      expect(drawn).toEqual(table.landmarks.map((l) => l.id).toSorted((a, b) => a - b));
    });
    it("landmarks.bin is of today: node src/landmarks/solids.mjs", () => {
      const file = readFileSync(new URL(`data/${id}/landmarks.bin`, cities));
      expect(Buffer.compare(gunzipSync(file), solidsOf(models))).toBe(0);
    });
  },
);
/** Whether two outlines are the same. */
const near = (a: readonly (readonly number[])[], b: readonly (readonly number[])[]) =>
  a.forEach((p, i) => p.forEach((v, k) => expect(v).toBeCloseTo(b[i]![k]!, 6)));

it("moves an outline inwards, whichever way round it is", () => {
  const square = [
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10],
  ] as const;
  const small = [
    [2, 2],
    [8, 2],
    [8, 8],
    [2, 8],
  ];
  near(inset(square, 2), small);
  near(inset(square.toReversed(), 2), small.toReversed());
});
