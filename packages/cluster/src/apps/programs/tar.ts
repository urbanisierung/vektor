/** `tar` and `test`, as far as `kubectl cp` needs them. Text files only. */
import type { Process, Usual } from "../../kubelet/process";
import { spaceOf } from "../../kubelet/disk";
import { err, out } from "../lib";
import { entries, spot } from "./paths";

const BLOCK = 512;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

const absolute = (path: string, from = "/"): string => {
  const parts: string[] = [];
  for (const part of (path.startsWith("/") ? path : `${from}/${path}`).split("/"))
    if (part === "..") parts.pop();
    else if (part && part !== ".") parts.push(part);
  return `/${parts.join("/")}`;
};

const octal = (n: number, width: number): string => `${n.toString(8).padStart(width - 1, "0")}\0`;

function header(name: string, size: number, directory: boolean): string {
  const fields = [
    name.padEnd(100, "\0"),
    octal(directory ? 0o755 : 0o644, 8),
    octal(0, 8),
    octal(0, 8),
    octal(size, 12),
    octal(1_773_388_800, 12),
    "        ",
    directory ? "5" : "0",
    "\0".repeat(100),
    "ustar\x0000",
  ].join("");
  const whole = fields.padEnd(BLOCK, "\0");
  const sum = encoder.encode(whole).reduce((a, b) => a + b, 0);
  return `${whole.slice(0, 148)}${sum.toString(8).padStart(6, "0")}\0 ${whole.slice(156)}`;
}

const padded = (text: string): string =>
  text + "\0".repeat((BLOCK - (encoder.encode(text).length % BLOCK)) % BLOCK);

/** A file or a directory with all in it; undefined when there is neither. */
function pack(c: Process, path: string, name: string): string | undefined {
  const text = c.file(path);
  if (text !== undefined)
    return header(name, encoder.encode(text).length, false) + (text ? padded(text) : "");
  const names = entries(c, path);
  if (!names) return undefined;
  return (
    header(`${name}/`, 0, true) +
    names.map((n) => pack(c, `${path}/${n}`, `${name}/${n}`) ?? "").join("")
  );
}

function create(c: Process, path: string) {
  const at = absolute(path);
  const packed = pack(c, at, path.replace(/^\/+/, "").replace(/\/$/, ""));
  if (packed === undefined)
    return err(
      `tar: ${path}: Cannot stat: No such file or directory\ntar: Exiting with failure status due to previous errors\n`,
      2,
    );
  const stderr = path.startsWith("/") ? "tar: Removing leading `/' from member names\n" : "";
  return { code: 0, stdout: packed + "\0".repeat(2 * BLOCK), stderr };
}

function extract(c: Process, directory: string, stdin: string) {
  if (!entries(c, directory))
    return err(
      `tar: ${directory}: Cannot open: No such file or directory\ntar: Error is not recoverable: exiting now\n`,
      2,
    );
  const bytes = encoder.encode(stdin);
  const text = (from: number, length: number): string =>
    decoder.decode(bytes.subarray(from, from + length)).replace(/\0.*$/s, "");
  let stderr = "";
  let longName: string | undefined;
  for (let at = 0; at + BLOCK <= bytes.length && bytes[at];) {
    const size = Number.parseInt(text(at + 124, 12) || "0", 8);
    const type = String.fromCharCode(bytes[at + 156]!);
    const prefix = text(at + 345, 155);
    const name = longName ?? `${prefix ? `${prefix}/` : ""}${text(at + 0, 100)}`;
    const data = decoder.decode(bytes.subarray(at + BLOCK, at + BLOCK + size));
    at += BLOCK + Math.ceil(size / BLOCK) * BLOCK;
    longName = type === "x" ? /\d+ path=([^\n]*)/.exec(data)?.[1] : undefined;
    if (type !== "0" && type !== "\0") continue;
    const found = spot(c, absolute(name, directory), false);
    if (typeof found === "string") stderr += `tar: ${name}: Cannot open: ${found}\n`;
    else if (encoder.encode(data).length > spaceOf(found.disk).free)
      stderr += `tar: ${name}: Cannot write: No space left on device\n`;
    else found.disk[found.name] = data;
  }
  if (!stderr) return out("");
  return err(`${stderr}tar: Exiting with failure status due to previous errors\n`, 2);
}

export const tar: Usual = (c, args, stdin) => {
  const flags = args.find((a) => !a.startsWith("--") && /^-?[a-zA-Z]+$/.test(a)) ?? "";
  const at = args.indexOf("-C");
  const directory = at < 0 ? "/" : absolute(args[at + 1] ?? "/");
  if (flags.includes("x")) return extract(c, directory, stdin);
  const path = args.findLast((a, i) => !a.startsWith("-") && a !== flags && i !== at + 1);
  if (!flags.includes("c") || !path)
    return err(
      "tar: You must specify one of the '-Acdtrux', '--delete' or '--test-label' options\n",
      2,
    );
  return create(c, path);
};

export const test: Usual = (c, args) => {
  const [flag = "", path = ""] = args.filter((a) => a !== "]");
  const at = absolute(path);
  const file = c.file(at) !== undefined;
  const found =
    flag === "-d" ? entries(c, at) !== undefined : flag === "-f" ? file : file || !!entries(c, at);
  return out("", found ? 0 : 1);
};
