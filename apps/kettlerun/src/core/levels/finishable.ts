/** For the tests: every level can be finished, dry and with slow hands. */
import { expect, test } from "vite-plus/test";
import { solve } from "../solve";
import { S, World } from "../world";
import { LEVELS } from ".";

/** Tests in files of their own run side by side. */
export const finishable = (from: number, to: number): void => {
  for (const level of LEVELS.slice(from, to)) {
    test(
      `${level.id}: slow hands finish it with no more water than dew`,
      { timeout: 90_000 },
      () => {
        const dry = { ...level, drops: [], pots: level.pots.map((p) => ({ ...p, drops: 0 })) };
        expect(solve(dry, level.route, { hold: 12 })).toHaveProperty("moves");
      },
    );
    test(`${level.id}: all sugar can be had`, { timeout: 90_000 }, () => {
      const way = [...level.route, ...level.sugar].toSorted((a, b) => a[0] - b[0]);
      expect(solve(level, way, { hold: 12 })).toHaveProperty("moves");
    });
    test(`${level.id}: candles stand on something, and one can stand there`, () => {
      for (const [x, y] of level.candles) {
        const w = new World({ ...level, start: [x, y + 0.1], foes: [], candles: [] });
        for (let i = 0; i < 20; i++) w.step();
        expect(w.state[S.x]).toBe(x);
        expect(w.state[S.y]).toBeCloseTo(y, 9);
      }
    });
  }
};
