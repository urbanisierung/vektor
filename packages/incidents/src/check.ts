/** Plays the content against a cluster, as a player would, and says what does not work. */
import { startOf, waitFor } from "./clock";
import type { App, Cluster, Terminal } from "@vektor/cluster";
import { applyChanges, evaluate, runLine } from "./evaluate";
import type { Check, Grant, Incident, Problem, Step, TalkOption, TerminalId } from "./format";
import type { Finding } from "./validate";

export { applyChanges, evaluate } from "./evaluate";
export { validatePacks, type Finding } from "./validate";

/** A fresh cluster on a good day, and its terminals. */
export interface Stage {
  cluster: Cluster;
  /** The player's name in RBAC. */
  user: string;
  /** A new terminal; "admin" may do anything, the others are the player's. */
  terminal(at: TerminalId | "admin"): Terminal;
}

export interface PlayOptions {
  /** `apps` are those of the incident, to be added to the usual ones; `start` is for `ClusterOptions`. */
  create(apps: readonly App[], start: number): Stage | Promise<Stage>;
}

export interface Report {
  findings: Finding[];
}

/** Seconds after a solution until the goal must hold. */
const PATIENCE = 180;

const terminals = new WeakMap<Stage, Map<string, Terminal>>();

/** One terminal per place and stage, so a shell in a container stays open between steps. */
function terminal(stage: Stage, at: TerminalId | "admin"): Terminal {
  const all = terminals.get(stage) ?? new Map<string, Terminal>();
  terminals.set(stage, all);
  const found = all.get(at) ?? stage.terminal(at);
  all.set(at, found);
  return found;
}

/** The checks that do not hold, with what was there instead. */
async function failing(stage: Stage, checks: readonly Check[]) {
  const failed: string[] = [];
  for (const check of checks) {
    const { ok, got } = await evaluate(stage.cluster, terminal(stage, "admin"), check);
    if (!ok) failed.push(`${JSON.stringify(check)} (got ${got})`);
  }
  return failed;
}

/** A command that only looks may fail: that is how one learns what is wrong. */
const onlyLooks = (line: string): boolean =>
  line
    .split(/\||&&|;/)
    .every((part) =>
      /^\s*(curl|grep|(kubectl|k)(\s+-n\s+\S+)?\s+(get|describe|logs))\b/.test(part),
    );

function option(problem: Problem, id: string): TalkOption | undefined {
  const search = (list: readonly TalkOption[]): TalkOption | undefined => {
    for (const o of list) {
      const found = o.id === id ? o : search(o.then ?? []);
      if (found) return found;
    }
  };
  return search((problem.talks ?? []).flatMap((t) => t.options));
}

/** Also for the game: what a talk gives. */
export function grant(stage: Pick<Stage, "cluster" | "user">, { role, namespace }: Grant): void {
  const group = "rbac.authorization.k8s.io";
  stage.cluster.apply({
    apiVersion: `${group}/v1`,
    kind: namespace ? "RoleBinding" : "ClusterRoleBinding",
    metadata: { name: `${stage.user}-${role}`, ...(namespace && { namespace }) },
    roleRef: { apiGroup: group, kind: "ClusterRole", name: role },
    subjects: [{ apiGroup: group, kind: "User", name: stage.user }],
  });
}

/** Also for the game, which replays problems. Does one step; returns what the author must fix about it. */
export async function step(stage: Stage, problem: Problem, what: Step): Promise<string[]> {
  const { cluster } = stage;
  if (typeof what !== "string" && "wait" in what) {
    cluster.advance(what.wait);
    return [];
  }
  if (typeof what !== "string" && "say" in what) {
    const chosen = option(problem, what.say);
    if (!chosen) return [`no talk option \`${what.say}\` in this problem; fix the id or add it.`];
    cluster.advance(chosen.delay ?? 4);
    for (const g of chosen.grants ?? []) grant(stage, g);
    return [];
  }
  const line = typeof what === "string" ? what : what.type;
  // Real seconds would only make the test slow.
  const sleep = /^sleep (\d+)$/.exec(line);
  if (sleep) {
    cluster.advance(Number(sleep[1]));
    return [];
  }
  const found: string[] = [];
  const replace = typeof what !== "string" && "replace" in what ? what.replace : undefined;
  let edited = false;
  const edit =
    replace &&
    (async (_: string, text: string) => {
      edited = true;
      let next = text;
      for (const [from, to] of replace) {
        if (!next.includes(from))
          found.push(`\`${line}\`: the editor's text has no \`${from}\`; fix \`replace\`.`);
        next = next.replace(from, () => to);
      }
      return next === text ? null : next;
    });
  const at = typeof what !== "string" && "at" in what ? what.at : "laptop";
  const { code, err } = await runLine(cluster, terminal(stage, at), line, edit);
  if (code !== 0 && !onlyLooks(line))
    found.push(`\`${line}\` exited ${code}: ${err.trim().slice(0, 200)}. Make the step work.`);
  if (replace && !edited) found.push(`\`${line}\` opened no editor; use a command that does.`);
  return found;
}

