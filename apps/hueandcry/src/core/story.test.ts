/** The whole story by the computer player and the real rules, about two minutes: `STORY=1 npx vp test run src/core/story.test.ts`; `SEED=4`.
 * How hard each job is, tries in so many towns: `TABLE=12 npx vp test run src/core/story.test.ts`; some of them: `ONLY=mayor,piano`. */
import { expect, test } from "vite-plus/test";
import { Bot } from "./bot";
import { Run } from "./job";
import { JOBS, ringing } from "./story";
import { HZ } from "./tuning";
import { noInput, World } from "./world";

/** What goes on when nothing goes on. */
const report = (w: World, run: Run | null, bot: Bot): void => {
  const { me } = w;
  const g = run?.goal;
  console.log(
    run?.at.text.slice(0, 40) ?? "between jobs",
    `${bot.doing} at ${me.x.toFixed(1)}, ${me.z.toFixed(1)}`,
    me.car ? `car ${me.car.kind}, ${Math.hypot(me.vx, me.vz).toFixed(1)} m/s, wear ${me.car.wear.toFixed(2)}` : "on foot", // prettier-ignore
    g ? `goal ${g.how} ${g.x.toFixed(0)}, ${g.z.toFixed(0)}` : `phone ${w.rings()[0]?.phone}`,
    `heat ${w.heat.toFixed(0)} ${w.slip.text}`,
    `way ${bot.way?.points.slice(bot.way.i, bot.way.i + 2).map((q) => q.toFixed(0)).join() ?? "none"}`, // prettier-ignore
    JSON.stringify(run?.scripts.map((o) => [o.car.x | 0, o.car.z | 0, o.arrived, o.still])),
  );
};
const seeds = process.env.STORY ? [Number(process.env.SEED ?? 1)] : [];
test.runIf(seeds.length > 0)(
  "the computer player finishes the whole story",
  () => {
    for (const seed of seeds) {
      const w = new World(seed);
      w.open = true;
      let bot = new Bot();
      let run: Run | null = null;
      let fails = 0;
      let last = 0;
      let k = 0;
      while (!w.done.has("finale")) {
        if (++k - last > 60 * 60 * 25 - 3000 && k % 200 === 0) report(w, run, bot);
        if (k - last > 60 * 60 * 25) throw new Error(`stuck: ${run?.job.id ?? "between jobs"} with ${w.done.size} done, ${fails} fails, at ${w.me.x.toFixed(0)}, ${w.me.z.toFixed(0)}`); // prettier-ignore
        if (!run) {
          // To the telephone, as a person would, and pick it up.
          const job = w.rings()[0]!;
          const p = w.city.place(job.phone);
          const input = w.ringsHere() ? { ...noInput(), use: k % 20 < 3 } : bot.step(w, { how: "foot", x: p.doorX, z: p.doorZ, r: 1.6, car: null, colour: -1 }); // prettier-ignore
          const n = w.events.at(-1)?.n ?? 0;
          w.step(input);
          const call = w.events.find((e) => e.n > n && e.kind === "answer");
          if (!call) continue;
          run = new Run(
            w.rings().find((j) => j.id === call.text)!,
            w,
          );
          run.begin(w);
          bot = new Bot();
          continue;
        }
        w.step(bot.step(w));
        if (run.state === "on") continue;
        if (run.state === "done") {
          w.done.add(run.job.id);
          w.mercy = 0;
          w.run = null;
          run = null;
          last = k;
        } else {
          fails++;
          w.mercy = Math.min(5, w.mercy + 1);
          run = new Run(run.job, w);
          run.begin(w);
        }
        bot = new Bot();
      }
      console.log(`seed ${seed}: ${(k / HZ / 60).toFixed(0)} minutes of play, ${fails} times once more, ${JSON.stringify(w.stats)}`); // prettier-ignore
      expect(ringing(w.done)).toHaveLength(0);
      expect(w.money).toBeGreaterThan(500);
      expect(w.painted && w.colours).toBe(true);
    }
  },
  1_800_000,
);

/** Each job on its own, again and again until it works, as the page does it: softer after each time. */
const towns = Number(process.env.TABLE ?? 0);
const only = process.env.ONLY?.split(",");
test.runIf(towns > 0)(
  "how many tries each job takes",
  () => {
    const MOST = 12;
    for (const [i, job] of JOBS.entries()) {
      if (only && !only.includes(job.id)) continue;
      const tries: number[] = [];
      const why = new Map<string, number>();
      let time = 0;
      for (let town = 1; town <= towns; town++) {
        const w = new World(town * 13 + i);
        w.thumb = i >= JOBS.findIndex((j) => j.id === "tide");
        for (const j of JOBS.slice(0, i)) w.done.add(j.id);
        let n = 0;
        for (let over = false; !over && n < MOST; n++) {
          w.mercy = Math.min(5, n);
          const run = new Run(job, w);
          run.begin(w);
          const bot = new Bot();
          let k = 0;
          while (run.state === "on" && k++ < 60 * HZ * 15) w.step(bot.step(w));
          over = run.state === "done";
          time += over ? run.time / HZ : 0;
          if (over) continue;
          const r = `${run.i}: ${run.state === "on" ? `STUCK ${run.at.text} ${w.me.x.toFixed(0)},${w.me.z.toFixed(0)}` : run.reason}`; // prettier-ignore
          why.set(r, (why.get(r) ?? 0) + 1);
        }
        tries.push(n);
      }
      const first = tries.filter((n) => n === 1).length;
      const sorted = tries.toSorted((a, b) => a - b);
      console.log(`| ${job.title} | ${job.id} | ${first}/${towns} | ${tries.filter((n) => n <= 3).length}/${towns} | ${sorted.at(-1)} | ${Math.round(time / towns)} s |`, [...why].map(([r, n]) => `${n}x ${r}`).join("; ")); // prettier-ignore
    }
  },
  3_600_000,
);
