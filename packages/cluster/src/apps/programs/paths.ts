/** Where a path of a container leads: a volume, the writable layer, or a file of the image. */
import { bytesOf, type Disk, File } from "../../kubelet/disk";
import type { Process } from "../../kubelet/process";
import { iso } from "../../util/time";

const DIRS = "bin dev etc home lib opt proc root run sbin srv sys tmp usr var".split(" ");

export const absolute = (path: string): string =>
  (path.startsWith("/") ? path : `/${path}`).replace(/(.)\/+$/, "$1");

/** Files that every image has. */
export function known(c: Process, path: string): string | undefined {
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
export const command = (c: Process): string =>
  [...(c.command ?? [c.app.image.slice(c.app.image.lastIndexOf("/") + 1)]), ...c.args].join(" ");

/** Names in a directory; undefined when there is none. */
export function entries(c: Process, dir: string): string[] | undefined {
  const start = dir === "/" ? "/" : `${dir}/`;
  const names = new Set<string>(
    dir === "/" ? DIRS : dir === "/etc" ? ["hostname", "hosts", "os-release", "resolv.conf"] : [],
  );
  let exists = names.size > 0 || DIRS.includes(dir.slice(1));
  const own = Object.keys(c.root).map((n) => `/${n}`);
  for (const path of [...c.mounts.paths(), ...own]) {
    if (path === start) exists = true;
    if (!path.startsWith(start) || path === start) continue;
    exists = true;
    names.add(path.slice(start.length).split("/")[0]!);
  }
  return exists ? [...names].toSorted() : undefined;
}

/** The volume's disk and the name on it, or the writable layer's. */
function onDisk(c: Process, at: string): { disk: Disk; name: string } | undefined {
  const point = c.mounts.holds(at);
  if (!point) return { disk: c.root, name: at.slice(1) };
  const { disk } = point.volume;
  return disk && { disk, name: at.slice(point.path.length + 1) };
}

/** In bytes; undefined for a directory and for what is not there. */
export function sizeAt(c: Process, at: string): number | undefined {
  const found = onDisk(c, at);
  const value = found?.disk[found.name];
  if (value instanceof File) return value.bytes;
  if (entries(c, at)) return undefined;
  const text = c.file(at) ?? known(c, at);
  return text === undefined ? undefined : bytesOf(text);
}

/** When it was written. */
export function dateAt(c: Process, at: string): string {
  const found = onDisk(c, at);
  const value = found?.disk[found.name];
  if (!(value instanceof File)) return "Mar 13 08:00";
  const [, month, day, time] = /-(\d\d)-(\d\d)T(\d\d:\d\d)/.exec(iso(value.at)) ?? [];
  const name = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")[Number(month) - 1];
  return `${name} ${day} ${time}`;
}

/** Where to write, or why not. `parent`: the directory has to be there. */
export function spot(
  c: Process,
  path: string,
  parent = true,
): { disk: Disk; name: string } | string {
  const at = absolute(path);
  const point = c.mounts.holds(at);
  if (point && (point.readOnly || !point.volume.disk)) return "Read-only file system";
  if (parent && !entries(c, at.slice(0, at.lastIndexOf("/")) || "/"))
    return "No such file or directory";
  if (parent && entries(c, at)) return "Is a directory";
  return onDisk(c, at)!;
}

/** `dir/*.log`: the names that fit, or the word itself. */
export function glob(c: Process, word: string): string[] {
  const [, dir, last] = /^(.*\/)([^/]*\*[^/]*)$/.exec(word) ?? [];
  if (dir === undefined) return [word];
  const test = new RegExp(
    `^${last!.replaceAll(/[.+?^${}()|[\]\\]/g, "\\$&").replaceAll("*", ".*")}$`,
  );
  const found = (entries(c, absolute(dir)) ?? []).filter((n) => test.test(n) && !n.startsWith("."));
  return found.length ? found.map((n) => `${dir}${n}`) : [word];
}
