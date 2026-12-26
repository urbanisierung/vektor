/** A child's finger, for tests and pictures. */
import type { P3 } from "./room";
import type { World } from "./world";

/** Raw points of a finger from place to place, with a hand that trembles. */
export function drawn(
  way: readonly (readonly [number, number, number])[],
  tremble = 0.12,
): number[] {
  const raw: number[] = [];
  let seed = 7;
  const random = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2;
  for (let i = 1; i < way.length; i++) {
    const [a, b] = [way[i - 1]!, way[i]!];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.4));
    for (let k = i === 1 ? 0 : 1; k <= n; k++)
      raw.push(
        a[0] + ((b[0] - a[0]) * k) / n + random() * tremble,
        k === n ? b[1] : a[1],
        a[2] + ((b[2] - a[2]) * k) / n + random() * tremble,
      );
  }
  return raw;
}
/** Draws with a finger, seen from straight above; `under` from beside the bed. */
export function draw(world: World, way: readonly P3[], id = 1): void {
  const raw = drawn(way, 0.08);
  const ray = (i: number): [number[], number[]] => {
    const [x, y, z] = raw.slice(i, i + 3) as [number, number, number];
    // Under the bed one looks in from the side.
    const o = x < -10 && y < 3 ? [x + 8, y + 2.4, z] : [x, 24, z + 0.01];
    return [o, [x - o[0]!, y - o[1]!, z - o[2]!]];
  };
  world.down(id, ...ray(0));
  for (let i = 3; i < raw.length; i += 3) world.move(id, ...ray(i));
  world.up(id, ...ray(raw.length - 3));
}
