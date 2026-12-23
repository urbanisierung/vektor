import type { Process, Usual } from "../../kubelet/process";
import { err, out } from "../lib";

const DIRS = "bin dev etc home lib opt proc root run sbin srv sys tmp usr var".split(" ");

/** Files that every image has. */
function known(c: Process, path: string): string | undefined {
  const { pod } = c;
  const name = pod["spec"].hostname ?? pod.metadata.name;
  const { namespace } = pod.metadata;
  switch (path) {
    case "/etc/hostname":
      return `${name}\n`;
    case "/etc/hosts":
      return `# Kubernetes-managed hosts file.\n127.0.0.1\tlocalhost\n${pod["status"]?.podIP}\t${name}\n`;
    case "/etc/resolv.conf":
      return `search ${namespace}.svc.cluster.local svc.cluster.local cluster.local\nnameserver 10.96.0.10\noptions ndots:5\n`;
    case "/etc/os-release":
      return 'PRETTY_NAME="Debian GNU/Linux 13 (trixie)"\nNAME="Debian GNU/Linux"\nVERSION_ID="13"\nID=debian\n';
    case "/proc/1/cmdline":
      return command(c);
    default:
      return undefined;
  }
}
const command = (c: Process): string =>
  [...(c.command ?? [c.app.image.slice(c.app.image.lastIndexOf("/") + 1)]), ...c.args].join(" ");

const absolute = (path: string): string =>
  (path.startsWith("/") ? path : `/${path}`).replace(/(.)\/$/, "$1");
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

/** Names in a directory; undefined when there is none. */
export function entries(c: Process, dir: string): string[] | undefined {
  const start = dir === "/" ? "/" : `${dir}/`;
  const names = new Set<string>(
    dir === "/" ? DIRS : dir === "/etc" ? ["hostname", "hosts", "os-release", "resolv.conf"] : [],
  );
  let exists = names.size > 0 || DIRS.includes(dir.slice(1));
  for (const path of c.mounts.paths()) {
    if (path === start) exists = true;
    if (!path.startsWith(start) || path === start) continue;
    exists = true;
    names.add(path.slice(start.length).split("/")[0]!);
  }
  return exists ? [...names].toSorted() : undefined;
}

export const ls: Usual = (c, args) => {
  const long = args.some((a) => /^-\w*l/.test(a));
  const paths = args.filter((a) => !a.startsWith("-"));
  let stdout = "";
  let stderr = "";
  for (const path of paths.length ? paths : ["/"]) {
    const at = absolute(path);
    const names = entries(c, at);
    if (!names && c.file(at) === undefined && known(c, at) === undefined) {
      stderr += `ls: cannot access '${path}': No such file or directory\n`;
      continue;
    }
    if (paths.length > 1 && names) stdout += `${path}:\n`;
    for (const name of names ?? [path]) {
      const full = names ? `${at === "/" ? "" : at}/${name}` : at;
      const text = c.file(full) ?? known(c, full);
      const mode = text === undefined ? "drwxr-xr-x" : "-rw-r--r--";
      stdout += long
        ? `${mode} 1 root root ${String(text?.length ?? 4096).padStart(6)} Mar 13 08:00 ${name}\n`
        : `${name}\n`;
    }
  }
  return { code: stderr ? 2 : 0, stdout, stderr };
};

export const ps: Usual = (c) =>
  out(
    `PID   USER     TIME  COMMAND\n    1 root      0:0${c.age % 10} ${command(c)}\n   ${20 + (c.age % 70)} root      0:00 ps\n`,
  );

export const df: Usual = (c) => {
  const rows = c.mounts.points
    .filter((p) => p.volume.disk)
    .map(
      (p) =>
        `/dev/disk/by-id${p.path.replaceAll("/", "-")} 52403200 ${1_048_576 + JSON.stringify(p.volume.disk).length} 51354624   2% ${p.path}`,
    );
  return out(
    [
      "Filesystem 1K-blocks Used Available Use% Mounted on",
      "overlay 104806400 18874368 85932032  19% /",
      ...rows,
      "",
    ].join("\n"),
  );
};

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
