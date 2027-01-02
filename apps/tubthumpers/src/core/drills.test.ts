import { expect, test } from "vite-plus/test";
import { Drill, DRILLS, medalOf } from "./drills";
import { Pilot } from "./pilot";
import { HZ } from "./tuning";

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process!.env;
/** One time through, by somebody who can do it. */
function run(drill: Drill): Drill {
  const pilot = new Pilot(drill);
  for (let i = 0; i < 180 * HZ && !drill.over; i++) {
    pilot.think(drill.world);
    drill.world.step();
    drill.step();
    if (env["TRACE"] === drill.kind.id && i % 20 === 0) {
      const b = drill.world.boats[0]!;
      const m = drill.marks.find((o) => o.state === 1);
      console.log(i, drill.done, [b.x, b.y, b.z, b.speed, b.wall].map((v) => v.toFixed(1)).join(" "), b.held, "swell", drill.world.water.at(b.x, b.z).toFixed(2), "ball", drill.world.balls[0]!.y.toFixed(1), drill.world.balls[0]!.x.toFixed(1), m ? [m.x, m.y, m.z].map((v) => v.toFixed(1)).join(" ") : ""); // prettier-ignore
    }
    drill.world.eventCount = 0;
  }
  return drill;
}
for (const kind of DRILLS)
  test(`${kind.name}: a medal can be won`, () => {
    const { result } = run(new Drill(kind));
    if (env["TRACE"]) console.log(kind.id, result, medalOf(kind, result));
    expect(medalOf(kind, result)).toBeGreaterThanOrEqual(1);
  }, 60_000);
