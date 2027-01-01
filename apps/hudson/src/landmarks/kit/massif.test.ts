import { expect, test } from "vite-plus/test";
import { MASSIFS as BERNESE } from "../jungfrau/peaks";
import { MASSIFS as VALAIS } from "../matterhorn/peaks";
import { heightOf, type Massif } from "./massif";

const all: [string, Massif][] = [...Object.entries(BERNESE), ...Object.entries(VALAIS)];

test.each(all)("%s: its foot goes into the map all around", (_, m) => {
  const last = m.ground[0]!.length - 1;
  const over = m.ground.map((row, i) =>
    Math.round(heightOf(m, i * 10, last * m.step)[0] - row[last]!),
  );
  expect(Math.max(...over), over.join(" ")).toBeLessThan(-20);
});
