/** What bash has built in: directories, variables, aliases, history. */
import type { Builtin } from "../types";

export const cd: Builtin = (args, context) => {
  const { shell } = context;
  const to = args[0] ?? shell.home;
  const path = context.path(to);
  if (!context.files.isDir(path)) {
    const why = context.files.bytes(path) ? "Not a directory" : "No such file or directory";
    context.write(2, `bash: cd: ${to}: ${why}\n`);
    return 1;
  }
  shell.cwd = path;
  return 0;
};

export const pwd: Builtin = (_, context) => {
  context.write(1, `${context.shell.cwd}\n`);
  return 0;
};

export const exportProgram: Builtin = (args, context) => {
  const { vars, exported } = context.shell;
  if (args.length === 0)
    for (const name of [...exported].toSorted())
      context.write(1, `declare -x ${name}="${vars.get(name) ?? ""}"\n`);
  for (const arg of args) {
    const [, name, value] = /^([A-Za-z_]\w*)(?:=([\s\S]*))?$/.exec(arg) ?? [];
    if (!name) {
      context.write(2, `bash: export: \`${arg}': not a valid identifier\n`);
      return 1;
    }
    if (value !== undefined) vars.set(name, value);
    exported.add(name);
  }
  return 0;
};

export const alias: Builtin = (args, context) => {
  const { aliases } = context.shell;
  const show = (name: string) => context.write(1, `alias ${name}='${aliases.get(name)}'\n`);
  if (args.length === 0) for (const name of [...aliases.keys()].toSorted()) show(name);
  for (const arg of args) {
    const equals = arg.indexOf("=");
    if (equals > 0) aliases.set(arg.slice(0, equals), arg.slice(equals + 1));
    else if (aliases.has(arg)) show(arg);
    else {
      context.write(2, `bash: alias: ${arg}: not found\n`);
      return 1;
    }
  }
  return 0;
};

export const unalias: Builtin = (args, context) => {
  for (const name of args) context.shell.aliases.delete(name);
  return 0;
};

export const history: Builtin = (_, context) => {
  context.shell.history.forEach((line, i) =>
    context.write(1, `${String(i + 1).padStart(5)}  ${line}\n`),
  );
  return 0;
};

export const exit: Builtin = (_, context) => {
  const { vars } = context.shell;
  const node = vars.get("NODE");
  if (node !== undefined) {
    vars.delete("NODE");
    context.write(1, `logout\nConnection to ${node} closed.\n`);
    return 0;
  }
  context.write(
    1,
    "logout\nThe door stays locked: you are on call. Your replacement starts Monday (year not specified).\n",
  );
  return 0;
};

export const jobs: Builtin = (_, context) => {
  for (const job of context.shell.jobs.values())
    context.write(
      1,
      `[${job.id}]+  ${(job.done ? "Done" : "Running").padEnd(24)}${job.line}${job.done ? "" : " &"}\n`,
    );
  return 0;
};

/** `kill %1`, `kill %kubectl`, `kill 4200`, with or without a signal. */
export const kill: Builtin = (args, context) => {
  const targets = args.filter((a) => !a.startsWith("-"));
  if (targets.length === 0) {
    context.write(2, "kill: usage: kill [-s sigspec | -n signum | -sigspec] pid | jobspec\n");
    return 2;
  }
  let code = 0;
  for (const target of targets) {
    const name = target.slice(1);
    const job = [...context.shell.jobs.values()].find((j) =>
      target.startsWith("%")
        ? String(j.id) === name || (name !== "" && j.line.startsWith(name))
        : String(j.pid) === target,
    );
    if (!job) {
      context.write(
        2,
        `bash: kill: ${target}: no such ${target.startsWith("%") ? "job" : "process"}\n`,
      );
      code = 1;
      continue;
    }
    job.stop.abort();
    context.shell.jobs.delete(job.id);
    context.write(1, `[${job.id}]+  Terminated              ${job.line}\n`);
  }
  return code;
};
