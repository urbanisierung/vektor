/** Whoever waits gets in, wherever in the ring one stops, and the computer player finds its way into every ring. */
import { expect, test } from "vite-plus/test";
import { Bot } from "./bot";
import { type Job, Run, where } from "./job";
import { PLACES } from "./map";
import { jobOf, JOBS } from "./story";
import { HZ, kindOf, paint } from "./tuning";
import { noInput, World } from "./world";

const WAITS = /^Fetch the|^Fetch Tea|Bruno waits/;
/** At the step at which somebody waits, in a car, with nothing parked in the way. */
const waiting = (job: Job, step: number): { w: World; run: Run } => {
  const w = new World(5);
  const run = new Run(job, w);
  run.begin(w);
  for (let i = 0; i <= step; i++) job.steps[i]!.on?.(run, w);
  run.i = step;
  const { car } = job.steps[step]!.goal(run, w)!;
  w.sit(car ?? w.addVehicle(kindOf("saloon"), paint("blue"), w.me.x + 4, w.me.z, 0));
  w.step(noInput());
  expect(run.goal?.how).toBe("stop");
  return { w, run };
};
const set = (w: World, x: number, z: number, yaw: number): void => {
  const v = w.me.car!;
  for (const o of w.vehicles) if (o !== v && !o.kept && Math.hypot(o.x - x, o.z - z) < 9) o.gone = true; // prettier-ignore
  Object.assign(v, { x, z, px: x, pz: z, yaw, pyaw: yaw, vx: 0, vz: 0, y: w.city.high(x, z) });
  Object.assign(w.me, { x, z, px: x, pz: z });
};
const spots = [[0, 0], [6.4, 0], [-6.4, 0], [0, 6.4], [0, -6.4]] as const; // prettier-ignore
test("who waits gets in from everywhere in the ring", () => {
  let n = 0;
  for (const job of JOBS) {
    const i = job.steps.findIndex((s) => WAITS.test(s.text));
    if (i < 0) continue;
    for (const [dx, dz] of spots) {
      const { w, run } = waiting(job, i);
      const { x, z } = run.goal!;
      if (!w.city.clear(x + dx - 2, z + dz, x + dx + 2, z + dz)) continue;
      set(w, x + dx, z + dz, 0);
      for (let k = 0; k < 9 * HZ && run.i === i; k++) w.step({ ...noInput(), hand: true });
      expect(run.i, `${job.id} from ${dx}, ${dz}`).toBe(i + 1);
      n++;
    }
  }
  expect(n).toBeGreaterThan(9);
}, 60_000);
test("the computer player gets on from where the finale once stood still", () => {
  const job = jobOf("finale")!;
  const i = job.steps.findIndex((s) => WAITS.test(s.text));
  const { w, run } = waiting(job, i);
  set(w, 19.43, 71.9, 1.2);
  const bot = new Bot();
  for (let k = 0; k < 40 * HZ && run.i === i; k++) w.step(bot.step(w));
  expect(run.i).toBe(i + 1);
});
test("it comes to a stop within every ring, also in one on the other side of the street", () => {
  const w = new World(5);
  w.pace = 0;
  w.thumb = true;
  const v = w.addVehicle(kindOf("bean"), paint("white"), 0, 0, 0);
  w.sit(v);
  const late: string[] = [];
  for (const p of PLACES.filter((q, i) => q.kind !== "phone" && i % 3 === 0)) {
    for (const end of [-1, 1]) {
      const { x, z } = where(w, p.id, false);
      const { edge } = w.city.streetAt(x, z);
      const e = w.city.edges[edge]!;
      set(w, x + e.dx * 16 * end + e.dz * 2.2 * end, z + e.dz * 16 * end - e.dx * 2.2 * end, Math.atan2(-e.dz * end, -e.dx * end)); // prettier-ignore
      w.heat = 0;
      v.wear = 0;
      const bot = new Bot();
      const goal = { how: "stop", x, z, r: 7, car: null, colour: -1 } as const;
      let k = 0;
      while (k++ < 60 * HZ && (Math.hypot(v.x - x, v.z - z) > 7 || Math.hypot(v.vx, v.vz) > 1)) w.step(bot.step(w, goal)); // prettier-ignore
      if (k >= 60 * HZ) late.push(`${p.id} ${end}`);
    }
  }
  expect(late).toEqual([]);
}, 60_000);
