import { writeFileSync } from "node:fs";
import { test } from "vite-plus/test";
import { Bot } from "./src/core/bot";
import { Run } from "./src/core/job";
import { JOBS } from "./src/core/story";
import { World } from "./src/core/world";
test.runIf(process.env.SEED)(
  "y",
  () => {
    const only = process.env.ONLY?.split(",");
    const w = new World(Number(process.env.SEED ?? 1));
    w.money = 200;
    let out = "";
    for (const job of JOBS) {
      if (only && !only.includes(job.id)) continue;
      if (process.env.FROM && JOBS.indexOf(job) < JOBS.findIndex((j) => j.id === process.env.FROM))
        continue;
      let tries = 0;
      const t0 = performance.now();
      let ticks = 0;
      const why: string[] = [];
      if (JOBS.indexOf(job) > 14) w.thumb = true;
      for (; tries < Number(process.env.TRIES ?? 4); tries++) {
        const run = new Run(job, w);
        w.mercy = tries;
        run.begin(w);
        const bot = new Bot();
        let k = 0;
        while (run.state === "on" && k++ < 60 * 600) {
          w.step(bot.step(w));
          ticks++;
          if (process.env.TRACE && k % Number(process.env.TRACE) === 0) {
            const { me } = w;
            out += `  ${(k / 60).toFixed(0)}s [${run.i}] ${run.at.text.slice(0, 34)} | ${bot.doing} (${me.x.toFixed(0)},${me.z.toFixed(0)}) ${me.car ? `${me.car.id} v${Math.hypot(me.vx, me.vz).toFixed(0)} w${me.car.wear.toFixed(2)}` : "foot"} goal ${run.goal ? `${run.goal.x.toFixed(0)},${run.goal.z.toFixed(0)}` : "-"} aim ${bot.way ? bot.way.points.slice(bot.way.i, bot.way.i + 3).map((q: number) => q.toFixed(0)) : ""} g${me.car?.gas.toFixed(1)} t${me.car?.turn.toFixed(1)} y${me.yaw.toFixed(1)} heat ${w.heat.toFixed(0)} st${w.stage} ${w.chased ? "CHASED" : ""} ${w.slip.text} m${run.meterValue.toFixed(2)}\n`;
          }
        }
        if (run.state === "done") {
          out += `${job.id}: done in ${(run.time / 60).toFixed(0)}s strokes ${run.strokes.map(Number).join("")} st ${run.statements} after ${tries} fails ${why.join(" / ")}\n`;
          break;
        }
        why.push(`[${run.i}] ${run.reason || "ENDLESS"}`);
      }
      if (tries === Number(process.env.TRIES ?? 4)) out += `${job.id}: NEVER ${why.join(" / ")}\n`;
      if (!process.env.TRACE)
        writeFileSync(
          "/tmp/claude-0/s/491181853661/scratchpad/hueandcry/bot" +
            (process.env.SEED ?? "") +
            ".txt",
          out,
        );
      out += `   ${(((performance.now() - t0) / ticks) * 1000).toFixed(0)} us a tick; ${JSON.stringify(w.stats)}\n`;
    }
    writeFileSync(
      "/tmp/claude-0/s/491181853661/scratchpad/hueandcry/bot" + (process.env.SEED ?? "") + ".txt",
      out,
    );
  },
  600_000,
);
