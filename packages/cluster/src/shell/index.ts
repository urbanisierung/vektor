/** A command line on a machine in the building: a small, honest bash with the original kubectl. */
import { type Kubectl, resolvePath } from "@vektor/kubectl";
import type { Cluster, Program, Terminal } from "../api";
import { complete } from "./complete";
import { kubeconfig, kubectlProgram } from "./kubectl";
import { machine } from "./machines";
import { LazyFiles, NodeFiles } from "./machines/disk";
import { builtins } from "./programs";
import { parse, Unfinished } from "./parse";
import { Shell, type Streams } from "./shell";

export interface TerminalOptions {
  cluster: Cluster;
  kubectl: Kubectl;
  /** The name in RBAC. */
  user: string;
  host: string;
  /** Path to content; relative paths are in the home directory. */
  files?: Record<string, string>;
  env?: Record<string, string>;
  programs?: readonly Program[];
}

/** A here-document or a `for` still lacks its last line. */
const unfinished = (text: string): boolean => {
  if (!text.includes("<<") && !/(^|[;&|\n])\s*for(\s|$)/.test(text)) return false;
  try {
    parse(text);
    return false;
  } catch (error) {
    return error instanceof Unfinished;
  }
};

export function createTerminal(options: TerminalOptions): Terminal {
  const { cluster, kubectl, user, host } = options;
  const here = machine(host);
  const shell = new Shell(cluster, user, host, { ...here.env, ...options.env });
  if (here.promised)
    shell.files = new LazyFiles(
      Object.fromEntries(
        Object.entries(here.promised).map(([path, make]) => [path, () => make(cluster)]),
      ),
    );
  // Where `ssh` or the machine itself puts the player, the node's disk is underneath.
  if (host === "node" || host === "bastion") {
    shell.files = new NodeFiles(
      cluster,
      () => shell.vars.get("NODE") ?? (host === "node" ? "control-1" : undefined),
    );
    for (const dir of [shell.home, "/etc/kubernetes/manifests", "/var/lib/etcd"])
      shell.files.mkdir(dir);
  }
  shell.files.write(`${shell.home}/.kube/config`, kubeconfig(user));
  for (const [path, text] of Object.entries({ ...here.files, ...options.files })) {
    const at = resolvePath(shell.home, path);
    shell.files.mkdir(resolvePath(at, ".."));
    shell.files.write(at, text);
  }
  const past = shell.files.read(`${shell.home}/.bash_history`);
  if (past) shell.history.push(...past.split("\n").filter(Boolean));
  for (const [name, program] of Object.entries(builtins)) shell.programs.set(name, program);
  for (const [name, program] of Object.entries(here.programs)) shell.programs.set(name, program);
  shell.programs.set("kubectl", kubectlProgram(kubectl));
  for (const program of options.programs ?? [])
    shell.programs.set(program.name, (args, context) => program.run(args, context));

  /** The lines of a command that waits for the end of its here-document. */
  let waiting: string[] = [];
  return {
    motd: here.motd,
    history: () => shell.history,
    interrupt() {
      waiting = [];
    },
    get prompt() {
      if (waiting.length > 0) return "> ";
      const session = shell.sessions.at(-1);
      if (session) return session.prompt;
      const { cwd, home } = shell;
      const short = cwd === home || cwd.startsWith(`${home}/`) ? `~${cwd.slice(home.length)}` : cwd;
      return `${user}@${shell.vars.get("NODE") ?? host}:${short}$ `;
    },
    async run(line, io) {
      const streams: Streams = {
        out: (t) => io?.write(1, t),
        err: (t) => io?.write(2, t),
        stdin: null,
        signal: io?.signal,
        edit: io?.edit,
        timers: io?.timers,
      };
      const session = shell.sessions.at(-1);
      if (session) {
        try {
          return (shell.status = await session.run(line, streams));
        } catch (error) {
          streams.err(`${error instanceof Error ? error.message : String(error)}\n`);
          return (shell.status = 1);
        }
      }
      let typed = [...waiting, line].join("\n");
      if (unfinished(typed)) {
        waiting.push(line);
        return 0;
      }
      waiting = [];
      const previous = shell.history.at(-1);
      // Not inside single quotes.
      const before = typed;
      typed = typed.replace(/'[^']*'|!!/g, (m) => (m === "!!" && previous ? previous : m));
      if (typed !== before) streams.out(`${typed}\n`);
      if (typed.trim()) shell.history.push(typed);
      return shell.script(typed, streams);
    },
    complete: (line) => complete(shell, line),
  };
}
