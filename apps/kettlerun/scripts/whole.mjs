/** Finds the keys for a level in the rules alone, then presses them in the page: a fifth of a second at a time, the world waits in between. */
import { createServer } from "vite-plus";

/** Ticks that a move is held. */
const HOLD = 12;

export async function findWays(sugar, only) {
  const server = await createServer({
    server: { middlewareMode: true, ws: false, hmr: false },
    appType: "custom",
    logLevel: "error",
    configFile: false,
  });
  const { LEVELS } = await server.ssrLoadModule("/src/core/levels/index.ts");
  const { solve } = await server.ssrLoadModule("/src/core/solve.ts");
  const ways = LEVELS.filter((level) => !only || only === level.id).map((level) => {
    const way = sugar
      ? [...level.route, ...level.sugar].toSorted((a, b) => a[0] - b[0])
      : level.route;
    const found = solve(level, way, { hold: HOLD });
    if (!("moves" in found)) throw new Error(`${level.id}: ${JSON.stringify(found)}`);
    return { id: level.id, name: level.name, moves: found.moves, state: Array.from(found.state) };
  });
  await server.close();
  return ways;
}

/** The world makes a step only while `window.steps` is above zero. */
export const holdWorld = (page) =>
  page.evaluate(() => {
    const { game } = window.tour;
    const step = game.step.bind(game);
    window.steps = 0;
    game.step = (...args) => {
      if (window.steps <= 0) return;
      window.steps--;
      step(...args);
    };
  });

/** `press(move)` moves the hands. Resolves with the world's state after the last move. */
export async function playWay(page, { moves }, press, at = {}) {
  for (const [i, move] of [...moves].entries()) {
    await press(Number(move));
    await page.evaluate(
      (n) =>
        new Promise((done) => {
          // One frame passes before the world goes on, so that the hands are read.
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              window.steps = n;
              const wait = () => (window.steps > 0 ? requestAnimationFrame(wait) : done());
              wait();
            }),
          );
        }),
      HOLD,
    );
    await at[i]?.();
  }
  return page.evaluate(() => Array.from(window.tour.game.world.state));
}
/**
 * Same place, water, sugar and time as in the rules alone. Not to the last bit: the browser may round a sine differently from Node.
 */
export const same = (a, b) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-9);
