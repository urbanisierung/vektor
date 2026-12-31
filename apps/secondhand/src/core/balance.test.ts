/** `BALANCE=40 [KEEPER=ines HOUR=4] npx vp test run --silent=false src/core/balance.test.ts` says how far the bot gets. */
import { expect, test } from "vite-plus/test";
import { autoplay } from "./bot";
import { Chance } from "./chance";
import { HOURS, KEEPERS, type KeeperName, WEAPONS } from "./tuning";
import { World } from "./world";

const nights = Number(process.env["BALANCE"] ?? 0);
/** Nobody walks: such nights should be lost. */
const idle = Boolean(process.env["IDLE"]);
const only = process.env["KEEPER"] as KeeperName | undefined;

function run(seed: number, hour: number, keeper: KeeperName): World {
  const world = new World({ seed, hour, keeper, weapons: WEAPONS });
  const chance = new Chance(seed + 5);
  for (let i = 0; i < 40_000 && world.phase !== "won" && world.phase !== "lost"; i++)
    autoplay(world, () => chance.next(), idle);
  return world;
}
test.skipIf(!nights)("balance", { timeout: 600_000 }, () => {
  const all: (readonly [number, KeeperName])[] = only
    ? [[Number(process.env["HOUR"] ?? 1), only]]
    : [
        ...[1, 4, 7, HOURS].map((h) => [h, "ines"] as const),
        ...(Object.keys(KEEPERS) as KeeperName[]).slice(1).map((k) => [1, k] as const),
      ];
  for (const [hour, keeper] of all) {
    let [won, loops, springs, score] = [0, 0, 0, 0];
    const at = Array.from({ length: 9 }, () => 0);
    const done = new Map<string, [number, number]>();
    for (let i = 0; i < nights; i++) {
      const w = run(1000 + i * 17, hour, keeper);
      if (w.phase === "won") won++;
      else at[w.loop]!++;
      loops += w.loop;
      springs += w.springs;
      score += w.score;
      for (const s of w.selves) {
        const d = done.get(s.weapon) ?? [0, 0];
        done.set(s.weapon, [d[0] + s.done, d[1] + 1]);
      }
    }
    const mean = [loops, springs, score].map((n) => Math.round((n / nights) * 10) / 10);
    console.log(`${keeper} ${hour}: won ${won}/${nights}, loops springs score ${mean.join(" ")}, lost at ${at.join(",")}`); // prettier-ignore
    if (hour === 1 && keeper === "ines")
      console.log([...done].map(([w, [d, n]]) => `${w} ${Math.round(d / n)}`).join(", "));
  }
  expect(true).toBe(true);
});
