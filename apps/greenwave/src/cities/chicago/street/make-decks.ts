/**
 * Tells the houses' and roads' side (`packages/newyork/src/fronts/chicago.ts`) where the course runs on raised roads: after a change to the
 * course `node src/cities/chicago/street/make-decks.ts` in apps/greenwave.
 */
import { readFile, writeFile } from "node:fs/promises";
import type { Packed } from "../../../course/course.ts";

const { points } = JSON.parse(
  await readFile(new URL("../../../../data/chicago.json", import.meta.url), "utf8"),
) as Packed;
/** Points before and after a deck that belong to it. */
const MORE = 14;
const runs: number[][] = [];
let last = -9;
points.forEach(([x, y, z, half], i) => {
  if (!points.slice(Math.max(0, i - MORE), i + MORE + 1).some((p) => p[7])) return;
  if (i !== last + 1) runs.push([]);
  last = i;
  const run = runs.at(-1)!;
  if (i % 2 === 0)
    run.push(
      Math.round(x! / 100),
      Math.round(z! / 100),
      Math.round(y! / 10),
      Math.round(half! / 10),
    );
});
await writeFile(
  new URL("../../../../../../packages/newyork/src/fronts/chicago-decks.ts", import.meta.url),
  `/** Written by apps/greenwave/src/cities/chicago/street/make-decks.ts: where the course runs on raised roads, a point every 8 m. x and z in metres, height and room to a side in decimetres. */
export const DECKS: readonly (readonly number[])[] = [
${runs.map((r) => `  // prettier-ignore\n  [${r.join(", ")}],\n`).join("")}];
`,
);
