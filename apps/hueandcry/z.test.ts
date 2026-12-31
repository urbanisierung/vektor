import { test } from "vite-plus/test";
import { World } from "./src/core/world"; import { Bot } from "./src/core/bot"; import { Run } from "./src/core/job"; import { JOBS, jobOf } from "./src/core/story";
test("z", () => { for (const id of ["bus", "mayor", "piano", "opening", "dog", "parade"]) { if (!jobOf(id)) continue; let out = ""; for (let seed = 1; seed <= 10; seed++) { const w = new World(seed); const r = new Run(jobOf(id)!, w); r.begin(w); const b = new Bot(); let i = 0;
 for (; i < 60 * 60 * 12 && r.state === "on"; i++) w.step(b.step(w)); out += ` ${r.state}@${r.step ?? ""}:${(i / 60) | 0}s"${r.state === "lost" ? (r as never as { why: string }).why : ""}"`; } console.log("AT", id, out); } void JOBS; }, 300000);
