/** Inside a container: a shell, or a program such as psql that reads line by line. */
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
    shell.sessions.push({
      prompt: name === "bash" ? `root@${pod}:/# ` : "/ $ ",
      run(line, streams) {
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
        if (!/[|;&<>]/.test(line) && enter(shell, target, words)) return 0;
        return exec(shell, target, ["sh", "-c", line], streams.stdin ?? "", streams);
      },
    });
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
