/** Programs that fill and free disks: fallocate, dd, truncate, touch, rm, du, df. */
import { File, human, spaceOf } from "../../kubelet/disk";
import type { Process, Usual } from "../../kubelet/process";
import { err, out } from "../lib";
import { absolute, entries, sizeAt, spot } from "./paths";

const BLOCK = 4096;

/** Bytes that fit a new content of this file. Root may use the reserve of ext4. */
function room(disk: Record<string, unknown>, name: string): number {
  const space = spaceOf(disk);
  const old = disk[name];
  return Math.max(0, space.size - space.used) + (old instanceof File ? old.bytes : 0);
}

const SIZE = /^(\d+(?:\.\d+)?)\s*([KMGT]?)(iB|B)?$/i;
/** "9G" is binary, "9GB" is not. */
function bytes(text = ""): number {
  const [, number, unit = "", tail = ""] = SIZE.exec(text) ?? [];
  if (number === undefined) return Number.NaN;
  const power = " KMGT".indexOf(unit.toUpperCase() || " ");
  return Math.round(Number(number) * (tail === "B" ? 1000 : 1024) ** power);
}

export const fallocate: Usual = (c, args) => {
  const at = args.findIndex((a) => /^(-l|--length)/.test(a));
  const given = at < 0 ? "" : args[at]!.replace(/^(-l|--length=?)/, "") || (args[at + 1] ?? "");
  const rest = args.filter((a, i) => !a.startsWith("-") && !(i === at + 1 && args[at] === a));
  const [path] = rest.filter((a) => a !== given);
  if (at < 0) return err("fallocate: no length argument specified\n");
  const length = bytes(given);
  if (Number.isNaN(length)) return err(`fallocate: invalid length value specified\n`);
  if (!path) return err("fallocate: no filename specified\n");
  const found = spot(c, path);
  if (typeof found === "string") return err(`fallocate: cannot open ${path}: ${found}\n`);
  const { disk, name } = found;
  const old = disk[name] instanceof File ? (disk[name] as File).bytes : 0;
  if (length > room(disk, name)) {
    disk[name] = new File(old, c.now);
    return err("fallocate: fallocate failed: No space left on device\n");
  }
  disk[name] = new File(Math.max(old, length), c.now);
  return out("");
};

export const truncate: Usual = (c, args) => {
  const at = args.indexOf("-s");
  const length = bytes(at < 0 ? (args.find((a) => a.startsWith("--size="))?.slice(7) ?? "") : args[at + 1]);
  if (Number.isNaN(length)) return err("truncate: you must specify either '--size' or '--reference'\n");
  for (const path of args.filter((a, i) => !a.startsWith("-") && (at < 0 || i !== at + 1))) {
    const found = spot(c, path);
    if (typeof found === "string")
      return err(`truncate: cannot open '${path}' for writing: ${found}\n`);
    // A hole takes no room.
    found.disk[found.name] = new File(Math.min(length, room(found.disk, found.name)), c.now);
  }
  return out("");
};

export const touch: Usual = (c, args) => {
  for (const path of args.filter((a) => !a.startsWith("-"))) {
    const found = spot(c, path);
    if (typeof found === "string") return err(`touch: cannot touch '${path}': ${found}\n`);
    found.disk[found.name] ??= new File(0, c.now);
  }
  return out("");
};

export const dd: Usual = (c, args, stdin) => {
  const given = Object.fromEntries(args.map((a) => a.split("=", 2) as [string, string]));
  const { if: from, of: to, bs = "512", count, status } = given;
  const block = bytes(bs);
  const endless = from === "/dev/zero" || from === "/dev/urandom" || from === "/dev/random";
  let source = endless ? Infinity : stdin.length;
  if (from && !endless) {
    const size = sizeAt(c, absolute(from));
    if (size === undefined) return err(`dd: failed to open '${from}': No such file or directory\n`);
    source = size;
  }
  const wanted = Math.min(source, count === undefined ? Infinity : block * Number(count));
  let written = wanted;
  let full = false;
  if (to && to !== "/dev/null") {
    const found = spot(c, to);
    if (typeof found === "string") return err(`dd: failed to open '${to}': ${found}\n`);
    const most = room(found.disk, found.name);
    full = wanted > most;
    written = Math.min(wanted, most);
    found.disk[found.name] = new File(written, c.now);
  }
  if (!Number.isFinite(written)) written = block * 1024;
  const whole = Math.floor(written / block);
  const partial = written % block ? 1 : 0;
  const seconds = written / 812_000_000 + 0.000213;
  const rate = written / seconds;
  const speed = rate > 1e9 ? `${(rate / 1e9).toFixed(1)} GB/s` : `${Math.round(rate / 1e6)} MB/s`;
  const also =
    written < 1000
      ? ""
      : ` (${short(written, 1000, "B")}${written < 1024 ? "" : `, ${short(written, 1024, "iB")}`})`;
  const report =
    status === "none"
      ? ""
      : `${whole + (full ? 1 : 0)}+0 records in\n${whole}+${partial} records out\n${status === "noxfer" ? "" : `${written} bytes${also} copied, ${seconds.toPrecision(6).replace(/0+$/, "")} s, ${speed}\n`}`;
  return {
    code: full ? 1 : 0,
    stdout: "",
    stderr: `${full ? `dd: error writing '${to}': No space left on device\n` : ""}${report}`,
  };
};

