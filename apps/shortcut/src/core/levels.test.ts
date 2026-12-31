import { expect, test } from "vite-plus/test";
import { GARDENS, LEVELS } from "./levels";
import { drawMaze, parseMaze, troubles } from "./maze";

test("forty nights in five gardens", () => {
  expect(LEVELS).toHaveLength(40);
  for (const g of GARDENS) expect(LEVELS.filter((l) => l.garden === g.id)).toHaveLength(8);
});
test.each(LEVELS.map((l) => [l.id, l] as const))(
  "%s: every blade can be reached and left",
  (_, l) => {
    const maze = parseMaze(l.maze as string);
    const wrong = troubles(maze);
    if (process.env["DRAW"] && wrong.length > 0) console.log(`${l.id}\n${drawMaze(maze)}\n${wrong.join("; ")}`); // prettier-ignore
    expect(wrong).toEqual([]);
  },
);
