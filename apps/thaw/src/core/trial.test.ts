import { expect, test } from "vite-plus/test";
import { cross } from "./bot";
import { ORDER } from "./halls";
import { play } from "./solve";
import { medalOf, medals, TRIALS, trialWorld } from "./trial";

test("the computer runs every hall in the time that its medals are measured by", () => {
  for (const id of ORDER) {
    let best = Infinity;
    const world = trialWorld(id);
    const goals = world.hall.things.flatMap((t, i) => (t.kind === "exit" || t.kind === "eskil" ? [i] : [])); // prettier-ignore
    for (const g of goals) {
      const found = cross(trialWorld(id), g);
      if (found && found.ticks < best) {
        best = found.ticks;
        const again = trialWorld(id);
        play(again, found.keys);
        expect(again.left, id).toBe(g);
      }
    }
    if (process.env["PARS"]) console.log(`  ${id}: [${TRIALS[id as "gate"][0]}, ${best}],`);
    else {
      expect(best, id).toBeLessThanOrEqual(TRIALS[id as "gate"][1]);
      expect(medalOf(id, best), id).toBe(0);
      const [a, b, c] = medals(id);
      expect(a < b && b < c).toBe(true);
    }
  }
}, 120_000);
