/** Plays by itself: for the balance and the tests. Stands between the flame and the newest gate and keeps out of the way. */
import { hourX, hourY } from "./chance";
import { FOES, GEAR_NAMES, KINDS } from "./tuning";
import type { World } from "./world";

export function think(world: World): void {
  const { input, living, loop, parties } = world;
  if (!living) return;
  const { hour } = parties[Math.min(loop, parties.length - 1)]!;
  const post = 4.4;
  let [x, y] = [hourX(hour) * post - living.x, hourY(hour) * post - living.y];
  const far = Math.sqrt(x * x + y * y) || 1;
  const pull = far > 0.4 ? 1 : 0;
  [x, y] = [(x / far) * pull, (y / far) * pull];
  let danger = 0;
  for (let i = 0; i < world.foes; i++) {
    const [dx, dy] = [living.x - world.fx[i]!, living.y - world.fy[i]!];
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    const room = 1.5 + FOES[KINDS[world.fkind[i]!]!].size * 2;
    if (d > room) continue;
    const push = ((room - d) / room) * 3;
    x += (dx / d) * push;
    y += (dy / d) * push;
    danger = Math.max(danger, (room - d) / room);
  }
  input.x = x;
  input.y = y;
  input.dash = danger > 0.6;
}
/** One tick, and a choice whenever one is asked for. */
export function autoplay(world: World, pick: () => number, idle = false): void {
  if (world.phase === "arm") world.arm(world.arms[Math.floor(pick() * world.arms.length)]!);
  else if (world.phase === "gear")
    world.gear(world.offers[Math.floor(pick() * world.offers.length)] ?? GEAR_NAMES[0]!);
  if (!idle) think(world);
  world.step();
  world.eventCount = 0;
}