/** Breaks, plays the steps and judges. `solved` says whether later problems can build on this one. */
export async function playProblem(
  stage: Stage,
  incident: Incident,
  problem: Problem,
  steps: readonly Step[] = problem.solution,
): Promise<Report & { solved: boolean }> {
  const { cluster } = stage;
  const findings: Finding[] = [];
  const add = (say: string) => findings.push({ incident: incident.id, problem: problem.id, say });
  const report = (solved: boolean) => ({ findings, solved });
  const settle = problem.settle ?? 60;
  try {
    waitFor(cluster, problem);
    applyChanges(cluster, problem.fault);
    cluster.advance(settle);
    for (const failed of await failing(stage, problem.symptoms))
      add(
        `${settle} s after the fault this symptom is not there: ${failed}. Fix fault or symptom.`,
      );
    if ((await failing(stage, problem.goal)).length === 0)
      add(
        "the whole goal holds although it is broken; make the goal ask for what the fault breaks.",
      );
    for (const what of steps) (await step(stage, problem, what)).forEach(add);

    let left = await failing(stage, problem.goal);
    for (let waited = 0; left.length > 0 && waited < PATIENCE; waited += 5) {
      cluster.advance(5);
      left = await failing(stage, problem.goal);
    }
    for (const failed of left)
      add(
        `${PATIENCE} s after the solution this goal is not reached: ${failed}. Fix the solution.`,
      );
    if (left.length > 0) return report(false);
    for (const symptom of problem.symptoms)
      if ((await failing(stage, [symptom])).length === 0)
        add(`this symptom is still true after the solution: ${JSON.stringify(symptom)}.`);
    return report(true);
  } catch (error) {
    add(`playing it threw: ${error instanceof Error ? error.message : String(error)}`);
    return report(false);
  }
}

type Call = (cluster: Cluster, stage: Stage) => unknown;

/** Everything from now on that may change the cluster, to do it again on another one. */
function record(cluster: Cluster): Call[] {
  const calls: Call[] = [];
  const keep = <Name extends "advance" | "apply" | "patch" | "delete" | "exec" | "dial">(
    name: Name,
  ): void => {
    const original = cluster[name].bind(cluster) as (...args: unknown[]) => unknown;
    const kept = (...args: unknown[]): unknown => {
      calls.push((c) => (c[name] as (...a: unknown[]) => unknown)(...args));
      return original(...args);
    };
    cluster[name] = kept as Cluster[Name];
  };
  (["advance", "apply", "patch", "delete", "exec", "dial"] as const).forEach(keep);
  const { request, host } = cluster;
  cluster.request = (method, uri, headers, body) => {
    if (method !== "GET") calls.push((c) => c.request(method, uri, headers, body));
    return request.call(cluster, method, uri, headers, body);
  };
  cluster.host = (node) => {
    const found = host.call(cluster, node);
    return (
      found && {
        ...found,
        file: (path) => found.file(path),
        files: (directory) => found.files(directory),
        containers: () => found.containers(),
        running: (unit) => found.running(unit),
        journal: (unit) => found.journal(unit),
        stop(id) {
          calls.push((c) => c.host(node)!.stop?.(id));
          return found.stop?.(id) ?? false;
        },
        write(path, text) {
          calls.push((c) => c.host(node)!.write(path, text));
          found.write(path, text);
        },
        remove(path) {
          calls.push((c) => c.host(node)!.remove(path));
          return found.remove(path);
        },
        setRunning(unit, on) {
          calls.push((c) => c.host(node)!.setRunning(unit, on));
          found.setRunning(unit, on);
        },
      }
    );
  };
  return calls;
}

/** What etcd's own tools do goes past the cluster's interface: such a line is typed again. */
function recordEtcd(stage: Stage, calls: Call[]): void {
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
      calls.push((_, fresh) => runLine(fresh.cluster, terminal(fresh, "node"), line));
      return code;
    };
    return made;
  };
}

/** A fresh stage, settled, with the incident's setup. */
async function prepare(incident: Incident, { create }: PlayOptions): Promise<Stage> {
  const stage = await create(incident.apps ?? [], startOf(incident));
  const { cluster } = stage;
  const unready = () =>
    cluster
      .list("deployment")
      .some((d) => (d.status?.readyReplicas ?? 0) < (d.spec?.replicas ?? 1));
  cluster.advance(10);
  for (let waited = 0; unready() && waited < PATIENCE; waited += 5) cluster.advance(5);
  if (incident.setup) {
    applyChanges(cluster, incident.setup);
    cluster.advance(30);
  }
  return stage;
}

export async function playIncident(incident: Incident, options: PlayOptions): Promise<Report> {
  const findings: Finding[] = [];
  const stage = await prepare(incident, options);
  const calls = record(stage.cluster);
  recordEtcd(stage, calls);
  for (const problem of incident.problems) {
    const before = calls.length;
    const main = await playProblem(stage, incident, problem);
    findings.push(...main.findings);
    for (const [n, steps] of (problem.alternatives ?? []).entries()) {
      const fresh = await prepare(incident, options);
      // Not typed again: kubectl takes far longer than the cluster. What an earlier problem left in a terminal is gone.
      for (const call of calls.slice(0, before)) await call(fresh.cluster, fresh);
      const other = await playProblem(fresh, incident, problem, steps);
      findings.push(
        ...other.findings.map((f) => ({ ...f, say: `alternative ${n + 1}: ${f.say}` })),
      );
    }
    if (!main.solved) break;
  }
  return { findings };
}
