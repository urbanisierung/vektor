/** Inside a container: a shell, or a program such as psql that reads line by line. */
import { resolvePath } from "@vektor/kubectl";
import type { Streams, Shell } from "./shell";

export interface Session {
  prompt: string;
  run(line: string, streams: Streams): number | Promise<number>;
}

/** `namespace/pod/name` and the container. */
export interface Target {
  ref: string;
  container: string | undefined;
}

const SHELLS = new Set(["sh", "bash", "ash", "zsh"]);

const base = (path: string): string => path.slice(path.lastIndexOf("/") + 1);

/** The argument after `-d`, or the first that is not a flag or the value of one. */
function positional(args: readonly string[], withValue: string): string | undefined {
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    if (!arg.startsWith("-")) return arg;
    if (arg.length === 2 && withValue.includes(arg[1]!)) i++;
  }
}

/** The prompt of a program that keeps talking, null for one that just runs. */
function replPrompt(shell: Shell, target: Target, argv: readonly string[]): string | null {
  const [name = "", ...args] = argv;
  const has = (...flags: string[]) => args.some((a) => flags.includes(a));
  switch (base(name)) {
    case "psql": {
      if (has("-c", "-f", "-l", "--command", "--list")) return null;
      const named = args[args.indexOf("-d") + 1];
      const database =
        (has("-d") ? named : positional(args, "Uhpd")) ??
        shell.cluster
          .get(target.ref)
          ?.spec?.containers?.[0]?.env?.find((e: { name: string }) => e.name === "POSTGRES_DB")
          ?.value ??
        "postgres";
      return `${database}=# `;
    }
    case "redis-cli":
      return positional(args, "hpanu") === undefined ? "127.0.0.1:6379> " : null;
    case "mysql":
      return has("-e", "--execute") ? null : "mysql> ";
    case "mongosh":
      return has("--eval") ? null : "test> ";
    default:
      return null;
  }
}

function exec(shell: Shell, target: Target, argv: string[], stdin: string, streams: Streams) {
  const { code, stdout, stderr } = shell.cluster.exec(target.ref, target.container, argv, stdin);
  if (stdout) streams.out(stdout);
  if (stderr) streams.err(stderr);
  return code;
}

/** What follows when the user leaves; its result is the status. */
export type Leave = (code: number, streams: Streams) => Promise<number>;

const READERS = new Set(["cat", "df", "du", "grep", "head", "ls", "rm", "tail", "wc"]);

/** At `;`, `&&`, `||` or `|`, not inside quotes: the parts, with the operators between them. */
const operators = (line: string): string[] =>
  line.match(/&&|\|\||[;|]|(?:"[^"]*"|'[^']*'|[^;|&"']|&(?!&))+/g) ?? [];

/** The container's programs know no working directory: relative paths get it in front. */
function within(line: string, cwd: string, ls: (path: string) => { code: number }): string {
  const words = line.trim().split(/\s+/);
  const full = words.map((w, i) => {
    if (i === 0 || w.startsWith("-") || w.startsWith("/") || /["'|;&<>$]/.test(w)) return w;
    const path = resolvePath(cwd, w);
    return ls(path).code === 0 ? path : w;
  });
  const bare = words[0] === "ls" && words.slice(1).every((w) => w.startsWith("-"));
  if (bare) full.push(cwd);
  return READERS.has(words[0]!) ? full.join(" ") : line.trim();
}

/** `vault operator unseal` without a share asks for one, once. */
export function askShare(
  shell: Shell,
  then: (key: string, streams: Streams) => number,
  leave?: Leave,
): void {
  shell.sessions.push({
    prompt: "Unseal Key (will be hidden): ",
    run(line, streams) {
      shell.sessions.pop();
      const code = then(line.trim(), streams);
      return leave ? leave(code, streams) : code;
    },
  });
}

/** Enters the program in the container. False when there is nothing to stay in. */
export function enter(
  shell: Shell,
  target: Target,
  argv: readonly string[],
  leave?: Leave,
): boolean {
  const name = base(argv[0] ?? "");
  const pod = target.ref.slice(target.ref.lastIndexOf("/") + 1);
  if (SHELLS.has(name) && !argv.includes("-c")) {
    let cwd = "/";
    const ls = (path: string) => shell.cluster.exec(target.ref, target.container, ["ls", path], "");
    shell.sessions.push({
      get prompt() {
        return name === "bash" ? `root@${pod}:${cwd}# ` : `${cwd} $ `;
      },
      run(line, streams): number | Promise<number> {
        // `cd` is the shell's own, so a list with one runs here, one command after the other.
        const parts = operators(line);
        if (parts.some((p) => /^[;&]|^\|\|/.test(p)) && parts.some((p) => /^\s*cd(\s|$)/.test(p))) {
          const each = async (): Promise<number> => {
            let status = 0;
            for (let i = 0; i < parts.length; i += 2) {
              const join = parts[i - 1];
              if ((join === "&&" && status !== 0) || (join === "||" && status === 0)) continue;
              // One after the other, as typed.
              // oxlint-disable-next-line no-await-in-loop
              status = await this.run(parts[i]!.trim(), streams);
            }
            return status;
          };
          return each();
        }
        const words = line.trim().split(/\s+/);
        if (words[0] === "exit" || words[0] === "logout") {
          shell.sessions.pop();
          const code = Number(words[1] ?? 0);
          return leave ? leave(code, streams) : code;
        }
        if (!line.trim()) return 0;
        if (words[0] === "clear") {
          streams.out("\x1b[2J\x1b[H");
          return 0;
        }
        if (words[0] === "cd") {
          const to = resolvePath(cwd, words[1] ?? "/");
          const found = ls(to);
          if (found.code !== 0 || found.stdout.trim() === to) {
            const why = found.code !== 0 ? "No such file or directory" : "Not a directory";
            streams.err(`sh: cd: ${words[1]}: ${why}\n`);
            return 1;
          }
          cwd = to;
          return 0;
        }
        if (words[0] === "pwd") {
          streams.out(`${cwd}\n`);
          return 0;
        }
        if (!/[|;&<>]/.test(line) && enter(shell, target, words)) return 0;
        const script =
          cwd === "/"
            ? line
            : operators(line)
                .map((part) => (/^(&&|\|\||[;|])$/.test(part) ? part : within(part, cwd, ls)))
                .join(" ");
        return exec(shell, target, ["sh", "-c", script], streams.stdin ?? "", streams);
      },
    });
    return true;
  }
  if (name === "vault" && argv.slice(1).join(" ") === "operator unseal") {
    askShare(shell, (key, streams) => exec(shell, target, [...argv, key], "", streams), leave);
    return true;
  }
  const prompt = replPrompt(shell, target, argv);
  if (prompt === null) return false;
  shell.sessions.push({
    prompt,
    run(line, streams) {
      if (["\\q", "exit", "quit"].includes(line.trim())) {
        shell.sessions.pop();
        return leave ? leave(0, streams) : 0;
      }
      return line.trim() ? exec(shell, target, [...argv], `${line}\n`, streams) : 0;
    },
  });
  return true;
}
