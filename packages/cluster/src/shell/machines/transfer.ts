/** Moving files about: `mv` on one machine, `scp` from one to a node. */
import type { Builtin, Context } from "../types";

const base = (path: string): string => path.slice(path.lastIndexOf("/") + 1);

export const mv: Builtin = (args, context) => {
  const rest = args.filter((a) => !/^-[fvin]+$/.test(a));
  const to = rest.pop();
  if (to === undefined || rest.length === 0) {
    context.write(2, `mv: missing ${to ? "destination " : ""}file operand\n`);
    return 1;
  }
  const dir = context.files.isDir(context.path(to));
  if (rest.length > 1 && !dir) {
    context.write(2, `mv: target '${to}' is not a directory\n`);
    return 1;
  }
  let code = 0;
  for (const from of rest) {
    const source = context.path(from);
    const text = context.files.read(source);
    const target = context.path(dir ? `${to}/${base(source)}` : to);
    if (text === null) {
      const why = context.files.isDir(source)
        ? "this mv moves files, one directory at a time is left to the professionals"
        : "No such file or directory";
      context.write(2, `mv: cannot stat '${from}': ${why}\n`);
      code = 1;
    } else if (source !== target) {
      context.files.write(target, text);
      context.files.remove(source);
    }
  }
  return code;
};

/** `user@node:/path`, or a path here. */
function end(context: Context, spec: string) {
  const [, node, path] = /^(?:[^/@:]+@)?([^/@:]+):(.*)$/.exec(spec) ?? [];
  return node === undefined ? { path: context.path(spec) } : { node, path: path || "." };
}

export const scp: Builtin = (args, context) => {
  const rest = args.filter((a) => !a.startsWith("-"));
  if (rest.length !== 2) {
    context.write(2, "usage: scp source target\n");
    return 1;
  }
  const [from, to] = [end(context, rest[0]!), end(context, rest[1]!)];
  for (const { node } of [from, to])
    if (node !== undefined && !context.cluster.host(node)) {
      context.write(2, `ssh: Could not resolve hostname ${node}: Name or service not known\n`);
      return 255;
    }
  const text = from.node
    ? (context.cluster.host(from.node)!.file(from.path) ?? null)
    : context.files.read(from.path);
  if (text === null) {
    context.write(2, `scp: ${from.path}: No such file or directory\n`);
    return 1;
  }
  const name = base(from.path);
  if (to.node) {
    const disk = context.cluster.host(to.node)!;
    if (!to.path.startsWith("/")) {
      context.write(2, `scp: ${to.path}: say where, with a path from /\n`);
      return 1;
    }
    const into = to.path.endsWith("/") || to.path === "/tmp" || disk.files(to.path).length > 0;
    disk.write(into ? `${to.path.replace(/\/$/, "")}/${name}` : to.path, text);
  } else context.files.write(context.files.isDir(to.path) ? `${to.path}/${name}` : to.path, text);
  const size = text.length < 1024 ? `${text.length}B` : `${Math.round(text.length / 1024)}KB`;
  context.write(1, `${name.padEnd(40)} 100% ${size.padStart(8)}   1.1MB/s   00:00\n`);
  return 0;
};
