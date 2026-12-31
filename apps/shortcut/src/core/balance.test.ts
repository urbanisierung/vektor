import { expect, test } from "vite-plus/test";
import { playOut } from "./bot";
import { LEVELS, nightOf } from "./levels";
import { World } from "./world";

const N = Number(process.env["BALANCE"] ?? 0);
test.runIf(N > 0)(
  "balance",
  () => {
    const rows: string[] = [];
    const pars: string[] = [];
    const sums = { hides: [0, 0, 0], shows: [0, 0, 0] };
    for (const l of LEVELS) {
      if (process.env["ONLY"] && !l.id.startsWith(process.env["ONLY"])) continue;
      const row = [l.id.padEnd(13)];
      for (const hides of [true, false]) {
        let [won, caught, secs, best] = [0, 0, 0, 1e9];
        for (let s = 0; s < N; s++) {
          const w = new World(nightOf(l, { seed: s * 131 + 7 }));
          playOut(w, { hides });
          caught += w.catches;
          if (w.phase === "won") {
            won++;
            secs += w.tick / 60;
            best = Math.min(best, w.tick / 60);
          } else if (N < 3) row.push(`${w.phase} ${Math.round(w.done * 100)}%`);
        }
        if (hides) pars.push(`"${l.id}": ${Math.round((secs / won) * 1.15)}`);
        const sum = sums[hides ? "hides" : "shows"];
        sum[0]! += won;
        sum[1]! += caught;
        sum[2]!++;
        row.push(`${hides ? "hides" : "shows"} won ${won}/${N} caught ${(caught / N).toFixed(1)} mean ${won ? (secs / won).toFixed(0) : "-"} s`); // prettier-ignore
      }
      rows.push(row.join("  "));
    }
    rows.push(JSON.stringify(sums));
    if (process.env["PARS"]) rows.push(`{ ${pars.join(", ")} }`);
    console.log(rows.join("\n"));
    expect(rows.length).toBeGreaterThan(0);
  },
  600_000,
);
