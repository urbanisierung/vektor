import { test } from "vite-plus/test";
import { World } from "./src/core/world";
import { Bot } from "./src/core/bot";
import { Run } from "./src/core/job";
import { JOBS } from "./src/core/story";
test("z", () => {
  for (const job of JOBS) {
    let out = "";
    let won = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const w = new World(seed);
      w.thumb = true;
      const r = new Run(job, w);
      r.begin(w);
      const b = new Bot();
      let i = 0;
      for (; i < 60 * 60 * 12 && r.state === "on"; i++) w.step(b.step(w));
      if (r.state === "done") won++;
      else out += ` | ${r.at?.text?.slice(0, 30)} ${(i / 60) | 0}s ${r.reason?.slice(0, 50)}`;
    }
    console.log("AT", job.id, `${won}/8`, out);
  }
}, 580000);
