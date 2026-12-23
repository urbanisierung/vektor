/** A command line on a machine in the building: a small, honest bash with the original kubectl. */
import { type Kubectl, resolvePath } from "@vektor/kubectl";
import type { Cluster, Program, Terminal } from "../api";
import { complete } from "./complete";
import { kubeconfig, kubectlProgram } from "./kubectl";
import { builtins } from "./programs";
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

export function createTerminal(options: TerminalOptions): Terminal {
  const { cluster, kubectl, user, host } = options;
  const shell = new Shell(cluster, user, host, options.env ?? {});
  shell.files.write(`${shell.home}/.kube/config`, kubeconfig(user));
  for (const [path, text] of Object.entries(options.files ?? {}))
    shell.files.write(resolvePath(shell.home, path), text);
  for (const [name, program] of Object.entries(builtins)) shell.programs.set(name, program);
  shell.programs.set("kubectl", kubectlProgram(kubectl));
  for (const program of options.programs ?? [])
    shell.programs.set(program.name, (args, context) => program.run(args, context));

  return {
    get prompt() {
      const session = shell.sessions.at(-1);
      if (session) return session.prompt;
      const { cwd, home } = shell;
      const short = cwd === home || cwd.startsWith(`${home}/`) ? `~${cwd.slice(home.length)}` : cwd;
      return `${user}@${host}:${short}$ `;
    },
    async run(line, io) {
      const streams: Streams = {
        out: (t) => io?.write(1, t),
        err: (t) => io?.write(2, t),
        stdin: null,
        signal: io?.signal,
        edit: io?.edit,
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
      let typed = line;
      const previous = shell.history.at(-1);
      // Not inside single quotes.
      typed = typed.replace(/'[^']*'|!!/g, (m) => (m === "!!" && previous ? previous : m));
      if (typed !== line) streams.out(`${typed}\n`);
      if (typed.trim()) shell.history.push(typed);
      return shell.script(typed, streams);
    },
    complete: (line) => complete(shell, line),
  };
}
