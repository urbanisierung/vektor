import { test } from "vite-plus/test";
import { World, noInput } from "./src/core/world"; import { Bot } from "./src/core/bot"; import { Run } from "./src/core/job"; import { JOBS } from "./src/core/story";
test("z", () => { for (let seed = 11; seed < 23; seed++) { const w = new World(seed); w.open = true; w.thumb = true; for (const j of JOBS.slice(0, 19)) w.done.add(j.id);
 const b0 = new Bot(); let b = b0; let run: Run | null = null; let last = 0; let fails = 0; let k = 0;
 for (; k < 60 * 60 * 90 && !w.done.has("finale"); k++) { if (k - last > 60 * 60 * 20) { console.log("AT", seed, "STUCK", run?.job.id, run?.at?.text, run?.goal?.how, "goal", run?.goal?.x, run?.goal?.z, "me", w.me.x, w.me.z, w.me.car?.kind, "aboard", w.aboard(), w.rings().map((j) => j.phone).join()); break; }
  if (!run) { const j = w.rings()[0]!; const p = w.city.place(j.phone); const n = w.events.at(-1)?.n ?? 0; w.step(w.ringsHere() ? { ...noInput(), use: k % 20 < 3 } : b.step(w, { how: "foot", x: p.doorX, z: p.doorZ, r: 1.6, car: null, colour: -1 })); const c = w.events.find((e) => e.n > n && e.kind === "answer"); if (c) { run = new Run(w.rings().find((q) => q.id === c.text)!, w); run.begin(w); b = new Bot(); } continue; }
  w.step(b.step(w)); if (run.state === "on") continue; if (run.state === "done") { w.done.add(run.job.id); w.mercy = 0; w.run = null; run = null; last = k; } else { fails++; w.mercy = Math.min(5, w.mercy + 1); run = new Run(run.job, w); run.begin(w); } b = new Bot(); }
 console.log("AT", seed, w.done.size, fails, (k / 3600) | 0, "min"); } }, 580000);
