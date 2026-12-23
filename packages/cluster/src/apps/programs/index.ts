/** Programs that are in every container. An `App` adds its own in `programs`. */
import type { Process, Usual } from "../../kubelet/process";
import type { Output } from "../../api";
import { iso } from "../../util/time";
import { err, out } from "../lib";
import { dd, df, du, fallocate, rm, touch, truncate } from "./disk";
import { cat, grep, head, ls, od, ps, tail, wc } from "./files";
import { curl, nc, nslookup, wget } from "./net";
import { glob } from "./paths";
import { tar, test } from "./tar";
import { split, words } from "./words";

const env: Usual = (c) =>
  out(
    `${Object.entries(c.env)
      .map(([k, v]) => `${k}=${v}`)
      .join("\n")}\n`,
  );

/** `sh -c`: commands with `;`, `&&`, `||` and `|`. Redirections of errors are ignored. */
const sh: Usual = (c, args, stdin) => {
  const at = args.findIndex((a) => /^-\w*c$/.test(a));
  const script = at < 0 ? stdin : (args[at + 1] ?? "");
  let last = out("");
  let [stdout, stderr] = ["", ""];
  for (const line of split(script, /^(?:;|\n)/)) {
    for (const [i, any] of split(line, /^\|\|/).entries()) {
      if (i > 0 && last.code === 0) break;
      for (const one of split(any, /^&&/)) {
        const [, code] = /^exit(?:\s+(\d+))?$/.exec(one) ?? [];
        if (/^exit\b/.test(one)) return { code: Number(code ?? last.code), stdout, stderr };
        last = pipeline(c, one, stdin);
        stdout += last.stdout;
        stderr += last.stderr;
        if (last.code !== 0) break;
      }
    }
  }
  return { code: last.code, stdout, stderr };
};

function pipeline(c: Process, line: string, stdin: string): Output {
  let result = out(stdin);
  let stderr = "";
  for (const part of split(line, /^\|/)) {
    const typed = words(part.replaceAll(/\s*2>\s*(&1|\/dev\/null)/g, ""), c.env);
    const argv = typed.flatMap((w) => glob(c, w));
    result = runIn(c, argv, result.stdout);
    stderr += result.stderr;
  }
  return { ...result, stderr };
}

/** From a shell in the container. */
export function runIn(
  c: Process,
  [program = "", ...args]: readonly string[],
  stdin: string,
): Output {
  const name = program.slice(program.lastIndexOf("/") + 1);
  const found = c.app.programs?.[name] ?? USUAL[name];
  return found ? found(c, args, stdin) : err(`sh: 1: ${program}: not found\n`, 127);
}

const kill: Usual = (c, args) => {
  if (args.at(-1) !== "1") return err(`sh: can't kill pid ${args.at(-1)}: No such process\n`);
  c.exit(args.some((a) => /9|KILL/.test(a)) ? 137 : 143);
  return out("");
};

export const USUAL: Record<string, Usual> = {
  bash: sh,
  cat,
  curl,
  date: (c) =>
    out(`${new Date(iso(c.now)).toUTCString().replace(/,/, "").replace("GMT", "UTC")}\n`),
  dd,
  df,
  du,
  echo: (_c, args) => out(args[0] === "-n" ? args.slice(1).join(" ") : `${args.join(" ")}\n`),
  env,
  fallocate,
  false: () => out("", 1),
  grep,
  head,
  hostname: (c, args) => out(`${args[0] === "-i" ? c.pod["status"]?.podIP : c.env["HOSTNAME"]}\n`),
  id: () => out("uid=0(root) gid=0(root) groups=0(root)\n"),
  kill,
  ls,
  nc,
  nslookup,
  od,
  printenv: (c, args, stdin) => {
    if (!args[0]) return env(c, args, stdin);
    const value = c.env[args[0]];
    return value === undefined ? out("", 1) : out(`${value}\n`);
  },
  ps,
  pwd: () => out("/\n"),
  rm,
  sh,
  // The game does not wait; a container that only sleeps does: see `toolbox.ts`.
  sleep: () => out(""),
  tail,
  tar,
  test,
  touch,
  true: () => out(""),
  truncate,
  wc,
  uname: (_c, args) => out(args.length ? "Linux 6.18.4-talos x86_64 GNU/Linux\n" : "Linux\n"),
  wget,
  which: (c, args) => {
    const found = args.filter((a) => a in USUAL || c.app.programs?.[a]);
    return out(found.map((a) => `/usr/bin/${a}\n`).join(""), found.length === args.length ? 0 : 1);
  },
  whoami: () => out("root\n"),
};
