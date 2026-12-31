/** The proof that every duel is hard and fair. `BALANCE=20 npx vp test run --silent=false src/core/balance.test.ts` prints more. */
import { expect, test } from "vite-plus/test";
import { Pilot, type Skill, SKILLS } from "./bot";
import { ARENAS, POSTS } from "./map";
import { freshProgress, type Progress } from "./progress";
import { BOSSES } from "./tuning";
import { World } from "./world";

const many = Number(process.env["BALANCE"] ?? 0);

/** What somebody has who comes there the usual way. */
export function usual(boss: string): Progress {
  const p = freshProgress();
  const [body, arm, lungs, ear, phials, recast] = { osmund: [2, 2, 1, 0, 1, 0], merrow: [4, 4, 2, 1, 2, 0], prime: [5, 5, 3, 1, 3, 0], cantor: [7, 6, 3, 2, 4, 1], ashlar: [9, 8, 4, 3, 4, 2] }[boss]!; // prettier-ignore
  Object.assign(p.stats, { body, arm, lungs, ear });
  p.phials = phials!;
  p.heads.maul = recast!;
  return p;
}
export function duel(
  boss: string,
  skill: Skill,
  seed: number,
  p = usual(boss),
): { won: boolean; seconds: number; life: number; left: number } {
  const arena = ARENAS.find((a) => a.boss === boss)!;
  const world = new World({
    mode: "rush",
    seed,
    progress: p,
    rounds: [{ arena, title: "", posts: POSTS.filter((q) => q.boss === boss) }],
  });
  world.draughts = 3 + p.phials;
  world.notes = 0;
  const pilot = new Pilot(world, skill, seed * 7 + 1);
  for (let i = 0; i < 60 * 420 && !world.over; i++) {
    pilot.think({ x: arena.x, z: arena.z });
    world.step();
    world.eventCount = 0;
  }
  return {
    won: world.won,
    seconds: Math.round(world.clock / 60),
    life: Math.round(world.life),
    left: Math.round(world.foes.reduce((s, f) => s + f.life / f.most, 0) * 100),
  };
}
const mean = (of: number[]): number =>
  Math.round(of.reduce((a, b) => a + b, 0) / Math.max(1, of.length));
test.skipIf(!many)("balance", { timeout: 600_000 }, () => {
  for (const boss of BOSSES)
    for (const [name, skill] of Object.entries(SKILLS)) {
      const all = Array.from({ length: many }, (_, i) => duel(boss, skill, i + 1));
      const won = all.filter((r) => r.won);
      console.log(
        boss.padEnd(8),
        name.padEnd(7),
        `won ${won.length}/${many}`,
        `in ${mean(won.map((r) => r.seconds))} s`,
        `lost with ${mean(all.filter((r) => !r.won).map((r) => r.left))} % left after ${mean(all.filter((r) => !r.won).map((r) => r.seconds))} s`,
      );
    }
});
test(
  "every great bell can be stilled by who listens, and by nobody else",
  { timeout: 60_000 },
  () => {
    for (const boss of BOSSES) {
      const good = [1, 2, 3, 4].filter((s) => duel(boss, SKILLS.good, s).won).length;
      const clumsy = [1, 2, 3, 4].filter((s) => duel(boss, SKILLS.clumsy, s).won).length;
      expect(good, boss).toBeGreaterThanOrEqual(3);
      expect(clumsy, boss).toBeLessThanOrEqual(1);
    }
  },
);
