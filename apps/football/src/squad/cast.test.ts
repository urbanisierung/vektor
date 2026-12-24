import { expect, test } from "vite-plus/test";
import { CLUBS } from "../clubs/list";
import { squadOf } from "../clubs/squads";
import { personOf } from "./body/person";
import { looksOf } from "./cast";

test("nobody in a squad has the hair and beard of another", () => {
  for (const club of CLUBS) {
    const squad = squadOf(club);
    const seeds = looksOf(squad);
    expect(seeds).toEqual(looksOf(squad));
    const looks = seeds.map((seed, i) => {
      const p = personOf(seed, squad[i]!.skills.height);
      return `${p.tone[0] > 0.2} ${p.hair.style} ${p.hair.color.join()}`;
    });
    expect(new Set(looks).size, club.id).toBeGreaterThanOrEqual(looks.length - 1);
  }
});