const short = (n: number, base: number, tail: string): string => {
  let value = n;
  let unit = 0;
  while (value >= base) {
    value /= base;
    unit++;
  }
  const letter = unit === 1 && base === 1000 ? "k" : " KMGT"[unit]!.trim();
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${letter}${letter ? tail : "B"}`;
};

export const rm: Usual = (c, args) => {
  const flags = args.filter((a) => a.startsWith("-")).join("");
  const [force, deep] = [flags.includes("f"), /r/i.test(flags)];
  let stderr = "";
  for (const path of args.filter((a) => !a.startsWith("-"))) {
    const at = absolute(path);
    const fail = (why: string): void => void (stderr += `rm: cannot remove '${path}': ${why}\n`);
    const point = c.mounts.holds(at);
    const found = spot(c, path, false);
    if (typeof found === "string") {
      if (sizeAt(c, at) !== undefined || entries(c, at)) fail(found);
      else if (!force) fail("No such file or directory");
      continue;
    }
    const { disk, name } = found;
    const below = Object.keys(disk).filter(
      (n) => (name === "" || n.startsWith(`${name}/`)) && disk[n] instanceof File,
    );
    if (name in disk && name !== "") delete disk[name];
    else if (entries(c, at)) {
      if (!deep) fail("Is a directory");
      else {
        for (const n of below) delete disk[n];
        if (point?.path === at) fail("Device or resource busy");
      }
    } else if (!force) fail("No such file or directory");
  }
  return { code: stderr ? 1 : 0, stdout: "", stderr };
};

/** All files at and below a path, by their full path. */
function walk(c: Process, at: string): [string, number][] {
  const names = entries(c, at);
  if (!names) {
    const size = sizeAt(c, at);
    return size === undefined ? [] : [[at, size]];
  }
  return names.flatMap((n) => walk(c, `${at === "/" ? "" : at}/${n}`));
}

export const du: Usual = (c, args) => {
  const flags = args.filter((a) => /^-[^-]/.test(a)).join("");
  const depthArg = args.find((a) => a.startsWith("--max-depth=")) ?? /-d ?(\d+)/.exec(args.join(" "))?.[0];
  const depth = flags.includes("s") ? 0 : depthArg ? Number(/\d+/.exec(depthArg)![0]) : Infinity;
  const all = flags.includes("a");
  const paths = args.filter((a, i) => !a.startsWith("-") && args[i - 1] !== "-d");
  let stdout = "";
  let stderr = "";
  let total = 0;
  const line = (size: number, path: string): string =>
    `${flags.includes("h") ? human(size) : Math.ceil(size / 1024)}\t${path}\n`;
  const visit = (at: string, shown: string, level: number): number => {
    const names = entries(c, at);
    let size = names ? BLOCK : Math.ceil((sizeAt(c, at) ?? 0) / BLOCK) * BLOCK;
    for (const n of names ?? [])
      size += visit(`${at === "/" ? "" : at}/${n}`, `${shown.replace(/\/$/, "")}/${n}`, level + 1);
    if (level <= depth && (names || all || level === 0)) stdout += line(size, shown);
    return size;
  };
  for (const path of paths.length ? paths : ["."]) {
    const at = absolute(path === "." ? "/" : path);
    if (!entries(c, at) && sizeAt(c, at) === undefined)
      stderr += `du: cannot access '${path}': No such file or directory\n`;
    else total += visit(at, path, 0);
  }
  if (flags.includes("c")) stdout += line(total, "total");
  return { code: stderr ? 1 : 0, stdout, stderr };
};

export const df: Usual = (c, args) => {
  const nice = args.some((a) => /^-\w*h/.test(a));
  const wanted = args.filter((a) => !a.startsWith("-"));
  const root = spaceOf(c.root);
  const all = [
    { name: "overlay", at: "/", space: root },
    ...c.mounts.points
      .filter((p) => p.volume.disk)
      .map((p) => ({
        name: `/dev/nvme${1 + c.mounts.points.indexOf(p)}n1`,
        at: p.path,
        space: spaceOf(p.volume.disk!),
      })),
  ];
  let stderr = "";
  const rows = wanted.length
    ? wanted.flatMap((path) => {
        const at = absolute(path);
        if (!entries(c, at) && sizeAt(c, at) === undefined) {
          stderr += `df: ${path}: No such file or directory\n`;
          return [];
        }
        return [all.findLast((d) => at === d.at || at.startsWith(`${d.at}/`)) ?? all[0]!];
      })
    : all;
  const show = (n: number): string => (nice ? human(n) : String(Math.ceil(n / 1024)));
  const table = [
    ["Filesystem", nice ? "Size" : "1K-blocks", "Used", nice ? "Avail" : "Available", "Use%", "Mounted on"],
    ...rows.map(({ name, at, space }) => {
      const { size, used, free } = space;
      const percent = used + free ? Math.ceil((used * 100) / (used + free)) : 0;
      return [name, show(size), show(used), show(free), `${percent}%`, at];
    }),
  ];
  const width = (i: number): number => Math.max(i === 0 ? 14 : i < 4 ? 5 : 4, ...table.map((r) => r[i]!.length));
  const stdout = table
    .map((r) =>
      r.map((t, i) => (i === 0 ? t.padEnd(width(i)) : i === 5 ? t : t.padStart(width(i)))).join(" "),
    )
    .join("\n");
  return { code: stderr ? 1 : 0, stdout: rows.length ? `${stdout}\n` : "", stderr };
};

