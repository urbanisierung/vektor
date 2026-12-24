/** What the changes and checks of the format mean. */
import type { Cluster, Terminal, TerminalIo } from "@vektor/cluster";
import type { Change, Check } from "./format";
import { onePod, podRef, podsOf } from "./refs";

export function applyChanges(cluster: Cluster, changes: readonly Change[]): void {
  for (const change of changes) {
    if ("apply" in change) cluster.apply(change.apply);
    else if ("patch" in change) cluster.patch(change.patch, change.merge);
    else if ("delete" in change) cluster.delete(change.delete);
    else if ("wait" in change) cluster.advance(change.wait);
    else if ("host" in change) {
      const host = cluster.host(change.host);
      const text = host?.file(change.file);
      if (!host || text === undefined) throw new Error(`no ${change.file} on ${change.host}`);
      if ("remove" in change) host.remove(change.file);
      else {
        const [from, to] = change.replace;
        if (!text.includes(from))
          throw new Error(`${change.file} on ${change.host} has no \`${from}\``);
        host.write(
          change.file,
          text.replace(from, () => to),
        );
      }
    } else {
      const pod = onePod(cluster, change.exec);
      const { code, stderr } = cluster.exec(pod, undefined, change.command, "");
      if (code !== 0)
        throw new Error(
          `\`${change.command.join(" ")}\` in ${pod} exited ${code}: ${stderr.trim()}`,
        );
    }
  }
}

/** Seconds of the cluster that a command may wait for. */
const PATIENCE = 180;

/**
 * Runs a line. A command that waits (`rollout status`, `wait`, `-w`) would wait for ever with a
 * stopped clock: after a second the clock runs, and after three minutes of it comes Ctrl-C.
 */
export async function runLine(
  cluster: Cluster,
  terminal: Terminal,
  line: string,
  edit?: TerminalIo["edit"],
): Promise<{ code: number; out: string; err: string }> {
  let out = "";
  let err = "";
  const stop = new AbortController();
  let seconds = 0;
  let clock: ReturnType<typeof setInterval> | undefined;
  const late = setTimeout(() => {
    clock = setInterval(() => {
      cluster.advance(1);
      if (++seconds >= PATIENCE) stop.abort();
    }, 20);
  }, 1000);
  try {
    const code = await terminal.run(line, {
      write: (fd, text) => (fd === 1 ? (out += text) : (err += text)),
      signal: stop.signal,
      edit,
    });
    return { code, out, err };
  } finally {
    clearTimeout(late);
    clearInterval(clock);
  }
}

function field(object: unknown, path: string): unknown {
  let value = object;
  for (const [, plain, index, single, double] of path.matchAll(
    /([^.[\]]+)|\[(\d+)\]|\['([^']*)'\]|\["([^"]*)"\]/g,
  )) {
    value = (value as Record<string, unknown> | undefined)?.[plain ?? index ?? single ?? double!];
  }
  return value;
}

const same = (a: unknown, b: unknown): boolean => {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every((k) => same((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]))
  );
};

const short = (text: string): string => (text.length > 200 ? `${text.slice(0, 200)}…` : text);
const show = (value: unknown): string =>
  value === undefined ? "nothing" : short(JSON.stringify(value));

export async function evaluate(
  cluster: Cluster,
  terminalAsAdmin: Terminal,
  check: Check,
): Promise<{ ok: boolean; got: string }> {
  if ("that" in check) {
    const object = cluster.get(check.that);
    const value = field(object, check.path);
    // Kubernetes leaves out counters that are zero.
    const number = object && value === undefined ? 0 : Number(value);
    const tests: boolean[] = [];
    if ("is" in check) tests.push(same(value, check.is));
    if ("not" in check) tests.push(object !== undefined && !same(value, check.not));
    if (check.atLeast !== undefined) tests.push(number >= check.atLeast);
    if (check.atMost !== undefined) tests.push(number <= check.atMost);
    if (check.matches !== undefined)
      tests.push(
        value !== undefined &&
          new RegExp(check.matches).test(typeof value === "string" ? value : JSON.stringify(value)),
      );
    if (tests.length === 0) tests.push(value !== undefined);
    return { ok: tests.every(Boolean), got: object ? show(value) : `no ${check.that}` };
  }
  if ("exists" in check) {
    const found = cluster.get(check.exists) !== undefined;
    return { ok: found, got: found ? "it exists" : "it does not exist" };
  }
  if ("gone" in check) {
    const found = cluster.get(check.gone) !== undefined;
    return { ok: !found, got: found ? "it exists" : "it does not exist" };
  }
  if ("reach" in check) {
    const url = new URL(check.reach);
    let from = null;
    if (check.from) {
      const [pod] = podsOf(cluster, check.from);
      if (!pod) return { ok: false, got: `${check.from} has no pod` };
      from = podRef(pod);
    }
    const port = Number(url.port || (url.protocol === "https:" ? 443 : 80));
    const reply = cluster.dial(from, url.hostname, port, {
      protocol: "http",
      method: "GET",
      path: url.pathname + url.search,
      headers: { host: url.host },
    });
    if (reply.error !== undefined) return { ok: check.status === 0, got: reply.error };
    const ok = reply.status === check.status && reply.body.includes(check.body ?? "");
    return { ok, got: `status ${reply.status} ${short(reply.body)}`.trim() };
  }
  if ("run" in check) {
    const { out, err } = await runLine(cluster, terminalAsAdmin, check.run);
    return { ok: out.includes(check.prints), got: short((out || err).trim()) };
  }
  let log = "";
  for (const pod of podsOf(cluster, check.log)) {
    const { namespace, name } = pod.metadata;
    const line = `kubectl logs -n ${namespace} ${name} --all-containers --since=60s`;
    log += (await runLine(cluster, terminalAsAdmin, line)).out;
  }
  const pattern = "matches" in check ? check.matches : check.never;
  const found = new RegExp(pattern, "m").test(log);
  return { ok: "matches" in check ? found : !found, got: short(log.trim().slice(-200)) };
}
