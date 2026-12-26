/** One directory per run: `transcript.jsonl`, written while it goes on, and `result.json` at its end. */
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Entered, Result } from "./drill";

export interface Run {
  directory: string;
  entered(entry: Entered): void;
  finish(result: Result): void;
}

/** A new directory `<root>/<player>/<problem>/<n>`. */
export function createRun(root: string, player: string, problem: string): Run {
  if (!/^[\w.-]+$/.test(player) || /^\.+$/.test(player))
    throw new Error(`"${player}" is no name for a player: use letters, digits, "-", "_" and "."`);
  const parent = join(root, player, problem);
  let n = 1;
  while (existsSync(join(parent, String(n)))) n++;
  const directory = join(parent, String(n));
  mkdirSync(directory, { recursive: true });
  const transcript = join(directory, "transcript.jsonl");
  writeFileSync(transcript, "");
  return {
    directory,
    entered: (entry) => appendFileSync(transcript, `${JSON.stringify(entry)}\n`),
    finish: (result) =>
      writeFileSync(
        join(directory, "result.json"),
        `${JSON.stringify({ player, run: n, ...result }, null, 2)}\n`,
      ),
  };
}
