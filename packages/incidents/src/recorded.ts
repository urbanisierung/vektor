/**
 * What was done to a cluster, as plain data, to do it again on another one. The original kubectl needs
 * a fifth of a second for a command, the cluster nearly nothing for what comes out of it.
 */
import { type Stage, terminal } from "./check";
import { runLine } from "./evaluate";
import type { Problem } from "./format";

/** A method of the cluster, `host.` and one of a node's, or `type` for a line at the terminal of the nodes. */
export type Call = readonly [what: string, ...args: unknown[]];

const METHODS = ["advance", "apply", "patch", "delete", "exec", "dial"] as const;
const LOCAL = ["stop", "write", "remove", "setRunning"] as const;
type Method = (...args: unknown[]) => unknown;

/** Writes down everything from now on that may change the cluster. */
export function record(stage: Stage): Call[] {
  const calls: Call[] = [];
  const { cluster } = stage;
  const all = cluster as unknown as Record<string, Method>;
  for (const name of METHODS) {
    const original = all[name]!.bind(cluster);
    all[name] = (...args) => {
      calls.push([name, ...args]);
      return original(...args);
    };
  }
  const { request, host } = cluster;
  cluster.request = (method, uri, headers, body) => {
    const kept = Object.entries(headers).filter(([name]) => !name.startsWith("kubectl-"));
    if (method !== "GET") calls.push(["request", method, uri, Object.fromEntries(kept), body]);
    return request.call(cluster, method, uri, headers, body);
  };
  cluster.host = (node) => {
    const found = host.call(cluster, node);
    if (!found) return undefined;
    const own = found as unknown as Record<string, Method | undefined>;
    const local = LOCAL.map((name): [string, Method] => [
      name,
      (...args) => {
        calls.push([`host.${name}`, node, ...args]);
        return own[name]?.call(found, ...args) ?? false;
      },
    ]);
    return {
      ...found,
      file: (path) => found.file(path),
      files: (directory) => found.files(directory),
      containers: () => found.containers(),
      running: (unit) => found.running(unit),
      journal: (unit) => found.journal(unit),
      ...(Object.fromEntries(local) as unknown as Pick<typeof found, (typeof LOCAL)[number]>),
    };
  };
  // What etcd's own tools do goes past the cluster's interface: such a line is typed again.
  const create = stage.terminal.bind(stage);
  stage.terminal = (at) => {
    const made = create(at);
    if (at !== "node") return made;
    const run = made.run.bind(made);
    made.run = async (line, io) => {
      if (!/\betcd(ctl|utl)\b/.test(line)) return run(line, io);
      const before = calls.length;
      const code = await run(line, io);
      calls.length = before;
      calls.push(["type", line]);
      return code;
    };
    return made;
  };
  return calls;
}

export async function repeat(stage: Stage, [what, ...args]: Call): Promise<void> {
  const { cluster } = stage;
  if (what === "type") {
    await runLine(cluster, terminal(stage, "node"), args[0] as string);
  } else if (what.startsWith("host.")) {
    const [node, ...rest] = args;
    const host = cluster.host(node as string) as unknown as Record<string, Method | undefined>;
    host?.[what.slice(5)]?.(...rest);
  } else {
    // JSON has no `undefined`.
    const given = args.map((a) => a ?? undefined);
    await (cluster as unknown as Record<string, Method>)[what]!(...given);
  }
}

/**
 * The authors' solutions, by incident and problem: see `recorded.test.ts`. Null: has to be typed, because
 * it moves a copy of the whole cluster about, which is another one each time.
 */
export type Recorded = Record<string, Record<string, { of: string; calls: Call[] | null }>>;

/** Changes with the problem, so that an old recording is not used for a new solution. */
export function signOf({ fault, solution, talks, settle }: Problem): string {
  let sum = 5381;
  for (const letter of JSON.stringify([fault, solution, talks, settle]))
    sum = (Math.imul(sum, 33) ^ letter.codePointAt(0)!) >>> 0;
  return sum.toString(36);
}

export const recordingOf = (
  recorded: Recorded,
  incident: string,
  problem: Problem,
): readonly Call[] | null | undefined => {
  const found = recorded[incident]?.[problem.id];
  return found?.of === signOf(problem) ? found.calls : undefined;
};
