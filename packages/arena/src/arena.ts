/** The command line: see README.md. */
import { parseArgs } from "node:util";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { brief } from "./brief";
import { Drill, type Result } from "./drill";
import { isPlayer, PLAYERS } from "./players";
import { ENTRIES, entryOf } from "./problems";
import { createServer } from "./server";
import { createRun } from "./store";

const USAGE = `arena list                                    all problems
arena brief <problem>                         what a player is told
arena serve <problem> --player <name>         one drill, as an MCP server on stdin and stdout
arena play <author|nothing|restart> [problem …]   a player that does not think; all problems without a name
  --out <directory>                           for the results, default "results"
`;

async function serve(id: string, player: string, out: string): Promise<void> {
  const run = createRun(out, player, id);
  const drill = await Drill.open(entryOf(id), run);
  let written: Promise<void> | undefined;
  const write = (result: Promise<Result>): Promise<void> => (written ??= result.then(run.finish));
  const server = serveStdio(() => createServer(drill, () => void write(drill.result!)));
  let leaving = false;
  /** A player who goes away without \`done\` is judged, too. */
  const leave = async (): Promise<void> => {
    if (leaving) return;
    leaving = true;
    await write(drill.close());
    await server.close();
    process.exit(0);
  };
  process.stdin.on("end", () => void leave());
  process.stdin.on("close", () => void leave());
  for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => void leave());
}

async function play(player: string, ids: readonly string[], out: string): Promise<void> {
  if (!isPlayer(player)) throw new Error(`no such player: ${Object.keys(PLAYERS).join(", ")}`);
  const entries = ids.length > 0 ? ids.map(entryOf) : ENTRIES;
  let solved = 0;
  for (const entry of entries) {
    const run = createRun(out, player, entry.problem.id);
    // One after the other: each needs a whole processor.
    // oxlint-disable-next-line no-await-in-loop
    const drill = await Drill.open(entry, run);
    // oxlint-disable-next-line no-await-in-loop
    await PLAYERS[player](drill);
    // oxlint-disable-next-line no-await-in-loop
    const result = await drill.close();
    run.finish(result);
    if (result.solved) solved++;
    console.log(`${result.solved ? "solved" : "failed"}  ${entry.incident.id}/${entry.problem.id}`);
  }
  console.log(`${player}: ${solved} of ${entries.length}`);
}

async function main(): Promise<void> {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { out: { type: "string", default: "results" }, player: { type: "string" } },
  });
  const [what, first, ...more] = positionals;
  if (what === "list") {
    for (const { incident, problem } of ENTRIES)
      console.log(`${incident.id}/${problem.id}  tier ${incident.tier}  ${problem.title}`);
  } else if (what === "brief" && first) {
    console.log(brief(await Drill.open(entryOf(first))));
  } else if (what === "serve" && first && values.player) {
    return serve(first, values.player, values.out);
  } else if (what === "play" && first) {
    await play(first, more, values.out);
  } else {
    process.stderr.write(USAGE);
    process.exit(2);
  }
  process.exit(0);
}

main().catch((error: unknown) => {
  process.stderr.write(`arena: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
});
