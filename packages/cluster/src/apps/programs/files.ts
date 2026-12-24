import type { Process, Usual } from "../../kubelet/process";
import { human } from "../../kubelet/disk";
import { count as counted, dump } from "../../util/text";
import { err, out } from "../lib";
import { absolute, command, dateAt, entries, known, sizeAt } from "./paths";

const missing = (program: string, path: string): string =>
  `${program}: ${path}: No such file or directory\n`;

export const cat: Usual = (c, args, stdin) => {
  if (args.length === 0) return out(stdin);
  let stdout = "";
  let stderr = "";
  for (const path of args) {
    const text = c.file(absolute(path)) ?? known(c, absolute(path));
    if (text !== undefined) stdout += text;
    else if (entries(c, absolute(path))) stderr += `cat: ${path}: Is a directory\n`;
    else stderr += missing("cat", path);
  }
  return { code: stderr ? 1 : 0, stdout, stderr };
};

export const ls: Usual = (c, args) => {
  const flags = args.filter((a) => a.startsWith("-")).join("");
  const long = flags.includes("l");
  const paths = args.filter((a) => !a.startsWith("-"));
  let stdout = "";
  let stderr = "";
  for (const path of paths.length ? paths : ["/"]) {
    const at = absolute(path);
    const names = entries(c, at);
    if (!names && sizeAt(c, at) === undefined) {
      stderr += `ls: cannot access '${path}': No such file or directory\n`;
      continue;
    }
    if (paths.length > 1 && names) stdout += `${path}:\n`;
    for (const name of names ?? [path]) {
      const full = names ? `${at === "/" ? "" : at}/${name}` : at;
      const size = sizeAt(c, full);
      const mode = size === undefined ? "drwxr-xr-x" : "-rw-r--r--";
      const bytes = size ?? 4096;
      const shown = flags.includes("h") ? human(bytes).padStart(4) : String(bytes).padStart(6);
      stdout += long ? `${mode} 1 root root ${shown} ${dateAt(c, full)} ${name}\n` : `${name}\n`;
    }
  }
  return { code: stderr ? 2 : 0, stdout, stderr };
};

export const ps: Usual = (c) =>
  out(
    `PID   USER     TIME  COMMAND\n    1 root      0:0${c.age % 10} ${command(c)}\n   ${20 + (c.age % 70)} root      0:00 ps\n`,
  );

/** `head`, `tail`, `grep` read a file or what comes in. */
const input = (c: Process, path: string | undefined, stdin: string): string | undefined =>
  path === undefined ? stdin : (c.file(absolute(path)) ?? known(c, absolute(path)));

const part =
  (name: "head" | "tail"): Usual =>
  (c, args, stdin) => {
    const at = args.findIndex((a) => a.startsWith("-"));
    const flag = at < 0 ? "" : args[at]!;
    const own = /\d+/.exec(flag)?.[0];
    const count = Number(own ?? (at < 0 ? 10 : args[at + 1]));
    const [path] = args.filter((_, i) => i !== at && (own || at < 0 || i !== at + 1));
    const text = input(c, path, stdin);
    if (text === undefined)
      return err(`${name}: cannot open '${path}' for reading: No such file or directory\n`);
    const lines = text.replace(/\n$/, "").split("\n");
    return out(`${(name === "head" ? lines.slice(0, count) : lines.slice(-count)).join("\n")}\n`);
  };
export const head = part("head");
export const tail = part("tail");

export const grep: Usual = (c, args, stdin) => {
  const flags = args.filter((a) => a.startsWith("-")).join("");
  const [pattern = "", path] = args.filter((a) => !a.startsWith("-"));
  const text = input(c, path, stdin);
  if (text === undefined) return err(missing("grep", path!), 2);
  const test = new RegExp(pattern, flags.includes("i") ? "i" : "");
  const found = text.split("\n").filter((l) => l !== "" && test.test(l) !== flags.includes("v"));
  return { code: found.length ? 0 : 1, stdout: found.map((l) => `${l}\n`).join(""), stderr: "" };
};

export const wc: Usual = (c, args, stdin) => {
  const flags = new Set(
    args
      .filter((a) => a.startsWith("-"))
      .join("")
      .replaceAll("-", ""),
  );
  const path = args.find((a) => !a.startsWith("-"));
  const text = input(c, path, stdin);
  if (text === undefined) return err(missing("wc", path!));
  return out(`${counted(text, flags, path)}\n`);
};

export const od: Usual = (c, args, stdin) => {
  if (!args.some((a) => /^-\w*c/.test(a)))
    return err("od: this od only speaks characters: od -c\n");
  const path = args.find((a) => !a.startsWith("-") && a !== "n");
  const text = input(c, path, stdin);
  if (text === undefined) return err(missing("od", path!));
  return out(dump(text, !args.some((a) => /^-\w*An/.test(a))));
};
