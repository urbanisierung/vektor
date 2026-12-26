/** The scale of the arena: whoever knows the answers solves everything, whoever does nothing solves nothing. */
import { expect, test } from "vite-plus/test";
import { Drill, type Result } from "./drill";
import { PLAYERS, type PlayerId } from "./players";
import { ENTRIES } from "./problems";

/** `ONLY=full-disk`: the problems of one incident. `PART=2/3`: every third one, for several computers. */
const only = process.env["ONLY"];
const [part = 1, parts = 1] = (process.env["PART"] ?? "1/1").split("/").map(Number);
const wanted = ENTRIES.filter(
  (e, n) => (!only || e.incident.id === only) && n % parts === part - 1,
);

async function play(player: PlayerId, entry: (typeof ENTRIES)[number]): Promise<Result> {
  const drill = await Drill.open(entry);
  await PLAYERS[player](drill);
  return drill.close();
}

for (const entry of wanted)
  test(`${entry.incident.id}/${entry.problem.id}`, async () => {
    const author = await play("author", entry);
    expect(author.crashes).toEqual([]);
    expect(author.unknown).toEqual([]);
    expect(author.goals.filter((g) => !g.done.ok || !g.later.ok)).toEqual([]);
    expect(author.solved).toBe(true);
    expect((await play("nothing", entry)).solved).toBe(false);
  });
