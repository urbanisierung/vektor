import { expect, it } from "vite-plus/test";
import { createSea } from "./sea";
import { SITES } from "./sites";

it("a rising island leaves the shores of its neighbours alone", () => {
  const sea = createSea();
  const all = SITES.map((_, site) => sea.land(site));
  const shores = (): string[] =>
    [sea.home, ...all.slice(0, risen)].flatMap((land) => {
      const lost: string[] = [];
      for (let dx = -160; dx <= 160; dx += 4)
        for (let dz = -160; dz <= 160; dz += 4) {
          const [x, z] = [land.x + dx, land.z + dz];
          const y = land.height(x, z);
          if (y > -4 && Math.abs(sea.height(x, z) - y) > 1.5) lost.push(`${x},${z}`);
        }
      return lost;
    });
  let risen = 0;
  expect(shores()).toEqual([]);
  for (const site of SITES.keys()) {
    sea.raise(site, 0);
    sea.raise(site, 0.5);
    sea.raise(site, 1);
    risen = site + 1;
  }
  expect(shores()).toEqual([]);
  // One goes down again.
  sea.raise(5, 0);
  expect(sea.height(SITES[5]!.x, SITES[5]!.z)).toBeLessThan(-6);
  // Seconds of computing, and more where a dozen packages are tested at once.
}, 30_000);
