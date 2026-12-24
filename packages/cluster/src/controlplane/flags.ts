/** Command lines of the control plane: which flags there are, and what is said about the others. */
import type { Container } from "../api";
import type { Process } from "../kubelet/process";

export type Flags = Record<string, string>;
export type Parsed = { flags: Flags; error?: undefined } | { error: string };
/** Name to type; "" for true or false. */
export type Spec = ReadonlyMap<string, string>;

/** From the short form in `flags-names.ts`. */
export const names = (text: string): Spec =>
  new Map(
    text
      .split(/\s+/)
      .map((word) => word.split(":") as [string, string?])
      .map(([n, t = ""]) => [n, t]),
  );

/** From the long form, which also has the descriptions. */
export const described = (text: string): Spec =>
  new Map(
    text
      .split("\n")
      .filter((line) => line && !line.startsWith("#"))
      .map((line) => line.split("|") as [string, string]),
  );

/** What stands behind the program's name. */
export const argvOf = (c: Container): string[] => [
  ...((c as Process).command?.slice(1) ?? []),
  ...c.args,
];

const TRUE = /^(1|t|T|TRUE|true|True)$/;
const FALSE = /^(0|f|F|FALSE|false|False)$/;
export const isOn = (value: string | undefined): boolean => TRUE.test(value ?? "");
const DURATION = /^[+-]?(0|(\d+(\.\d*)?|\.\d+)(ns|us|µs|ms|s|m|h))+$/;

const quoted = JSON.stringify;

/** What Go has against `value`; undefined when it fits the type. */
function misfit(type: string, value: string): string | undefined {
  if (type === "")
    return TRUE.test(value) || FALSE.test(value)
      ? undefined
      : `strconv.ParseBool: parsing ${quoted(value)}: invalid syntax`;
  if (type.startsWith("int") && type !== "int32Slice")
    return /^[+-]?\d+$/.test(value)
      ? undefined
      : `strconv.ParseInt: parsing ${quoted(value)}: invalid syntax`;
  if (type === "duration" && !DURATION.test(value))
    return /^[+-]?[\d.]+$/.test(value)
      ? `time: missing unit in duration ${quoted(value)}`
      : `time: invalid duration ${quoted(value)}`;
  if (type === "ip")
    return /^(\d{1,3}(\.\d{1,3}){3}|[\da-fA-F:]*:[\da-fA-F:.]*)$/.test(value)
      ? undefined
      : `failed to parse IP: ${quoted(value)}`;
  return undefined;
}

/** As the Kubernetes components read theirs (pflag). */
export function parseFlags(program: string, spec: Spec, argv: readonly string[]): Parsed {
  const flags: Flags = {};
  const words: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (!arg.startsWith("-") || arg === "-") {
      words.push(arg);
      continue;
    }
    if (!arg.startsWith("--")) {
      const letter = arg[1]!;
      if (letter !== "v") return { error: `unknown shorthand flag: ${`'${letter}'`} in ${arg}` };
      flags["v"] = arg.slice(2).replace(/^=/, "") || (argv[++i] ?? "");
      continue;
    }
    const [, name = "", inline] = /^--([^=]*)(?:=([\s\S]*))?$/.exec(arg)!;
    const type = spec.get(name);
    if (type === undefined) return { error: `unknown flag: --${name}` };
    const value = inline ?? (type === "" ? "true" : argv[++i]);
    if (value === undefined) return { error: `flag needs an argument: --${name}` };
    const why = misfit(type, value);
    if (why) return { error: `invalid argument ${quoted(value)} for "--${name}" flag: ${why}` };
    flags[name] = value;
  }
  if (words.length)
    return {
      error: `${quoted(program)} does not take any arguments, got [${words.map((w) => quoted(w)).join(" ")}]`,
    };
  return { flags };
}

/** As etcd reads its own (package flag): one dash or two, and another way to complain. */
export function parseGoFlags(spec: Spec, argv: readonly string[]): Parsed {
  const flags: Flags = {};
  for (let i = 0; i < argv.length; i++) {
    const [, name, inline] = /^--?([^-=][^=]*)(?:=([\s\S]*))?$/.exec(argv[i]!) ?? [];
    if (!name) break;
    const type = spec.get(name);
    if (type === undefined) return { error: `flag provided but not defined: -${name}` };
    const value = inline ?? (type === "" ? "true" : argv[++i]);
    if (value === undefined) return { error: `flag needs an argument: -${name}` };
    if (type === "" && misfit(type, value))
      return { error: `invalid boolean value ${quoted(value)} for -${name}: parse error` };
    if (misfit(type, value))
      return { error: `invalid value ${quoted(value)} for flag -${name}: parse error` };
    const url =
      name.endsWith("-urls") && value.split(",").find((u) => !/^(https?|unixs?):\/\//.test(u));
    if (url)
      return {
        error: `invalid value ${quoted(value)} for flag -${name}: ${
          /^[\d.]+:\d+/.test(url)
            ? `parse ${quoted(url)}: first path segment in URL cannot contain colon`
            : `URL scheme must be http, https, unix, or unixs: ${url}`
        }`,
      };
    flags[name] = value;
  }
  return { flags };
}

/** The `Usage:` of a component of Kubernetes, from the long form. */
export function usage(program: string, text: string): string {
  let shown = `Usage:\n  ${program} [flags]\n`;
  for (const part of text.split(/^# /m).slice(1)) {
    const [title, ...lines] = part.trimEnd().split("\n");
    const rows = lines.map((line) => line.split("|") as [string, string, string]);
    const width = Math.max(
      ...rows.map(([name, type]) => name.length + (type ? type.length + 1 : 0)),
    );
    shown += `\n${title}:\n\n`;
    for (const [name, type, ...about] of rows)
      shown += `      --${`${name}${type && ` ${type}`}`.padEnd(width)}   ${about.join("|")}\n`;
  }
  return shown;
}
