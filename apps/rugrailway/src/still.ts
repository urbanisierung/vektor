/** A railway for pictures: what a child has built in a good quarter of an hour. */
import { draw } from "./core/hand";
import type { P3 } from "./core/room";
import type { World } from "./core/world";

const LINES: readonly (readonly P3[])[] = [
  // From the piece one begins with, in a large loop around the rug and back into it.
  [
    [2, 0.16, -0.3],
    [5.5, 0.16, -1.4],
    [8.4, 0.16, -3.6],
    [7, 0.16, -6.2],
    [3.4, 0.16, -4.6],
    [-0.6, 0.16, -6.4],
    [-5, 0.16, -6.2],
    [-8.6, 0.16, -3.6],
    [-8, 0.16, -0.8],
    [-5.2, 0.16, -0.4],
  ],
  // A branch over the books.
  [
    [5.4, 0.16, -1.4],
    [8.8, 0.16, 0.6],
    [8.6, 0.16, 3.2],
    [5.6, 1, 3],
    [2.6, 0.16, 3.4],
    [0, 0.16, 5.6],
    [-3.6, 0.16, 5.4],
    [-4, 0.16, 1.6],
    [-6.4, 0.16, -0.5],
  ],
  // Under the bed.
  [
    [-8.4, 0.16, -2.4],
    [-11, 0, -0.8],
    [-14.4, 0, -1.4],
    [-14.2, 0, -4.4],
    [-13.4, 0, -8],
    [-10.4, 0, -9],
    [-7, 0.16, -6.6],
  ],
];

/** Right through the gate of the castle. */
const THROUGH: readonly P3[] = [
  [2.1, 0.16, -0.2],
  [7.6, 0.16, -2],
  [9, 0.16, -6],
  [7.6, 0, -9.8],
  [-3, 0, -9.8],
];

export function build(world: World, params: URLSearchParams): void {
  const many = Number(params.get("lines") ?? LINES.length);
  for (const way of LINES.slice(0, many)) draw(world, way);
  // `put=x,z[,back]`: the train with its nose there.
  const put = params.get("put")?.split(",").map(Number);
  if (put) {
    const spot = world.net.near(put[0]!, 0.2, put[1]!, 6, 3);
    if (spot) world.trains[0]!.put(spot.edge, spot.edge.along[spot.index]!, Boolean(put[2]));
  }
  if (params.has("through")) draw(world, THROUGH);
  // Seconds that pass before the picture: until the train is there, or a tower has fallen.
  for (let i = Number(params.get("wait") ?? 0) * 60; i > 0; i--) world.step();
  if (params.has("second")) world.second();
  if (params.has("night")) world.setNight(true);
}
